import { DatabaseSync } from "node:sqlite";

// Prefixes that are read with their values. Everything else never leaves nodes.db.
// The Carel original is only read to compare the copy in the project library with it.
const READ = ["ObjectTypes.PROJECT", "SYSTEM.LIBRARY.PROJECT", "SYSTEM.LIBRARY.CAREL"];

const TYPES = {
  1: "Boolean", 2: "SByte", 3: "Byte", 4: "Int16", 5: "UInt16", 6: "Int32", 7: "UInt32", 8: "Int64", 9: "UInt64", 10: "Float",
  11: "Double", 12: "String", 13: "DateTime", 15: "ByteString", 16: "XmlElement", 17: "NodeId", 20: "QualifiedName", 21: "LocalizedText"
};

// FILETIME (100 ns since 1601) to milliseconds. atvise writes 10000 for "never set".
function fileTime(ticks) {
  return ticks <= 10000n ? null : Number(ticks / 10000n) - 11644473600000;
}

// node values are stored as an OPC UA binary DataValue: mask, variant, status, timestamps.
export function decodeValue(bytes) {
  if (!bytes?.length) return { type: null, value: null, modified: null };
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
  const mask = buffer[0];

  const trailer = (mask & 4 ? 8 : 0) + (mask & 16 ? 2 : 0) + (mask & 8 ? 8 : 0) + (mask & 32 ? 2 : 0);
  const modified = mask & 4 ? fileTime(buffer.readBigUInt64LE(buffer.length - trailer)) : null;
  if (!(mask & 1)) return { type: null, value: null, modified };

  const type = buffer[1] & 0x3f;
  const reader = { buffer, at: 2 };
  let value;
  if (buffer[1] & 0x80) {
    const count = readInt(reader);
    value = count < 0 ? null : Array.from({ length: count }, () => readScalar(reader, type));
  } else {
    value = readScalar(reader, type);
  }
  return { type: TYPES[type] ?? `Type ${type}`, value, modified };
}

function readInt(reader) {
  const value = reader.buffer.readInt32LE(reader.at);
  reader.at += 4;
  return value;
}

function readBytes(reader) {
  const length = readInt(reader);
  if (length < 0) return null;
  const start = reader.at;
  reader.at += length;
  if (reader.at > reader.buffer.length) throw new Error("Value is longer than its record");
  return reader.buffer.subarray(start, reader.at);
}

function readString(reader) {
  return readBytes(reader)?.toString("utf8") ?? null;
}

function take(reader, size) {
  const start = reader.at;
  reader.at += size;
  return start;
}

function readScalar(reader, type) {
  const { buffer } = reader;
  switch (type) {
    case 1: return buffer[take(reader, 1)] !== 0;
    case 2: return buffer.readInt8(take(reader, 1));
    case 3: return buffer[take(reader, 1)];
    case 4: return buffer.readInt16LE(take(reader, 2));
    case 5: return buffer.readUInt16LE(take(reader, 2));
    case 6: return buffer.readInt32LE(take(reader, 4));
    case 7: return buffer.readUInt32LE(take(reader, 4));
    case 8: return buffer.readBigInt64LE(take(reader, 8)).toString();
    case 9: return buffer.readBigUInt64LE(take(reader, 8)).toString();
    case 10: return Number(buffer.readFloatLE(take(reader, 4)).toPrecision(7));
    case 11: return buffer.readDoubleLE(take(reader, 8));
    case 12: return readString(reader);
    case 13: {
      const time = fileTime(buffer.readBigUInt64LE(take(reader, 8)));
      return time === null ? null : new Date(time).toISOString();
    }
    case 15:
    case 16: return readBytes(reader);
    case 17: return readNodeId(reader);
    case 20: {
      reader.at += 2;
      return readString(reader);
    }
    case 21: {
      const mask = buffer[take(reader, 1)];
      if (mask & 1) readString(reader);
      return mask & 2 ? readString(reader) : null;
    }
    default: throw new Error(`Unsupported value type ${type}`);
  }
}

function readNodeId(reader) {
  const { buffer } = reader;
  const kind = buffer[take(reader, 1)];
  if (kind === 0) return `i=${buffer[take(reader, 1)]}`;
  if (kind === 1) {
    const at = take(reader, 3);
    return `ns=${buffer[at]};i=${buffer.readUInt16LE(at + 1)}`;
  }
  if (kind === 2) {
    const at = take(reader, 6);
    return `ns=${buffer.readUInt16LE(at)};i=${buffer.readUInt32LE(at + 2)}`;
  }
  if (kind === 3) {
    const at = take(reader, 2);
    return `ns=${buffer.readUInt16LE(at)};s=${readString(reader)}`;
  }
  throw new Error(`Unsupported node id kind ${kind}`);
}

function open(file) {
  const db = new DatabaseSync(file, { readOnly: true, timeout: 4000 });
  try {
    db.prepare("SELECT 1 FROM nodes LIMIT 1").get();
  } catch (error) {
    db.close();
    if (/no such table|not a database/i.test(error.message)) throw new Error("This file is not an atvise nodes.db.");
    if (/locked|busy|readonly/i.test(error.message)) throw new Error("atvise is writing to nodes.db right now. Try again in a moment.");
    throw error;
  }
  return db;
}

// Reads everything in two short queries and closes the file, so a running atserver is not held up.
export function readNodes(file) {
  const db = open(file);
  let rows, rules;
  try {
    const wanted = READ.map((prefix) => `i.identifier GLOB '${prefix}.*'`).join(" OR ");
    rows = db.prepare(`
      SELECT i.identifier AS path, n.nodeclass AS cls, t.ns AS typeNs, t.identifier AS typedef,
             CAST(d.identifier AS TEXT) AS datatype, n.value AS value
      FROM nodes n
      JOIN nodeids i ON i.id = n.nodeid
      LEFT JOIN nodeids t ON t.id = n.typedefinition
      LEFT JOIN nodeids d ON d.id = n.datatype
      WHERE i.ns = 1 AND (${wanted})
      ORDER BY i.identifier`).all();
    rules = db.prepare(`
      SELECT s.identifier AS path, t.identifier AS rule
      FROM nodereferences r
      JOIN nodeids k ON k.id = r.type AND k.ns = 0 AND k.identifier = '37'
      JOIN nodeids s ON s.id = r.source AND s.ns = 1
      JOIN nodeids t ON t.id = r.target
      WHERE s.identifier GLOB 'ObjectTypes.PROJECT.*'`).all();
  } finally {
    db.close();
  }

  const nodes = new Map();
  for (const row of rows) {
    let decoded;
    try {
      decoded = decodeValue(row.value);
    } catch {
      // Kept as raw hex without the timestamps' meaning, so a change is still noticed.
      decoded = { type: "Raw", value: Buffer.from(row.value).toString("hex"), modified: null };
    }
    nodes.set(row.path, { path: row.path, cls: row.cls, typedef: row.typedef === null ? null : String(row.typedef), datatype: row.datatype, rule: null, ...decoded });
  }
  for (const { path, rule } of rules) {
    const node = nodes.get(path);
    if (node) node.rule = String(rule);
  }
  return nodes;
}
