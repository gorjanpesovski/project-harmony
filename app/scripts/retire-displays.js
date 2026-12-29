// Gives Pump and Check_Valve the look of the other HVAC icons, and takes displays that are not used any more out of the master.
//   node scripts/retire-displays.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/retire-displays.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const ROOT = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS";
const DEVELOPER = "AGENT.DISPLAYS.MAIN.DO_NOT_CHANGE.Developer";
const JOY = "ObjectTypes.PROJECT.JOY_5DO";

// JOY_5DO still needs its power button, so that one moves to the other buttons of JOY_5DO.
const BUTTON = { from: `${ROOT}.Buttons.On_Off.On_Off_Button`, folder: `${JOY}.Komponente`, name: "On_Off_Button", like: `${JOY}.Komponente.Add_Subtract_Button` };

const RETIRE = [
  `${ROOT}.Buttons.On_Off.On_Off_Button_Lights`,
  `${ROOT}.Buttons.On_Off.On_Off_Button_Meeting`,
  `${ROOT}.Buttons.On_Off.On_Off_Button_Simple_Light`,
  `${ROOT}.Buttons.On_Off.On_Off_Button_Simple_Power`,
  `${ROOT}.Buttons.On_Off`,
  `${ROOT}.Buttons.Header.Developer`,
  `${ROOT}.Buttons.Add_Subtract_Pair`,
  `${ROOT}.Developer_Tools.Automatic_Alarming_Trigger`,
  `${ROOT}.Developer_Tools.Calculate_RTU_Return_Time`,
  `${ROOT}.Developer_Tools.Enable_Topology_View`,
  `${ROOT}.Developer_Tools.OPC_Certificate`,
  `${ROOT}.Indicators.Current_Hour_Mode`,
  `${ROOT}.Weather.Illumination_and_Radiation`,
  // These two pages only showed a tool that is retired.
  `${DEVELOPER}.OPC_Certifikati.Display`,
  `${DEVELOPER}.OPC_Certifikati`,
  `${DEVELOPER}.RTU_Odzivni_Cas.Display`,
  `${DEVELOPER}.RTU_Odzivni_Cas`
];

const LINE = "#94A3B8";
const BODY = "url(#sleekBodyGrad)";
const DEFS = `<defs>
  <linearGradient id="sleekBodyGrad" x1="0" x2="1" y1="0" y2="0">
   <stop offset="0" stop-color="#CBD5E1"/>
   <stop offset="0.14999999999999999" stop-color="#F1F5F9"/>
   <stop offset="0.55000000000000004" stop-color="#FFFFFF"/>
   <stop offset="0.88" stop-color="#E2E8F0"/>
   <stop offset="1" stop-color="#CBD5E1"/>
  </linearGradient>
 </defs>`;

// Display: the attributes to change by id, and pieces of text to change
const EDIT = {
  [`${ROOT}.Icons.HVAC.Check_Valve`]: {
    shapes: {
      id_0: { fill: BODY, stroke: LINE, "stroke-width": "1.5", rx: "4", ry: "4" },
      id_1: { stroke: LINE, "stroke-width": "2", x1: "4", x2: "79", y1: "39", y2: "4" },
      id_2: { fill: BODY, stroke: LINE, "stroke-width": "1.5" }
    },
    text: [["<defs/>", DEFS]]
  },
  // The colours and widths are the ones of the two motor valves. An empty Circle Fill keeps the gradient.
  [`${ROOT}.Icons.HVAC.Pump`]: {
    shapes: {
      id_0: { fill: BODY, stroke: LINE, "stroke-width": "1.5" },
      id_11: { fill: "#CBD5E1", stroke: LINE, "stroke-linejoin": "round", "stroke-width": "1.5" },
      mode_text: { fill: "#1E293B" }
    },
    text: [
      ["<defs/>", DEFS],
      ['defaultvalue="#018E42" desc="ON Color"', 'defaultvalue="#22C55E" desc="ON Color"'],
      ['defaultvalue="#000000" desc="OFF Color"', 'defaultvalue="#CBD5E1" desc="OFF Color"'],
      ['defaultvalue="#D7263D" desc="Fault Color"', 'defaultvalue="#EF4444" desc="Fault Color"'],
      ['defaultvalue="#ffffff" desc="Circle Fill"', 'defaultvalue="" desc="Circle Fill (empty = gradient)"'],
      ['defaultvalue="#000000" desc="Circle Stroke"', `defaultvalue="${LINE}" desc="Circle Stroke"`],
      ['defaultvalue="3" desc="Stroke Width"', 'defaultvalue="1.5" desc="Stroke Width"'],
      ['defaultvalue="4" desc="Hover Stroke Width"', 'defaultvalue="2.5" desc="Hover Stroke Width"'],
      ['orDefault(webMI.query["fault_color"], "#D7263D")', 'orDefault(webMI.query["fault_color"], "#EF4444")'],
      ['orDefault(webMI.query["circle_fill"], "#ffffff")', 'orDefault(webMI.query["circle_fill"], "")'],
      ['orDefault(webMI.query["circle_stroke_color"], "#000000")', `orDefault(webMI.query["circle_stroke_color"], "${LINE}")`],
      ['toNumber(webMI.query["stroke_width"], 3)', 'toNumber(webMI.query["stroke_width"], 1.5)'],
      ['toNumber(webMI.query["hover_stroke_width"], 4)', 'toNumber(webMI.query["hover_stroke_width"], 2.5)'],
      ['webMI.gfx.setFill("id_0", circle_fill);', 'if (circle_fill) webMI.gfx.setFill("id_0", circle_fill);']
    ]
  },
  // The header without the developer button
  "AGENT.DISPLAYS.Default": { remove: ["id_10"] },
  // The developer page without the button for the OPC certificate
  [`${DEVELOPER}.Display`]: { remove: ["opc_certifikat"], script: "opc_certifikat" },
  ...Object.fromEntries(["01_User_Display", "01_User_Display_Advanced", "02_Admin_Display"].map((name) => [`${JOY}.${name}`, { text: [[BUTTON.from, `${BUTTON.folder}.${BUTTON.name}`]] }]))
};

function once(text, from, to, name) {
  if (text.split(from).length !== 2) throw new Error(`${name}: not found exactly once: ${from}`);
  return text.replace(from, () => to);
}

function change(name, text, { shapes = {}, text: pieces = [], remove = [], script }) {
  let after = text;
  for (const [id, values] of Object.entries(shapes)) {
    const tag = after.match(new RegExp(`<\\w+ [^>]*\\bid="${id}"[^>]*>`))?.[0];
    if (!tag) throw new Error(`${name}: no element ${id}`);
    const attributes = Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
    const list = Object.entries({ ...attributes, ...values }).sort(([a], [b]) => (a < b ? -1 : 1)); // atvise sorts them too
    after = once(after, tag, `${tag.match(/^<\w+/)[0]} ${list.map(([key, value]) => `${key}="${value}"`).join(" ")}${tag.endsWith("/>") ? "/>" : ">"}`, name);
  }
  for (const [from, to] of pieces) after = once(after, from, to, name);
  for (const id of remove) {
    const embedded = after.match(new RegExp(`\\n *<svg [^>]*\\bid="${id}"[^>]*[^/]>(?:(?!<svg)[\\s\\S])*?</svg>`))?.[0];
    if (!embedded) throw new Error(`${name}: no embedded display ${id}`);
    after = once(after, embedded, "", name);
  }
  if (script) {
    const code = after.match(/<script [^>]*><!\[CDATA\[([\s\S]*?)\]\]><\/script>/);
    if (!code[1].startsWith(`webMI.addEvent("${script}", "click"`) || code[1].split("webMI.addEvent").length !== 2) throw new Error(`${name}: the script does more than expected.`);
    after = once(after, code[0], '<script atv:desc="" atv:name="" type="text/ecmascript"/>', name);
  }
  return after;
}

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
const find = (path) => {
  const node = db.prepare("SELECT i.id, n.value FROM nodeids i JOIN nodes n ON n.nodeid = i.id WHERE i.ns = 1 AND i.identifier = ?").get(path);
  if (!node) throw new Error(`${path} does not exist.`);
  return node;
};
db.exec("BEGIN");

/* Move the button: the same links to its folder and to its rule as the button next to it */

const button = find(BUTTON.from).id;
const like = find(BUTTON.like).id;
db.prepare("DELETE FROM nodereferences WHERE source = ?1 OR target = ?1").run(button);
db.prepare("INSERT INTO nodereferences (source, target, type) SELECT ?1, target, type FROM nodereferences WHERE source = ?2").run(button, like);
db.prepare("INSERT INTO nodereferences (source, target, type) SELECT source, ?1, type FROM nodereferences WHERE target = ?2").run(button, like);
db.prepare("UPDATE nodeids SET identifier = ? WHERE id = ?").run(`${BUTTON.folder}.${BUTTON.name}`, button);

/* Change the displays */

for (const [path, edit] of Object.entries(EDIT)) {
  const { id, value } = find(path);
  const bytes = Buffer.from(value);
  const length = bytes.readInt32LE(2);
  const content = Buffer.from(change(path, bytes.subarray(6, 6 + length).toString("utf8"), edit));
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  db.prepare("UPDATE nodes SET value = ? WHERE nodeid = ?").run(Buffer.concat([start, content, bytes.subarray(6 + length)]), id);
}

/* Take the others out. Nothing may link to them any more. */

for (const path of RETIRE) {
  const { id } = find(path);
  if (db.prepare("SELECT 1 FROM nodeids WHERE ns = 1 AND identifier GLOB ?").get(`${path}.*`)) throw new Error(`${path} is not empty.`);
  db.prepare("DELETE FROM nodes WHERE nodeid = ?").run(id);
  db.prepare("DELETE FROM nodereferences WHERE source = ?1 OR target = ?1").run(id);
  db.prepare("DELETE FROM nodeids WHERE id = ?").run(id);
}
const texts = db.prepare("SELECT i.identifier AS path, n.value FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE n.value IS NOT NULL AND i.identifier NOT GLOB 'SYSTEM.JOURNALS.*'").all();
for (const { path, value } of texts) {
  const text = Buffer.from(value).toString("latin1");
  for (const gone of [...RETIRE, BUTTON.from]) if (new RegExp(`${gone.replaceAll(".", "\\.")}(?!\\w)`).test(text)) throw new Error(`${path} still links to ${gone}.`);
}

db.exec("COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${RETIRE.length} nodes taken out, ${BUTTON.name} moved to ${BUTTON.folder}, ${Object.keys(EDIT).length} displays changed\nIntegrity: ${state}`);
