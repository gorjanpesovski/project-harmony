import test from "node:test";
import assert from "node:assert/strict";
import { createReadStream, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Readable } from "node:stream";

const home = mkdtempSync(join(tmpdir(), "harmony-test-"));
process.env.HARMONY_HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, "claude");
const { decodeName } = await import("../src/lib/format.js");
const { decodeValue, readNodes } = await import("../src/lib/server/nodesdb.js");
const { encodeName, buildComponents } = await import("../src/lib/server/components.js");
const { diffRows } = await import("../src/lib/server/compare.js");
const { inspect } = await import("../src/lib/server/inspect.js");
const { drawPicture } = await import("../src/lib/server/picture.js");
const { nextVersion } = await import("../src/lib/version.js");
const { zip, unzip } = await import("../src/lib/server/zip.js");
const { blocks } = await import("../src/lib/markdown.js");
const users = await import("../src/lib/server/users.js");
const toolkit = await import("../src/lib/server/toolkit.js");
const master = await import("../src/lib/server/master.js");
const store = await import("../src/lib/server/store.js");
const proposals = await import("../src/lib/server/proposals.js");

test.after(() => rmSync(home, { recursive: true, force: true }));

const ANA = { name: "Ana <Novak>", username: "ana" };
const STAMP = 134000000000000000n;

function value(type, body, stamp = STAMP) {
  const time = Buffer.alloc(16);
  time.writeBigUInt64LE(stamp, 0);
  time.writeBigUInt64LE(stamp, 8);
  return Buffer.concat([Buffer.from([0x0d, type]), body, time]);
}

function text(type, content, stamp) {
  const data = Buffer.from(content);
  const length = Buffer.alloc(4);
  length.writeInt32LE(data.length);
  return value(type, Buffer.concat([length, data]), stamp);
}

function makeDb(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE nodeids (id INTEGER PRIMARY KEY AUTOINCREMENT, ns INTEGER, type INTEGER, identifier TEXT);
    CREATE TABLE nodes (nodeid INTEGER PRIMARY KEY, nodeclass INTEGER, value BLOB, datatype INTEGER, typedefinition INTEGER);
    CREATE TABLE nodereferences (source INTEGER, target INTEGER, type INTEGER);`);
  const ids = new Map();
  const id = (ns, name) => {
    const key = `${ns}:${name}`;
    if (!ids.has(key)) ids.set(key, Number(db.prepare("INSERT INTO nodeids (ns, type, identifier) VALUES (?, 1, ?)").run(ns, name).lastInsertRowid));
    return ids.get(key);
  };
  const put = (path, cls, typedef, datatype = null, data = null) =>
    db.prepare("INSERT OR REPLACE INTO nodes VALUES (?, ?, ?, ?, ?)").run(id(1, path), cls, data, datatype === null ? null : id(0, datatype), typedef === null ? null : id(typeof typedef === "number" ? 0 : 1, String(typedef)));
  const display = (path, content, stamp) => put(path, 2, "VariableTypes.ATVISE.Display", "16", text(16, content, stamp));
  return { db, put, display };
}

const DISPLAYS = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS";
const BUTTON = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:atv="a" width="20" height="10"><metadata><atv:parameter behavior="mandatory" defaultvalue="#FF0000" desc="Fill &gt; colour" name="color" substitute="$COLOR$" valuetype="color" config="A;B"/></metadata><script><![CDATA[var a = "x > y";]]></script><linearGradient id="g"/><rect id="r" fill="$COLOR$" stroke="url(#g)"/></svg>`;

function sample(file) {
  const { db, put, display } = makeDb(file);
  put("VariableTypes.ATVISE.Display", 16, null);
  put("ObjectTypes.PROJECT.Pump", 8, null);
  display("ObjectTypes.PROJECT.Pump.Info", "<svg>info</svg>");
  put("ObjectTypes.PROJECT.Pump.limit", 2, 62, "4", value(4, Buffer.from([7, 0])));
  put(DISPLAYS, 1, 61);
  put(`${DISPLAYS}.4. Gumbi`, 1, 61);
  display(`${DISPLAYS}.4. Gumbi.Close/Open`, BUTTON);
  display(`${DISPLAYS}.Card`, `<svg xmlns:xlink="x" width="100" height="50"><svg id="b" width="40" height="20" transform="matrix(1,0,0,1,5,5)" xlink:href="${DISPLAYS}.4.%20Gumbi.Close/Open"><atv:argument name="color" value="#00FF00"/></svg></svg>`);
  display("SYSTEM.LIBRARY.CAREL.Fan", "<svg>fan</svg>");
  display("SYSTEM.LIBRARY.PROJECT.CAREL.Fan", "<svg>fan</svg>");
  put("SYSTEM.LIBRARY.PROJECT.RESOURCES", 1, 61);
  display("SYSTEM.LIBRARY.PROJECT.RESOURCES/index.htm", "<html>");
  display("SYSTEM.LIBRARY.PROJECT.de", "<de/>");
  put("AGENT.OBJECTS.P1", 1, "ObjectTypes.PROJECT.Pump");
  display("AGENT.OBJECTS.P1.Info", "<svg>site</svg>");
  display("AGENT.DISPLAYS.Main", "<svg>site</svg>");
  put("SYSTEM.SECURITY.USERS.admin.password", 2, 62, "15", text(15, "secret"));
  return { db, display };
}

test("decodes OPC UA values and their timestamp", () => {
  assert.equal(decodeValue(text(12, "Črpalka")).value, "Črpalka");
  assert.equal(decodeValue(value(4, Buffer.from([0xff, 0xff]))).value, -1);
  assert.equal(decodeValue(text(12, "x", 10000n)).modified, null);
  assert.equal(decodeValue(text(12, "x")).modified, Number(STAMP / 10000n) - 11644473600000);
});

test("a change far into a long line stays visible", () => {
  const start = "x".repeat(2000);
  const rows = diffRows(`${start}old\n`, `${start}new\n`);
  assert.ok(rows.find((row) => row.kind === "del").text.includes("old"));
  assert.ok(rows.find((row) => row.kind === "add").text.includes("new"));
});

test("names survive encoding", () => {
  for (const name of ["4. Gumbi", "a/b", "100%", "Kaj?", "trailing.", ".git", "..", "."]) {
    assert.equal(decodeName(encodeName(name)), name);
    assert.ok(!/[/\\]|^\.\.?$|^\.git$/.test(encodeName(name)));
  }
});

test("reads only the library and object types", () => {
  const file = join(home, "build.db");
  sample(file).db.close();
  const parts = buildComponents(readNodes(file));
  assert.deepEqual(parts.map((part) => part.id).sort(), ["library/OBJECTDISPLAYS.4. Gumbi.Close%2FOpen", "library/OBJECTDISPLAYS.Card", "object-types/Pump"]);
  assert.deepEqual(parts.find((part) => part.label === "Close/Open").trail, ["T3-Tech", "4. Gumbi"]);
  assert.ok(!parts.some((part) => part.files.some((item) => /secret|site/.test(item.data))));
});

test("shows the code and parameters of displays and scripts", () => {
  const display = inspect("a.svg", Buffer.from(BUTTON));
  assert.equal(display.code, 'var a = "x > y";');
  assert.deepEqual(display.parameters, [{ name: "color", description: "Fill > colour", type: "color", required: true, value: "#FF0000", group: "", options: "A;B", substitute: "$COLOR$" }]);
  const script = inspect("a.xml", Buffer.from('<script><parameter name="save" type="node.value" trigger="true"><RelativePath><Name>Urnik</Name><Name>save</Name></RelativePath></parameter><parameter name="T" value="1"/><code><![CDATA[if (a < b) {}]]></code></script>'));
  assert.equal(script.code, "if (a < b) {}");
  assert.deepEqual(script.parameters.map((entry) => [entry.name, entry.value, entry.description]), [["save", "Urnik.save", "Triggers the script"], ["T", "1", ""]]);
});

test("draws embedded displays with their arguments", () => {
  const card = `<svg xmlns:xlink="x" width="100" height="50"><svg id="b" width="40" height="20" transform="matrix(1,0,0,1,5,5)" xlink:href="A%20B"><atv:argument name="color" value="#00FF00"/></svg></svg>`;
  const drawn = drawPicture(card, (address) => (address === "A B" ? BUTTON : null));
  assert.match(drawn, /<g transform="matrix\(1,0,0,1,5,5\)"><svg id="b" width="40" height="20"/);
  assert.match(drawn, /viewBox="0 0 20 10"/);
  assert.match(drawn, /<linearGradient id="e1_g"\/><rect id="e1_r" fill="#00FF00" stroke="url\(#e1_g\)"/);
  assert.ok(!/<script|\$COLOR/.test(drawn));
  assert.ok(drawPicture(`<svg width="1" height="1"><svg xlink:href="me"/></svg>`, () => `<svg width="1" height="1"><svg xlink:href="me"/></svg>`));
});

test("draws a display that has an attribute twice", () => {
  const drawn = drawPicture('<svg width="1" height="1"><path style="a" d="M0,0" style="a"/><path style="a"/></svg>', () => null);
  assert.ok(drawn.endsWith('<path style="a" d="M0,0"/><path style="a"/></svg>'), drawn);
});

test("numbers the next version", () => {
  assert.deepEqual([nextVersion(null, "patch"), nextVersion("1.0.0", "patch"), nextVersion("1.2.9", "minor"), nextVersion("1.10.3", "major")], ["1.0.0", "1.0.1", "1.3.0", "2.0.0"]);
});

test("versions the master project", async () => {
  mkdirSync(join(home, "master"));
  const file = join(home, "master", "nodes.db");
  const { db, display } = sample(file);
  let state = await master.overview();
  assert.equal(state.version, null);
  assert.equal(await master.saveVersion(state.parts, "First\n\nMore", "patch", ANA), "1.0.0");
  state = await master.overview();
  assert.deepEqual([state.version, state.changes], ["1.0.0", 0]);
  const first = state.versions[0].ref;
  assert.equal(state.versions[0].author, "Ana Novak");

  // A new timestamp with the same content is not a change.
  display("ObjectTypes.PROJECT.Pump.Info", "<svg>info</svg>", STAMP + 50000000n);
  display(`${DISPLAYS}.Card`, '<svg width="1" height="1"></svg>');
  display(`${DISPLAYS}.4. Gumbi.Close/Open`, BUTTON.replace("#FF0000", "#0000FF"));
  utimesSync(file, new Date(), new Date(Date.now() + 5000));
  state = await master.overview();
  const changed = state.parts.filter((part) => part.state !== "same");
  assert.deepEqual(changed.map((part) => part.label), ["Close/Open", "Card"]);
  await assert.rejects(master.saveVersion([{ id: changed[0].id, hash: "stale" }], "x", "patch", ANA), /changed while/);
  assert.equal(await master.saveVersion([changed[0]], "Second", "patch", ANA), "1.0.1");

  // A download has the folders of the tree. A whole part comes with all its files.
  const download = await master.collect([{ id: "object-types/Pump" }, { id: changed[0].id, files: ["Close%2FOpen.svg"] }, { id: "nothing" }]);
  assert.deepEqual(download.files.map((item) => item.path), ["Library/T3-Tech/4. Gumbi/Close%2FOpen.svg", "Object types/Pump/Info.svg", "Object types/Pump/nodes.json"]);
  assert.equal(download.name, "Harmony 1.0.1 with unsaved changes");

  // A part that is new in a version shows as added, one without a change as the same.
  assert.deepEqual((await master.compare("object-types/Pump", null, first)).map((file) => file.state), ["added", "added"]);
  assert.ok((await master.compare("object-types/Pump", first, "now")).every((file) => file.state === "same"));

  // An old picture is drawn with the displays of its own version.
  assert.match(await master.picture("library/OBJECTDISPLAYS.Card", "Card.svg", first), /#00FF00/);
  assert.equal((await master.readFile("object-types/Pump", "Info.svg", first)).toString(), "<svg>info</svg>");

  db.exec("DELETE FROM nodes WHERE nodeid IN (SELECT id FROM nodeids WHERE identifier LIKE 'ObjectTypes.PROJECT.Pump%')");
  utimesSync(file, new Date(), new Date(Date.now() + 10000));
  state = await master.overview();
  const removed = state.parts.find((part) => part.state === "removed");
  assert.equal(removed.id, "object-types/Pump");
  assert.equal((await master.part(removed.id, "Info.svg", null)).file.source, "<svg>info</svg>");
  assert.equal(await master.saveVersion([removed], "Third", "major", ANA), "2.0.0");
  state = await master.overview();
  assert.equal(state.version, "2.0.0");
  assert.equal(state.parts.find((part) => part.label === "Close/Open").version, "1.0.1");
  assert.deepEqual((await store.versions()).map((version) => [version.name, version.title, version.body]), [["2.0.0", "Third", ""], ["1.0.1", "Second", ""], ["1.0.0", "First", "More"]]);
  db.close();
});

test("adds a proposed part only when an administrator approves it", async () => {
  const file = store.masterPath();
  const jan = { id: "1", name: "Jan", role: "user" };
  const boss = { id: "2", name: "Boss", role: "admin" };
  const link = (address) => `<svg xmlns:xlink="x" width="9" height="9"><svg width="1" height="1" xlink:href="${address}"/></svg>`;
  const item = (name, text = "<svg></svg>", kind = "display", folder = DISPLAYS) => ({ kind, name, folder, text });
  const propose = (...items) => proposals.proposeFiles({ title: "New", note: "" }, items, jan);

  // Nothing is written while a proposal waits.
  const before = readFileSync(file);
  const id = propose(item("Valve", link(`${DISPLAYS}.Nothing`)), item("Card_2", link(`${DISPLAYS}.4.%20Gumbi.Close/Open`)));
  assert.ok(readFileSync(file).equals(before));
  assert.equal(proposals.openCount(), 1);
  let shown = await proposals.proposal(id);
  assert.deepEqual([shown.state, shown.by.name, shown.parts.map((part) => part.label)], ["open", "Jan", ["Card_2", "Valve"]]);
  assert.deepEqual(shown.remarks.missing, [{ address: `${DISPLAYS}.Nothing`, parts: ["Valve"] }]);
  assert.match(proposals.proposalPicture(id, "library/OBJECTDISPLAYS.Card_2", "Card_2.svg"), /viewBox="0 0 20 10"/);

  assert.throws(() => proposals.approve(id, jan, ""), /Only an administrator/);
  assert.throws(() => proposals.decline(id, jan, ""), /Only an administrator/);
  assert.throws(() => proposals.withdraw(id, boss), /Only the one who made/);
  const twin = propose(item("Valve"));
  proposals.approve(id, boss, "Thanks");
  const state = await master.overview();
  assert.deepEqual(state.parts.filter((part) => part.state === "added").map((part) => part.label), ["Card_2", "Valve"]);
  assert.deepEqual([(await proposals.proposal(id)).state, (await proposals.proposal(id)).answer, (await proposals.proposal(id)).decided.name], ["approved", "Thanks", "Boss"]);
  assert.throws(() => proposals.approve(id, boss, ""), /already decided/);
  assert.ok(readFileSync(join(home, "master", "backups", readdirSync(join(home, "master", "backups"))[0])).equals(before));

  // The name was taken in the meantime.
  assert.equal((await proposals.proposal(twin)).taken.length, 1);
  assert.throws(() => proposals.approve(twin, boss, ""), /already in the master/);
  proposals.withdraw(twin, jan);
  assert.equal(proposals.openCount(), 0);

  for (const [items, problem] of [[[], /at least one/], [[item("Card")], /already in the master/], [[item("a.b")], /can't be a name/], [[item("A"), item("A")], /twice/], [[item("A", "text")], /not an SVG/], [[item("A", "<svg></svg>", "display", "AGENT.OBJECTS")], /Choose a folder/], [[item("A", "x", "script")], /Choose a folder/]]) assert.throws(() => propose(...items), problem);
  assert.throws(() => proposals.proposeFiles({ title: " " }, [item("A")], jan), /title/);
  assert.equal(await proposals.proposal("../master"), null);
});

test("takes parts from the nodes.db of another project", async () => {
  const jan = { id: "1", name: "Jan", role: "admin" };
  const file = join(home, "project.db");
  const { db, put, display } = makeDb(file);
  put(DISPLAYS, 1, 61);
  put(`${DISPLAYS}.5. Novo`, 1, 61);
  display(`${DISPLAYS}.5. Novo.Tank A`, "<svg>tank</svg>");
  display(`${DISPLAYS}.5. Novo.Unit`, `<svg><svg xlink:href="${DISPLAYS}.5.%20Novo.Tank%20A"/><svg xlink:href="${DISPLAYS}.5.%20Novo.Tank%20AB"/></svg>`);
  display(`${DISPLAYS}.Card`, "<svg>other</svg>");
  put("ObjectTypes.PROJECT.Meter", 8, null);
  display("ObjectTypes.PROJECT.Meter.Info", "<svg>meter</svg>");
  put("ObjectTypes.PROJECT.Station", 8, null);
  put("ObjectTypes.PROJECT.Station.meter", 1, "ObjectTypes.PROJECT.Meter");
  put("ObjectTypes.PROJECT.MeterLong", 8, null);
  db.exec("INSERT INTO nodeids (ns, type, identifier) VALUES (0, 0, '47')");
  db.exec(`INSERT INTO nodereferences SELECT a.id, b.id, k.id FROM nodeids a, nodeids b, nodeids k WHERE k.identifier = '47' AND ((a.identifier = '${DISPLAYS}.5. Novo' AND b.identifier LIKE a.identifier || '.%') OR (a.identifier = 'ObjectTypes.PROJECT.Meter' AND b.identifier = 'ObjectTypes.PROJECT.Meter.Info'))`);
  db.close();

  const send = () => proposals.receiveProject(Readable.toWeb(createReadStream(file)));
  const first = await send();
  assert.deepEqual(first.parts.map((part) => part.label), ["Tank A", "Unit", "Meter", "MeterLong", "Station"]);
  const take = (upload, names, folder = "") => proposals.proposeFromProject({ title: "x" }, { upload, paths: names, folder }, jan);
  assert.throws(() => take(first.upload, ["ObjectTypes.PROJECT.Station"]), /needs ObjectTypes.PROJECT.Meter/);
  assert.throws(() => take("../../master/nodes", ["x"]), /Choose it again/);

  // The object type keeps its content, the displays move and still find each other.
  const id = take(first.upload, ["ObjectTypes.PROJECT.Meter", `${DISPLAYS}.5. Novo.Tank A`, `${DISPLAYS}.5. Novo.Unit`], `${DISPLAYS}.4. Gumbi`);
  assert.throws(() => take(first.upload, ["ObjectTypes.PROJECT.Meter"]), /Choose it again/);
  // A second proposal brings a folder that the first of the two already added.
  const [left, right] = [take((await send()).upload, [`${DISPLAYS}.5. Novo.Tank A`]), take((await send()).upload, [`${DISPLAYS}.5. Novo.Unit`])];
  for (const entry of [id, left, right]) proposals.approve(entry, jan, "");

  const text = async (part, name) => (await master.readFile(part, name, "now")).toString();
  assert.equal(await text("object-types/Meter", "Info.svg"), "<svg>meter</svg>");
  assert.equal(await text("library/OBJECTDISPLAYS.4. Gumbi.Unit", "Unit.svg"), `<svg><svg xlink:href="${DISPLAYS}.4.%20Gumbi.Tank%20A"/><svg xlink:href="${DISPLAYS}.5.%20Novo.Tank%20AB"/></svg>`);
  assert.match(await text("library/OBJECTDISPLAYS.5. Novo.Unit", "Unit.svg"), /5\.%20Novo\.Tank%20A"/);

  const result = new DatabaseSync(store.masterPath(), { readOnly: true });
  const links = result.prepare("SELECT a.identifier || ' > ' || b.identifier AS link FROM nodereferences r JOIN nodeids a ON a.id = r.source JOIN nodeids b ON b.id = r.target ORDER BY link").all().map((row) => row.link);
  result.close();
  for (const wanted of [`${DISPLAYS}.4. Gumbi > ${DISPLAYS}.4. Gumbi.Unit`, `${DISPLAYS}.5. Novo > ${DISPLAYS}.5. Novo.Unit`, "ObjectTypes.PROJECT.Meter > ObjectTypes.PROJECT.Meter.Info"]) assert.ok(links.includes(wanted), wanted);
  assert.ok(!links.includes(`${DISPLAYS}.5. Novo > ${DISPLAYS}.4. Gumbi.Unit`));
});

test("changes a part only when an administrator approves it", async () => {
  const jan = { id: "1", name: "Jan", role: "user" };
  const boss = { id: "2", name: "Boss", role: "admin" };
  const file = store.masterPath();
  const id = "object-types/Meter";
  const text = async (part, name) => (await master.readFile(part, name, "now")).toString();
  const { files: [info] } = proposals.changeable(id);
  const change = (source, part = id, base = info) => proposals.proposeChange({ title: "Change" }, { part, files: [{ ...base, text: source }] }, jan);

  assert.deepEqual([info.name, info.text], ["Info.svg", "<svg>meter</svg>"]);
  const before = readFileSync(file);
  const first = change("<svg>AGENT.OBJECTS.Site\n</svg>");
  const second = change("<svg>second</svg>");
  assert.ok(readFileSync(file).equals(before));
  let shown = await proposals.proposal(first);
  assert.deepEqual([shown.change, shown.parts.map((part) => part.id), shown.differences.map((item) => [item.name, item.state])], [true, [id], [["Info.svg", "changed"]]]);
  assert.deepEqual(shown.remarks.site.map((item) => item.address), ["AGENT.OBJECTS.Site"]);
  assert.equal(proposals.proposalFile(first, id, "Info.svg", true).toString(), "<svg>meter</svg>");

  assert.throws(() => proposals.approve(first, jan, ""), /Only an administrator/);
  const rows = () => {
    const db = new DatabaseSync(file, { readOnly: true });
    const list = db.prepare("SELECT i.identifier AS path, hex(n.value) AS value, n.typedefinition, n.datatype FROM nodes n JOIN nodeids i ON i.id = n.nodeid ORDER BY n.nodeid").all();
    const links = db.prepare("SELECT * FROM nodereferences ORDER BY 1, 2, 3").all();
    db.close();
    return { list, links };
  };
  const old = rows();
  proposals.approve(first, boss, "");
  const now = rows();
  assert.equal(await text(id, "Info.svg"), "<svg>AGENT.OBJECTS.Site\n</svg>");
  assert.deepEqual(now.links, old.links);
  assert.deepEqual(now.list.filter((row, at) => row.value !== old.list[at].value).map((row) => row.path), ["ObjectTypes.PROJECT.Meter.Info"]);
  assert.deepEqual((await proposals.proposal(first)).differences.length, 1); // still shown after it is in the master

  // The other change was made from the content before.
  assert.equal((await proposals.proposal(second)).outdated.length, 1);
  assert.throws(() => proposals.approve(second, boss, ""), /newer version/);
  assert.throws(() => change("<svg>x</svg>"), /while you were editing/);
  proposals.decline(second, boss, "");

  const { files: [current] } = proposals.changeable(id);
  for (const [source, problem] of [[current.text, /Nothing is changed/], [current.text.replace("\n", "\r\n"), /Nothing is changed/], ["text", /not an SVG/]]) assert.throws(() => change(source, id, current), problem);
  assert.throws(() => proposals.proposeChange({ title: "x" }, { part: id, files: [{ name: "nodes.json", sha: "", text: "{}" }] }, jan), /can't be changed/);
  assert.equal(proposals.changeable("object-types/Nothing"), null);
});

test("keeps palettes, links and notes", () => {
  assert.deepEqual(toolkit.entries().palettes.map((entry) => entry.name), ["Text and Backgrounds", "Hydronic Station", "AHU"]);
  toolkit.saveEntry("notes", { name: " One  way ", section: "Design principles", text: "- a\r\n- b" });
  toolkit.saveEntry("links", { name: "A", url: "https://a.si/x", category: "" });
  const [note] = toolkit.entries().notes;
  assert.deepEqual([note.name, note.text, toolkit.entries().links[1].category], ["One way", "- a\n- b", "Other"]);
  toolkit.saveEntry("notes", { ...note, name: "Two" });
  assert.deepEqual(toolkit.entries().notes.map((entry) => [entry.id, entry.name]), [[note.id, "Two"]]);
  assert.throws(() => toolkit.saveEntry("links", { name: "A", url: "javascript:alert(1)" }), /not a web address/);
  assert.throws(() => toolkit.saveEntry("palettes", { name: "A", colors: [{ name: "x", hex: "red" }] }), /not a colour/);
  assert.throws(() => toolkit.saveEntry("__proto__", {}), /Unknown/);
  toolkit.removeEntry("notes", note.id);
  assert.equal(toolkit.entries().notes.length, 0);
});

test("adds, replaces and removes Claude skills", () => {
  const source = Buffer.from('---\nname: My Skill\ndescription: >\n  Use when\n  testing: always.\n---\n\nText');
  const files = [{ path: "folder/SKILL.md", data: source }, { path: "folder/scripts/run.py", data: Buffer.from("print(1)") }, { path: "folder/__pycache__/x.pyc", data: Buffer.from("x") }];
  const packed = zip(files);
  assert.deepEqual(unzip(packed, 1000).map((file) => [file.path, file.data.toString()]), files.map((file) => [file.path, file.data.toString()]));
  assert.throws(() => unzip(packed, 20), /too large/);
  assert.throws(() => unzip(Buffer.from("nothing"), 20), /can't be read/);

  assert.deepEqual(toolkit.addSkills([{ path: "a.zip", data: packed }]), ["my-skill"]);
  const [skill] = toolkit.skills();
  assert.deepEqual([skill.name, skill.description, skill.files.map((file) => file.name)], ["My Skill", "Use when testing: always.", ["SKILL.md", "scripts/run.py"]]);
  toolkit.addSkills([{ path: "SKILL.md", data: source }]);
  assert.equal(toolkit.skill("my-skill").files.length, 1);
  assert.equal(readdirSync(join(home, "toolkit", "removed")).length, 1);
  for (const path of ["../SKILL.md", "a/../../SKILL.md", "C:/SKILL.md", "/SKILL.md"]) assert.throws(() => toolkit.addSkills([{ path, data: source }, { path: "b.txt", data: source }]), /not a safe/);
  assert.throws(() => toolkit.addSkills([{ path: "a.txt", data: source }]), /no SKILL.md/);
  assert.equal(toolkit.skillFile("my-skill", "../../toolkit.json"), null);
  assert.equal(toolkit.skill("../skills/my-skill"), null);

  assert.equal(toolkit.writeSkill({ name: "New one", description: 'Say "hi": now', body: "Text" }), "new-one");
  assert.equal(toolkit.skill("new-one").description, 'Say "hi": now');
  assert.throws(() => toolkit.writeSkill({ name: "New one", description: "x", body: "" }), /already exists/);

  mkdirSync(join(home, "claude", "skills", "local"), { recursive: true });
  writeFileSync(join(home, "claude", "skills", "local", "SKILL.md"), source);
  const state = () => toolkit.installedSkills().map((item) => item.state);
  assert.deepEqual(state(), ["new"]);
  toolkit.addInstalled("local");
  assert.deepEqual(state(), ["same"]);
  toolkit.editSkill("local", "changed");
  assert.deepEqual(state(), ["changed"]);
  toolkit.removeSkill("local");
  assert.deepEqual(state(), ["new"]);
});

test("reads simple Markdown without HTML", () => {
  const list = blocks("# Title\nLine <b>one</b>\nline **two**\n\n- a `x`\n- b\n1. c\n```\n# code\n```");
  assert.deepEqual(list.map((block) => block.kind), ["heading", "text", "bullets", "numbers", "code"]);
  assert.deepEqual(list[1].lines, [[{ kind: "text", text: "Line <b>one</b>" }], [{ kind: "text", text: "line " }, { kind: "bold", text: "two" }]]);
  assert.deepEqual(blocks("[x](javascript:alert)")[0].lines[0], [{ kind: "text", text: "[x](javascript:alert)" }]);
});

test("signs users in and out", async () => {
  const word = "a test password";
  assert.ok(users.needsSetup());
  await assert.rejects(users.createAdmin({ username: "ana", password: "short" }), /at least 8/);
  const ana = await users.createAdmin({ username: " Ana ", name: "Ana Novak", password: word, role: "user" });
  assert.deepEqual([ana.username, ana.role, "hash" in ana], ["ana", "admin", false]);
  await assert.rejects(users.createAdmin({ username: "eve", password: word }), /already an administrator/);
  await assert.rejects(users.signIn("ana", "wrong"), /Wrong username/);
  await assert.rejects(users.signIn("nobody", word), /Wrong username/);
  assert.equal((await users.signIn("ANA", word)).id, ana.id);

  const cookie = users.createSession(ana.id, true).value;
  assert.equal(users.readSession(cookie).name, "Ana Novak");
  const forged = Buffer.from(JSON.stringify({ id: ana.id, version: 1, until: Date.now() + 1e9 })).toString("base64url");
  for (const bad of [undefined, "", "a.b", `${forged}.${cookie.split(".")[1]}`, `${cookie}x`.replace(".", ".x")]) assert.equal(users.readSession(bad), null);

  const jan = await users.createUser({ username: "jan", role: "user", password: word });
  await assert.rejects(users.createUser({ username: "jan", role: "user", password: word }), /taken/);
  assert.throws(() => users.setRole(ana.id, "user"), /At least one administrator/);
  assert.throws(() => users.removeUser(ana.id), /At least one administrator/);
  const other = users.createSession(jan.id, false).value;
  await users.setPassword(jan.id, "another password");
  assert.equal(users.readSession(other), null);
  await assert.rejects(users.changeOwnPassword(ana.id, "wrong", word), /current password/);
  users.removeUser(jan.id);
  assert.deepEqual(users.listUsers().map((user) => user.username), ["ana"]);

  for (let count = 0; count < 5; count++) await assert.rejects(users.signIn("ana", "wrong"), /Wrong/);
  await assert.rejects(users.signIn("ana", word), /Too many/);
});
