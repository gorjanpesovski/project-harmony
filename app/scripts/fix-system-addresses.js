// Points every link to AGENT.OBJECTS.00_DO_NOT_CHANGE, which does not exist any more, to Server.System_Variables.
//   node scripts/fix-system-addresses.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/fix-system-addresses.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const NEW = "Server.System_Variables.";
// The second one is an even older address of the same topology setting.
const OLD = /AGENT\.OBJECTS\.(?:00_DO_NOT_CHANGE\.([\w.]*\w)|(00_Topologija\.\w+))/g;

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
const known = new Set(db.prepare("SELECT identifier FROM nodeids WHERE ns = 1").all().map((row) => String(row.identifier)));
const setValue = db.prepare("UPDATE nodes SET value = ? WHERE nodeid = ?");
const addresses = new Set();
const edited = [];
db.exec("BEGIN");
for (const { id, path, value } of db.prepare("SELECT i.id, i.identifier AS path, n.value FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE n.value IS NOT NULL").all()) {
  if (!(value instanceof Uint8Array) || ![12, 15, 16].includes(value[1]) || String(path).startsWith("SYSTEM.JOURNALS.")) continue;
  const bytes = Buffer.from(value);
  const length = Math.max(bytes.readInt32LE(2), 0);
  const before = bytes.subarray(6, 6 + length).toString("latin1"); // latin1 keeps every byte as it is
  const after = before.replace(OLD, (old, name, topology) => {
    const address = NEW + (name ?? topology);
    if (!known.has(address)) throw new Error(`${path}: ${address} does not exist.`);
    addresses.add(old);
    return address;
  });
  if (after === before) continue;
  const content = Buffer.from(after, "latin1");
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  setValue.run(Buffer.concat([start, content, bytes.subarray(6 + length)]), id);
  edited.push(path);
}
db.exec("COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${addresses.size} old addresses replaced in ${edited.length} nodes:\n  ${edited.join("\n  ")}\nIntegrity: ${state}`);
