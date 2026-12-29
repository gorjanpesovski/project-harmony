import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

const UTF8 = 0x0800; // names are UTF-8

// Packs [{ path, data }] into a zip file.
export function zip(files) {
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const body = [];
  const index = [];
  let offset = 0;

  for (const { path, data } of files) {
    const name = Buffer.from(path);
    const packed = deflateRawSync(data);
    // These 26 bytes are the same in front of the file and in the index at the end.
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(UTF8, 2);
    shared.writeUInt16LE(8, 4);
    shared.writeUInt16LE(time, 6);
    shared.writeUInt16LE(date, 8);
    shared.writeUInt32LE(crc32(data), 10);
    shared.writeUInt32LE(packed.length, 14);
    shared.writeUInt32LE(data.length, 18);
    shared.writeUInt16LE(name.length, 22);

    body.push(Buffer.from("PK\x03\x04"), shared, name, packed);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(offset, 10);
    index.push(Buffer.from("PK\x01\x02\x14\x00"), shared, place, name);
    offset += 4 + shared.length + name.length + packed.length;
  }

  const end = Buffer.alloc(18);
  const size = index.reduce((sum, part) => sum + part.length, 0);
  end.writeUInt16LE(files.length, 4);
  end.writeUInt16LE(files.length, 6);
  end.writeUInt32LE(size, 8);
  end.writeUInt32LE(offset, 12);
  return Buffer.concat([...body, ...index, Buffer.from("PK\x05\x06"), end]);
}

// Reads a zip file into [{ path, data }]. limit is the size of everything unpacked.
export function unzip(file, limit) {
  const broken = () => new Error("This zip file can't be read.");
  const end = file.lastIndexOf(Buffer.from("PK\x05\x06"));
  if (end < 0) throw broken();
  const files = [];
  let left = limit;
  let at = file.readUInt32LE(end + 16);
  for (let count = file.readUInt16LE(end + 10); count > 0; count--) {
    if (at + 46 > file.length || file.readUInt32LE(at) !== 0x02014b50) throw broken();
    const [method, packed, size] = [file.readUInt16LE(at + 10), file.readUInt32LE(at + 20), file.readUInt32LE(at + 24)];
    const [name, extra, comment] = [28, 30, 32].map((offset) => file.readUInt16LE(at + offset));
    const local = file.readUInt32LE(at + 42);
    const path = file.toString("utf8", at + 46, at + 46 + name);
    at += 46 + name + extra + comment;
    if (path.endsWith("/")) continue;

    if (size > left) throw new Error("The zip file is too large.");
    left -= size;
    if (local + 30 > file.length) throw broken();
    const start = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    const content = file.subarray(start, start + packed);
    if (method !== 0 && method !== 8) throw broken();
    let data;
    try {
      data = method === 0 ? Buffer.from(content) : inflateRawSync(content, { maxOutputLength: Math.max(size, 1) });
    } catch {
      throw broken();
    }
    files.push({ path, data });
  }
  return files;
}
