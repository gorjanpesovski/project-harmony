import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

// The only file that writes to an atvise nodes.db. It adds nodes and changes the content of displays and scripts. It never deletes one.

const CHILD = "47"; // reference from a folder to what is in it
const PARENT = "334"; // and back
const FOLDER = "61";
const KEEP = 10; // copies of the master from before an approval

const CONTENT = [12, 15, 16]; // String, ByteString and XmlElement: text or a file with its length in front

export function parentPath(path, exists) {
  for (let at = path.lastIndexOf("."); at > 0; at = path.lastIndexOf(".", at - 1)) if (exists(path.slice(0, at))) return path.slice(0, at);
  return null;
}

function editContent(value, edit) {
  if (!value || !(value[0] & 1) || !CONTENT.includes(value[1])) return value;
  const bytes = Buffer.from(value);
  const length = Math.max(bytes.readInt32LE(2), 0);
  const before = bytes.subarray(6, 6 + length).toString("latin1"); // latin1 keeps every byte as it is
  const after = edit(before);
  if (after === before) return value;
  const content = Buffer.from(after, "latin1");
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  return Buffer.concat([start, content, bytes.subarray(6 + length)]);
}

// The value of a display or script: its text or file with the time it was made. 16 is an XmlElement.
function contentValue(data, type = 16) {
  const start = Buffer.from([0x0d, type, 0, 0, 0, 0]);
  start.writeInt32LE(data.length, 2);
  const time = Buffer.alloc(16);
  const now = (BigInt(Date.now()) + 11644473600000n) * 10000n;
  time.writeBigUInt64LE(now, 0);
  time.writeBigUInt64LE(now, 8);
  return Buffer.concat([start, data, time]);
}

// Puts new content in a display or script that is there.
export function setContent(db, path, data) {
  const node = db.prepare("SELECT n.nodeid, n.value FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE i.ns = 1 AND i.identifier = ?").get(path);
  if (!node || !(node.value?.[0] & 1) || !CONTENT.includes(node.value[1])) throw new Error(`${path} has no content that can be changed.`);
  db.prepare("UPDATE nodes SET value = ? WHERE nodeid = ?").run(contentValue(data, node.value[1]), node.nodeid);
}

function names(db) {
  const find = db.prepare("SELECT id FROM nodeids WHERE ns = ? AND type = ? AND identifier = ?");
  const add = db.prepare("INSERT INTO nodeids (ns, type, identifier) VALUES (?, ?, ?)");
  const node = db.prepare("SELECT n.nodeid FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE i.ns = 1 AND i.identifier = ?");
  return {
    id: (ns, type, identifier) => find.get(ns, type, identifier)?.id ?? Number(add.run(ns, type, identifier).lastInsertRowid),
    has: (path) => !!node.get(path)
  };
}

// An empty nodes.db with the same tables as another one.
export function emptyLike(source, file) {
  const db = new DatabaseSync(file);
  for (const { sql } of source.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all()) db.exec(sql);
  return db;
}

// A node and everything below it.
export function pathsBelow(db, path) {
  return db.prepare("SELECT i.identifier AS path FROM nodeids i JOIN nodes n ON n.nodeid = i.id WHERE i.ns = 1 AND (i.identifier = ?1 OR (i.identifier > ?1 || '.' AND i.identifier < ?1 || '/')) ORDER BY i.identifier").all(path).map((row) => row.path);
}

// Copies nodes with their references from one nodes.db to another.
// moved: old path -> new path. known(path) says if a node outside the list is in the master.
// Gives back the references that were left out because their other end is not in the master.
export function copyNodes(source, target, paths, { moved = new Map(), known, edit = null }) {
  const to = names(target);
  const own = new Set(paths);
  const columns = source.prepare("PRAGMA table_info(nodes)").all().map((column) => column.name);
  const wanted = new Set(target.prepare("PRAGMA table_info(nodes)").all().map((column) => column.name));
  const used = columns.filter((name) => wanted.has(name));
  const read = source.prepare("SELECT n.*, i.type AS idtype FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE i.ns = 1 AND i.identifier = ?");
  const nameOf = source.prepare("SELECT ns, type, identifier FROM nodeids WHERE id = ?");
  const insert = target.prepare(`INSERT INTO nodes (${used.join(", ")}) VALUES (${used.map(() => "?").join(", ")})`);
  const sourceHas = names(source).has;
  const at = (path) => moved.get(path) ?? path;

  const other = (id) => {
    if (!id) return id;
    const { ns, type, identifier } = nameOf.get(id);
    if (ns === 1 && !own.has(identifier) && !known(identifier)) throw new Error(`It needs ${identifier}, which is not in the master project. Add that too.`);
    return to.id(ns, type, ns === 1 ? at(identifier) : identifier);
  };

  const ids = new Map();
  for (const path of paths) {
    const row = read.get(path);
    if (!row) throw new Error(`${path} was not found.`);
    if (to.has(at(path))) throw new Error(`${at(path)} is already in the master project.`);
    const id = to.id(1, row.idtype, at(path));
    ids.set(path, { from: row.nodeid, id });
    const values = { ...row, nodeid: id, typedefinition: other(row.typedefinition), datatype: other(row.datatype), value: edit ? editContent(row.value, edit) : row.value };
    insert.run(...used.map((name) => values[name]));
  }

  const left = new Set();
  const references = source.prepare("SELECT source, target, type FROM nodereferences WHERE source = ?1 OR target = ?1");
  const link = target.prepare("INSERT OR IGNORE INTO nodereferences (source, target, type) VALUES (?, ?, ?)");
  for (const [path, { from, id }] of ids) {
    // The old folder of a moved node becomes the new one.
    const oldParent = moved.has(path) ? parentPath(path, sourceHas) : null;
    const end = (far) => {
      if (far === from) return id;
      const { ns, type, identifier } = nameOf.get(far);
      if (ns !== 1) return to.id(ns, type, identifier);
      if (own.has(identifier)) return to.id(1, type, at(identifier));
      const place = identifier === oldParent ? parentPath(at(path), known) : identifier;
      if (known(place)) return to.id(1, type, place);
      if (/^(ObjectTypes|VariableTypes|ReferenceTypes|DataTypes|SYSTEM)\./.test(identifier)) left.add(identifier); // objects of a site are of no interest
      return null;
    };
    for (const reference of references.all(from)) {
      const [start, finish] = [end(reference.source), end(reference.target)];
      if (start === null || finish === null) continue;
      const { ns, type, identifier } = nameOf.get(reference.type);
      link.run(start, finish, to.id(ns, type, identifier));
    }
  }
  return [...left].sort();
}

// A new display or script from a file. Its properties are the ones of a node of the same type in the master.
export function addContent(source, target, { path, parent, typedef, data }) {
  const like = source.prepare("SELECT n.*, i.type AS idtype FROM nodes n JOIN nodeids i ON i.id = n.nodeid JOIN nodeids t ON t.id = n.typedefinition WHERE t.identifier = ? AND i.identifier GLOB 'SYSTEM.LIBRARY.PROJECT.*' ORDER BY i.identifier LIMIT 1").get(typedef);
  if (!like) throw new Error(`The master project has no ${typedef} to take the properties from.`);
  const nameOf = source.prepare("SELECT ns, type, identifier FROM nodeids WHERE id = ?");
  const to = names(target);
  const other = (id) => {
    if (!id) return id;
    const { ns, type, identifier } = nameOf.get(id);
    return to.id(ns, type, identifier);
  };
  const columns = target.prepare("PRAGMA table_info(nodes)").all().map((column) => column.name);
  const name = path.slice(parent.length + 1);
  const id = to.id(1, like.idtype, path);
  const row = { ...like, nodeid: id, typedefinition: other(like.typedefinition), datatype: other(like.datatype), value: contentValue(data), browsename: name, displayname: name, description: name };
  target.prepare(`INSERT INTO nodes (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...columns.map((column) => row[column]));

  const typeId = (identifier) => {
    const { type } = source.prepare("SELECT type FROM nodeids WHERE ns = 0 AND identifier = ?").get(identifier) ?? { type: 0 };
    return to.id(0, type, identifier);
  };
  const link = target.prepare("INSERT INTO nodereferences (source, target, type) VALUES (?, ?, ?)");
  const up = to.id(1, like.idtype, parent);
  link.run(up, id, typeId(CHILD));
  link.run(id, up, typeId(PARENT));
}

// The folders of the library, by path.
export function libraryFolders(db) {
  return db.prepare(`SELECT i.identifier AS path FROM nodes n JOIN nodeids i ON i.id = n.nodeid JOIN nodeids t ON t.id = n.typedefinition
    WHERE i.ns = 1 AND t.ns = 0 AND t.identifier = '${FOLDER}' AND i.identifier GLOB 'SYSTEM.LIBRARY.PROJECT.*' ORDER BY i.identifier`).all().map((row) => row.path);
}

/* The master */

const OPEN = "The master project is open in atvise. Close it there and approve again.";

// Changes a copy of the master and puts it in place only when everything worked.
export function changeMaster(path, change) {
  if (existsSync(`${path}-journal`) || existsSync(`${path}-wal`)) throw new Error(OPEN);
  const before = statSync(path);
  const next = `${path}.new`;
  rmSync(next, { force: true });
  let db;
  try {
    const original = new DatabaseSync(path, { readOnly: true, timeout: 4000 });
    try {
      original.prepare("VACUUM INTO ?").run(next);
    } finally {
      original.close();
    }
    db = new DatabaseSync(next);
    db.exec("BEGIN");
    change(db);
    db.exec("COMMIT");
    const { integrity_check: state } = db.prepare("PRAGMA integrity_check").get();
    if (state !== "ok") throw new Error(`The changed master project is not in order (${state}). Nothing was changed.`);
    db.close();
    db = null;
    const now = statSync(path);
    if (now.mtimeMs !== before.mtimeMs || now.size !== before.size) throw new Error("The master project changed at the same moment. Try again.");
    swap(path, next);
  } finally {
    db?.close();
    rmSync(next, { force: true });
  }
}

function swap(path, next) {
  const folder = join(dirname(path), "backups");
  mkdirSync(folder, { recursive: true });
  const backup = join(folder, `nodes ${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  try {
    renameSync(path, backup); // Windows refuses this while another program has the file open
  } catch (error) {
    if (["EBUSY", "EPERM", "EACCES"].includes(error.code)) throw new Error(OPEN);
    throw error;
  }
  try {
    renameSync(next, path);
  } catch (error) {
    renameSync(backup, path);
    throw error;
  }
  for (const name of readdirSync(folder).filter((entry) => /^nodes \d{4}-.*\.db$/.test(entry)).sort().slice(0, -KEEP)) rmSync(join(folder, name), { force: true });
}
