// Builds the bare master project: the library and object types of the newer project, without its site.
//   node scripts/build-master.js <newer nodes.db> <base nodes.db> <new nodes.db>
// Both sources are opened read-only. The result is always a new file.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

const [newer, base, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/build-master.js <newer nodes.db> <base nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

// Site areas: a node that the base project does not have belongs to the site.
const SITE = /^(AGENT\.(DISPLAYS|DATASOURCES|SMTPSERVERS|WEBACCESS)|SYSTEM\.SECURITY)\./;
// Always site: every object, and leftovers of a site in the base project itself.
const ALWAYS_SITE = /^AGENT\.(OBJECTS\.|DISPLAYS\.MAIN\.Klimatske_Naprave)/;
const KEEP = new Set(["AGENT.OBJECTS.TrendCfg", "AGENT.OBJECTS.TrendCfg.default"]); // the default of the trend displays
const DROP = new Set(["SYSTEM.LIBRARY.PROJECT.MENUSCRIPTS.setIP"]); // writes the IP addresses of a site

// Settings that both projects have, but with a value of the site.
const FROM_BASE = /^(AGENT\.(DATASOURCES|SMTPSERVERS|WEBACCESS)\.|AGENT\.DISPLAYS\.(Default|MAIN\.SortOrder)$|SYSTEM\.(SECURITY|INFORMATION|JOURNALS)\.|Server\.System_Variables\.00_(Automatic_Alarming_Script|Global_Alarm_Trigger)\.)/;

const logo = readFileSync(new URL("../static/logo.svg", import.meta.url)).toString("base64");
const title = (text) => text.replace(/<title>[^<]*<\/title>/, "<title>Harmony</title>");

const TEXT = {
  "Server.System_Variables.00_Automatic_Historization.Folder_Name": () => "",
  "Server.System_Variables.00_Automatic_Historization.Variable_Names": () => "",
  "AGENT.OBJECTS.TrendCfg": () => '{"highchartsConfigIndex":["default"]}',
  "SYSTEM.LIBRARY.PROJECT.RESOURCES/index.htm": title,
  "SYSTEM.LIBRARY.ATVISE.RESOURCES/index.htm": title,
  // The login page shows the logo and icon of the site.
  "SYSTEM.LIBRARY.ATVISE.RESOURCES/authentication.htm": (text) => title(text)
    .replace(/(<link rel="shortcut icon" href=")data:[^"]*"/, '$1/favicon.ico?v=1"')
    .replace(/(<tr class="brandBanner"><td colspan="2">)<img [^>]*>/, `$1<img alt="Harmony" style="width:72px" src="data:image/svg+xml;base64,${logo}"/>`),
  "ObjectTypes.PROJECT.Prostorska_Regulacija_Nastavitve.Skripta": (text) => text.replace(/const thermostats = \[[^\]]*\];/, "const thermostats = [];")
};

const work = `${target}.work`;
mkdirSync(dirname(target), { recursive: true });
rmSync(work, { force: true });
copyFileSync(newer, work);

const db = new DatabaseSync(work);
db.prepare("ATTACH DATABASE ? AS base").run(base);
db.exec("PRAGMA temp_store = MEMORY; BEGIN");

const nodes = db.prepare("SELECT n.nodeid AS id, i.identifier AS path FROM main.nodes n JOIN main.nodeids i ON i.id = n.nodeid WHERE i.ns = 1").all();
const baseValues = new Map(db.prepare("SELECT i.identifier AS path, n.value AS value FROM base.nodes n JOIN base.nodeids i ON i.id = n.nodeid WHERE i.ns = 1").all().map((row) => [row.path, row.value]));

const removeNode = db.prepare("DELETE FROM main.nodes WHERE nodeid = ?");
const removeRefs = db.prepare("DELETE FROM main.nodereferences WHERE source = ?1 OR target = ?1");
const setValue = db.prepare("UPDATE main.nodes SET value = ? WHERE nodeid = ?");
db.exec("CREATE INDEX main.harmony_target ON nodereferences (target)");

let removed = 0;
let reset = 0;
const edited = [];
for (const { id, path } of nodes) {
  if (!KEEP.has(path) && (DROP.has(path) || ALWAYS_SITE.test(path) || (SITE.test(path) && !baseValues.has(path)))) {
    removeNode.run(id);
    removeRefs.run(id);
    removed++;
  } else if (path === "AGENT.DISPLAYS.Main") {
    // The start screen of the base project links to screens that are not part of the master.
    change(id, Buffer.from(baseValues.get(path)), (text) => text.replace(/[ \t]*<svg\b(?:[^>"]|"[^"]*")*xlink:href=(?:[^>"]|"[^"]*")*?(?:\/>|>[\s\S]*?<\/svg>)\n?/g, (part) => (/AGENT\.DISPLAYS\.MAIN\.Klimatske_Naprave/.test(part) ? "" : part)));
    edited.push(path);
  } else if (FROM_BASE.test(path) && baseValues.has(path)) {
    setValue.run(baseValues.get(path), id);
    reset++;
  } else if (TEXT[path]) {
    change(id, Buffer.from(db.prepare("SELECT value FROM main.nodes WHERE nodeid = ?").get(id).value), TEXT[path]);
    edited.push(path);
  }
}

// A value is mask, type, length, content, timestamps. Only the content and its length change.
function change(id, value, edit) {
  const length = Math.max(value.readInt32LE(2), 0);
  const content = Buffer.from(edit(value.subarray(6, 6 + length).toString("utf8")));
  const start = Buffer.from(value.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  setValue.run(Buffer.concat([start, content, value.subarray(6 + length)]), id);
}

// atvise leaves the names of deleted nodes behind. They go too, also the ones of older sites in the base project, unless something still uses them.
const names = db.prepare(`DELETE FROM main.nodeids WHERE ns = 1
  AND (identifier GLOB 'AGENT.OBJECTS.*' OR identifier GLOB 'AGENT.DISPLAYS.*' OR identifier GLOB 'ObjectTypes.PROJECT.*' OR identifier GLOB 'SYSTEM.LIBRARY.PROJECT*'
    OR NOT EXISTS (SELECT 1 FROM base.nodeids b WHERE b.ns = main.nodeids.ns AND b.type = main.nodeids.type AND b.identifier = main.nodeids.identifier))
  AND id NOT IN (SELECT nodeid FROM main.nodes)
  AND id NOT IN (SELECT source FROM main.nodereferences) AND id NOT IN (SELECT target FROM main.nodereferences) AND id NOT IN (SELECT type FROM main.nodereferences)
  AND id NOT IN (SELECT datatype FROM main.nodes WHERE datatype IS NOT NULL) AND id NOT IN (SELECT typedefinition FROM main.nodes WHERE typedefinition IS NOT NULL)`).run().changes;

db.exec("DROP INDEX main.harmony_target; COMMIT; DETACH DATABASE base");
db.prepare("VACUUM INTO ?").run(target);
db.close();
rmSync(work);

const check = new DatabaseSync(target, { readOnly: true });
const state = check.prepare("PRAGMA integrity_check").get().integrity_check;
const left = check.prepare("SELECT COUNT(*) AS count FROM nodes").get().count;
check.close();
console.log(`${target}\n${removed} nodes removed, ${left} left, ${reset} values reset to the base project, ${names} old names removed\nEdited: ${edited.join(", ")}\nIntegrity: ${state}`);
