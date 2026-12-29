// Deletes Chiller and Expansion_Vessel, and gives the Network icons the colours and size of IP_Device.
//   node scripts/match-network-icons.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file. Ids and addresses stay as they are.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/match-network-icons.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const ROOT = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.";
const DROP = ["Icons.HVAC.Chiller", "Icons.HVAC.Expansion_Vessel"]; // nothing links to them

// Colours of IP_Device
const FILL = "#E2E8F0";
const BORDER = "#475569";
const NAME = "#1E293B";
const WAIT = "#64748B";
const IDLE = "#CBD5E1";
const IDLE_LINE = "#94A3B8";

const at = (x, y) => ({ "atv:refpx": String(x), "atv:refpy": String(y) });
const small = "matrix(0.46875,0,0,0.46875,0,0)"; // the 32 wide indicator becomes 15 wide, like the dots of IP_Device
const nodes = ["left_node", "top_node", "right_node", "bottom_node"];

// Gateway and Info already have the size and colours of IP_Device.
const DISPLAYS = {
  "Icons.Network.Hub": { shapes: { border: { fill: FILL } } },
  "Icons.Network.RTU_Device": {
    shapes: {
      background: { ...at(122.5, 42.5), fill: FILL, stroke: BORDER, "stroke-width": "2", x: "1", y: "1", width: "243", height: "83", rx: "6.075", ry: "6.225" },
      top_node: { ...at(122.5, 2.5), fill: BORDER, stroke: BORDER, x: "107.5", y: "0" },
      bottom_node: { ...at(122.5, 82.5), fill: BORDER, stroke: BORDER, x: "107.5", y: "80" },
      left_node: { ...at(2.5, 42.5), fill: BORDER, stroke: BORDER, x: "27.5", y: "-5" },
      right_node: { ...at(242.5, 42.5), fill: BORDER, stroke: BORDER, x: "27.5", y: "-245" },
      device_name: { ...at(50.223, 18.702), fill: NAME, x: "16.223", y: "24.702" },
      ip: { ...at(29.223, 42.303), fill: BORDER, x: "16.223", y: "48.303" },
      status: { ...at(23.223, 66.637), fill: WAIT, x: "16.223", y: "72.637" },
      S: { ...at(204.038, 42.303), fill: BORDER, x: "199.038", y: "48.303" },
      R: { ...at(204.538, 66.637), fill: BORDER, x: "199.038", y: "72.637" },
      id_7: { ...at(224.479, 42.304), transform: small, x: "462.888", y: "74.249" },
      id_6: { ...at(224.479, 66.637), transform: small, x: "462.888", y: "126.159" }
    },
    code: [
      ['<svg height="87.900000000000006" version="1.2" width="248.31"', '<svg height="85" version="1.2" width="245"'],
      ['name="true_color" value="#0026ff"', 'name="true_color" value="#3B82F6"'],
      ['name="true_color" value="#37ff00"', 'name="true_color" value="#22C55E"'],
      ['setStrokeWidth("background", 5)', 'setStrokeWidth("background", 3)'],
      ['setStrokeWidth("background", 3);\n\twebMI.gfx.setStroke("background", "#414142")', `setStrokeWidth("background", 2);\n\twebMI.gfx.setStroke("background", "${BORDER}")`],
      ...nodes.map((id) => [`setFill("${id}", "#414142")`, `setFill("${id}", "${BORDER}")`]),
      ['setFill("status", "#2A7A53")', 'setFill("status", "#15803D")'],
      ['setFill("status", "#A32A3A")', 'setFill("status", "#B91C1C")'],
      ['setFill("status", "#D97F33")', 'setFill("status", "#B45309")']
    ]
  },
  // The two dots of RTU_Device, which is the only display that uses it.
  "Indicators.Communication": {
    shapes: { led: { fill: IDLE, stroke: IDLE_LINE } },
    code: [['defaultvalue="#474747" desc="False Color"', `defaultvalue="${IDLE}" desc="False Color"`]]
  }
};

function once(text, from, to, name) {
  if (text.split(from).length !== 2) throw new Error(`${name}: not found exactly once: ${from}`);
  return text.replace(from, () => to);
}

function change(name, text, { shapes, code = [] }) {
  let after = text;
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
for (const name of DROP) {
  const { id } = find.get(ROOT + name);
  db.prepare("DELETE FROM nodes WHERE nodeid = ?").run(id);
  db.prepare("DELETE FROM nodereferences WHERE source = ?1 OR target = ?1").run(id);
  db.prepare("DELETE FROM nodeids WHERE id = ?").run(id);
}
for (const [name, display] of Object.entries(DISPLAYS)) {
  const { id, value } = find.get(ROOT + name);
  const bytes = Buffer.from(value);
  const length = bytes.readInt32LE(2);
  const content = Buffer.from(change(name, bytes.subarray(6, 6 + length).toString("utf8"), display));
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  setValue.run(Buffer.concat([start, content, bytes.subarray(6 + length)]), id);
}
db.exec("COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${DROP.length} displays deleted, ${Object.keys(DISPLAYS).length} changed\nIntegrity: ${state}`);
