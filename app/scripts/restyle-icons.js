// Gives nine HVAC icons the look of Heat_Exchanger and Storage_Tank: a soft grey body and thin grey lines.
//   node scripts/restyle-icons.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file. Sizes, ids and links stay as they are.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/restyle-icons.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const FOLDER = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.Icons.HVAC";
const LINE = "#94A3B8";
const SIGN = "#64748B"; // letters and signs, a little darker so they can be read

// The same gradient, with the same id, as in the two model icons.
const DEFS = `<defs>
  <linearGradient id="sleekBodyGrad" x1="0" x2="1" y1="0" y2="0">
   <stop offset="0" stop-color="#CBD5E1"/>
   <stop offset="0.14999999999999999" stop-color="#F1F5F9"/>
   <stop offset="0.55000000000000004" stop-color="#FFFFFF"/>
   <stop offset="0.88" stop-color="#E2E8F0"/>
   <stop offset="1" stop-color="#CBD5E1"/>
  </linearGradient>
 </defs>`;

const body = { fill: "url(#sleekBodyGrad)", stroke: LINE, "stroke-width": "1" };
const box = { ...body, rx: "4" };
const round = { "stroke-linecap": "round", "stroke-linejoin": "round" };
const line = { ...round, stroke: LINE, "stroke-width": "2" };
const sign = { ...round, stroke: SIGN, "stroke-width": "2" };
const pivot = { fill: "#CBD5E1", stroke: LINE, "stroke-width": "1" };
const valve = { ...body, "stroke-linejoin": "round", "stroke-width": "1.5" };
const letter = { ...round, stroke: SIGN, "stroke-width": "1.5" };

// Line widths and the off colour of the two motor valves are parameters that their scripts use.
const valveCode = [
  ['defaultvalue="#1E293B" desc="Off Color"', 'defaultvalue="#CBD5E1" desc="Off Color"'],
  ['defaultvalue="2" desc="Stroke Width"', 'defaultvalue="1.5" desc="Stroke Width"'],
  ['defaultvalue="3" desc="Hover Stroke Width"', 'defaultvalue="2.5" desc="Hover Stroke Width"'],
  ['webMI.query["stroke_width"] || 2;', 'webMI.query["stroke_width"] || 1.5;'],
  ['webMI.query["hover_stroke_width"] || 3;', 'webMI.query["hover_stroke_width"] || 2.5;']
];

// Icon: the attributes to change by id, and the code that sets the old look.
const ICONS = {
  Cooler: { shapes: { id_0: box, id_3: { ...line, points: "99,4.5 4,198.5" }, id_6: { ...line, points: "99,198.5 4,4.5" }, id_2: sign } },
  Heater: { shapes: { id_0: box, id_3: { ...line, points: "99,4.5 4,198.5" }, id_1: sign, id_2: sign } },
  Filter: { shapes: { id_0: box, id_3: { ...line, points: "4,4 99,43 4,82 99,121 4,160 99,199" } } },
  Fan: {
    shapes: {
      id_0: body,
      id_1: { ...line, fill: "none", points: "13.2,20.5 97.9,38.1" },
      id_4: { ...line, fill: "none", points: "13.2,81.5 97.9,63.9" }
    }
  },
  Humidifier: {
    shapes: {
      id_0: box,
      id_1: line,
      ...Object.fromEntries(["id_2", "id_4", "id_7", "id_9", "id_11", "id_13"].map((id) => [id, line])),
      ...Object.fromEntries(["id_3", "id_8", "id_12"].map((id) => [id, { ...line, "stroke-width": "1" }]))
    }
  },
  Damper: {
    shapes: {
      id_0: box,
      ...Object.fromEntries(["id_3", "id_1", "id_2", "id_4"].map((id) => [id, { ...line, "stroke-width": "3" }])),
      ...Object.fromEntries(["id_6", "id_7", "id_8", "id_9"].map((id) => [id, pivot])),
      id_19: { stroke: LINE },
      id_20: { stroke: LINE, "stroke-width": "1" },
      id_5: sign
    },
    code: [['webMI.gfx.setStroke("id_5", "#05131D");', `webMI.gfx.setStroke("id_5", "${SIGN}");`]]
  },
  Energy_Valve: {
    shapes: { id_0: { ...valve, rx: "4", ry: "4" }, id_1: { stroke: LINE, "stroke-width": "1.5" }, id_8: { ...letter, fill: "none" }, id_3: valve, id_5: valve, id_6: valve },
    code: ["id_0", "id_3", "id_5", "id_6", "id_8"].flatMap((id) => [
      [`webMI.gfx.setStrokeWidth("${id}", 3);`, `webMI.gfx.setStrokeWidth("${id}", 2.5);`],
      [`webMI.gfx.setStrokeWidth("${id}", 2);`, `webMI.gfx.setStrokeWidth("${id}", 1.5);`]
    ])
  },
  Two_Way_Valve: { shapes: { left: valve, right: valve, hub: valve, actuator: valve, stem: { stroke: LINE, "stroke-width": "1.5" }, letter_m: letter }, code: valveCode },
  Three_Way_Valve: { shapes: { A: valve, AB: valve, B: valve, circle: valve, actuator: valve, stem: { stroke: LINE, "stroke-width": "1.5" }, letter_m: letter }, code: valveCode }
};

function once(text, from, to, name) {
  if (text.split(from).length !== 2) throw new Error(`${name}: not found exactly once: ${from}`);
  return text.replace(from, () => to);
}

function change(name, text, { shapes, code = [] }) {
  let after = once(text, "<defs/>", DEFS, name);
  for (const [id, values] of Object.entries(shapes)) {
    const tag = after.match(new RegExp(`<\\w+ [^>]*\\bid="${id}"[^>]*>`))?.[0];
    if (!tag) throw new Error(`${name}: no element ${id}`);
    const attributes = Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
    const list = Object.entries({ ...attributes, ...values }).sort(([a], [b]) => (a < b ? -1 : 1)); // atvise sorts them too
    after = once(after, tag, `${tag.match(/^<\w+/)[0]} ${list.map(([key, value]) => `${key}="${value}"`).join(" ")}${tag.endsWith("/>") ? "/>" : ">"}`, name);
  }
  for (const [from, to] of code) after = once(after, from, to, name);
  return after;
}

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
const find = db.prepare("SELECT i.id, n.value FROM nodeids i JOIN nodes n ON n.nodeid = i.id WHERE i.ns = 1 AND i.identifier = ?");
const setValue = db.prepare("UPDATE nodes SET value = ? WHERE nodeid = ?");
db.exec("BEGIN");
for (const [name, icon] of Object.entries(ICONS)) {
  const { id, value } = find.get(`${FOLDER}.${name}`);
  const bytes = Buffer.from(value);
  const length = bytes.readInt32LE(2);
  const content = Buffer.from(change(name, bytes.subarray(6, 6 + length).toString("utf8"), icon));
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  setValue.run(Buffer.concat([start, content, bytes.subarray(6 + length)]), id);
}
db.exec("COMMIT");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${Object.keys(ICONS).length} icons changed\nIntegrity: ${state}`);
