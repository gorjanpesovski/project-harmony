// Keeps three object types of the master, with new names, and deletes the others.
//   node scripts/clean-object-types.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/clean-object-types.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const ROOT = "ObjectTypes.PROJECT.";
const KEEP = { JOY_5DO_NEW: "JOY_5DO", New_Scheduler: "Scheduler", New_Scheduler_4Modes: "Scheduler_4_Modes" };

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
db.exec("PRAGMA temp_store = MEMORY; BEGIN; CREATE INDEX harmony_target ON nodereferences (target)");
const typeOf = (path) => path.slice(ROOT.length).split(".")[0];
const nodes = db.prepare("SELECT id, identifier AS path FROM nodeids WHERE ns = 1 AND identifier GLOB 'ObjectTypes.PROJECT.*'").all();

/* Delete */

const removeNode = db.prepare("DELETE FROM nodes WHERE nodeid = ?");
const removeRefs = db.prepare("DELETE FROM nodereferences WHERE source = ?1 OR target = ?1");
const removeName = db.prepare("DELETE FROM nodeids WHERE id = ?");
const gone = nodes.filter(({ path }) => !KEEP[typeOf(path)]);
for (const { id } of gone) {
  removeNode.run(id);
  removeRefs.run(id);
  removeName.run(id);
}

/* Rename */

const rename = db.prepare("UPDATE nodeids SET identifier = ? WHERE id = ?");
const label = db.prepare("UPDATE nodes SET browsename = ?1, displayname = ?1, description = ?1 WHERE nodeid = ?2");
const readValue = db.prepare("SELECT value FROM nodes WHERE nodeid = ?");
const setValue = db.prepare("UPDATE nodes SET value = ? WHERE nodeid = ?");
const kept = nodes.filter(({ path }) => KEEP[typeOf(path)]);
const edited = [];
for (const { id, path } of kept) {
  const name = typeOf(path);
  rename.run(ROOT + KEEP[name] + path.slice(ROOT.length + name.length), id);
  if (path === ROOT + name) label.run(KEEP[name], id);

  // Displays name the buttons they embed with the whole address.
  const value = readValue.get(id)?.value;
  if (!value || ![12, 15, 16].includes(value[1])) continue;
  const bytes = Buffer.from(value);
  const length = Math.max(bytes.readInt32LE(2), 0);
  const before = bytes.subarray(6, 6 + length).toString("latin1"); // latin1 keeps every byte as it is
  const after = before.replace(/ObjectTypes\.PROJECT\.(\w+)/g, (all, type) => (KEEP[type] ? ROOT + KEEP[type] : all));
  if (after === before) continue;
  const content = Buffer.from(after, "latin1");
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  setValue.run(Buffer.concat([start, content, bytes.subarray(6 + length)]), id);
  edited.push(path.slice(ROOT.length));
}

db.exec("DROP INDEX harmony_target; COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${gone.length} nodes deleted, ${kept.length} renamed\nAddresses changed in: ${edited.join(", ")}\nIntegrity: ${state}`);
