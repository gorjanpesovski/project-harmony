// Moves the displays that are only used on the main screen from Heating_Station.Overview to a folder of their own, Main_Screen.
//   node scripts/move-main-screen.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/move-main-screen.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const ROOT = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS";
const FROM = `${ROOT}.Heating_Station.Overview`;
const NAME = "Main_Screen";

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
const used = db.prepare("SELECT count(*) AS count FROM nodes WHERE instr(value, CAST('Heating_Station.Overview' AS BLOB)) > 0").get().count;
if (used) throw new Error(`${used} nodes link to Heating_Station.Overview. Change those links first.`);

const idOf = (path) => db.prepare("SELECT id FROM nodeids WHERE ns = 1 AND identifier = ?").get(path).id;
const folder = idOf(FROM);
db.exec("BEGIN");
db.prepare("UPDATE nodereferences SET source = ? WHERE source = ? AND target = ?").run(idOf(ROOT), idOf(`${ROOT}.Heating_Station`), folder);
db.prepare("UPDATE nodereferences SET target = ? WHERE source = ? AND target = ?").run(idOf(ROOT), folder, idOf(`${ROOT}.Heating_Station`));
const moved = db.prepare("UPDATE nodeids SET identifier = ? || substr(identifier, ?) WHERE ns = 1 AND (identifier = ? OR identifier GLOB ?)").run(`${ROOT}.${NAME}`, FROM.length + 1, FROM, `${FROM}.*`).changes;
db.prepare("UPDATE nodes SET browsename = ?1, displayname = ?1, description = ?1 WHERE nodeid = ?2").run(NAME, folder);
db.exec("COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${moved - 1} displays moved to ${NAME}\nIntegrity: ${state}`);
