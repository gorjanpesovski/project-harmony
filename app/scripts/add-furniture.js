// Adds the furniture of Pathfinder's Floor plan and the two recuperation units of Auto AHU, with the thin grey lines of Heat_Exchanger.
// The furniture is plain white, the recuperation units have the gradient of the other HVAC icons.
//   node scripts/add-furniture.js <nodes.db> <new nodes.db> <Pathfinder folder>
// The source is opened read-only. The result is always a new file. The six old drawings in OLD are deleted first.
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const [source, target, pathfinder] = process.argv.slice(2);
if (!pathfinder) throw new Error("Usage: node scripts/add-furniture.js <nodes.db> <new nodes.db> <Pathfinder folder>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);
const { FURNITURE, furnitureParts, newFurniture } = await import(pathToFileURL(resolve(join(pathfinder, "apps/floorplan/src/furniture.js"))));

const ICONS = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS.Icons";
const LINE = "#94A3B8";
const SIGN = "#64748B";
const LEAF = "#DCFCE7";
const BODY = "#FFFFFF";
const SHADED = "url(#sleekBodyGrad)";
const GRADIENT = `<defs>
  <linearGradient id="sleekBodyGrad" x1="0" x2="1" y1="0" y2="0">
   <stop offset="0" stop-color="#CBD5E1"/>
   <stop offset="0.14999999999999999" stop-color="#F1F5F9"/>
   <stop offset="0.55000000000000004" stop-color="#FFFFFF"/>
   <stop offset="0.88" stop-color="#E2E8F0"/>
   <stop offset="1" stop-color="#CBD5E1"/>
  </linearGradient>
 </defs>`;

// Five of these are replaced by a new drawing with the same name. Table is only deleted, Desk is the same rectangle.
const OLD = ["Furniture.Chair", "Furniture.Door", "Furniture.Round_Table", "Furniture.Table", "HVAC.Plate_Heat_Exchanger", "HVAC.Rotary_Heat_Exchanger"];

const NAMES = {
  desk: "Desk", lDesk: "L_Desk", chair: "Chair", drawer: "Drawer", shelf: "Shelf", cabinet: "Cabinet", sofa: "Sofa", plant: "Plant",
  roundTable: "Round_Table", meetingTable: "Meeting_Table", whiteboard: "Whiteboard", counter: "Counter", sink: "Sink", fridge: "Fridge",
  toilet: "Toilet", toiletStall: "Toilet_Stall", washbasin: "Washbasin", rack: "Storage_Rack", bench: "Bench", ahu: "Air_Handling_Unit", boiler: "Boiler",
  tank: "Buffer_Tank", panel: "Electrical_Panel", serverRack: "Server_Rack", cooling: "Cooling_Unit", ups: "UPS", stairs: "Staircase"
};

const number = (value) => String(Math.round(value * 1000) / 1000);
const element = (tag, attributes, indent = " ") =>
  `${indent}<${tag} ${Object.entries(attributes).filter(([, value]) => value !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, value]) => `${key}="${typeof value === "number" ? number(value) : value}"`).join(" ")}/>`;

function display(width, height, content, defs = "<defs/>") {
  return `<?xml version='1.0' encoding='UTF-8' standalone='no'?>
<svg height="${number(height)}" version="1.2" width="${number(width)}" xmlns="http://www.w3.org/2000/svg" xmlns:atv="http://webmi.atvise.com/2007/svgext" xmlns:xlink="http://www.w3.org/1999/xlink">
 ${defs}
 <metadata>
  <atv:gridconfig enabled="true" gridstyle="lines" height="10" width="10"/>
  <atv:snapconfig enabled="false" height="10" width="10"/>
 </metadata>
${content.join("\n")}
 <script atv:desc="" atv:name="" type="text/ecmascript"/>
</svg>
`;
}

/* Furniture: Pathfinder draws around 0,0, a display starts at the top left */

// The points of a path. Only an arc keeps its command, the others become plain lines.
function pathPoints(d) {
  const points = [];
  let x = 0;
  let y = 0;
  for (const [, command, rest] of d.matchAll(/([MLHVAZ])([^MLHVAZ]*)/g)) {
    const n = rest.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (command === "Z") { points.push({ command }); continue; }
    if (command === "H") x = n[0];
    else if (command === "V") y = n[0];
    else [x, y] = n.slice(-2);
    points.push({ command: command === "M" || command === "A" ? command : "L", arc: command === "A" ? n.slice(0, 5) : [], x, y });
  }
  return points;
}

// The outline of a part, to know how large the display has to be.
function corners({ tag, attrs: a }) {
  if (tag === "circle") return [[a.cx - a.r, a.cy - a.r], [a.cx + a.r, a.cy + a.r]];
  if (tag === "line") return [[a.x1, a.y1], [a.x2, a.y2]];
  if (tag === "path") return pathPoints(a.d).filter((point) => point.command !== "Z").map((point) => [point.x, point.y]);
  const list = [[a.x, a.y], [a.x + a.width, a.y], [a.x, a.y + a.height], [a.x + a.width, a.y + a.height]];
  if (!a.transform) return list;
  const { x, y, cos, sin } = placement(a.transform);
  return list.map(([px, py]) => [x + px * cos - py * sin, y + px * sin + py * cos]);
}

function placement(transform) {
  const [x, y, angle] = transform.match(/-?[\d.]+/g).map(Number);
  return { x, y, cos: Math.cos((angle * Math.PI) / 180), sin: Math.sin((angle * Math.PI) / 180) };
}

function furniture(type) {
  const parts = furnitureParts(newFurniture(type, 0, 0));
  const all = parts.flatMap(corners);
  const edge = 1.5; // room for half a line on every side
  const left = Math.min(...all.map(([x]) => x)) - edge;
  const top = Math.min(...all.map(([, y]) => y)) - edge;
  const width = Math.max(...all.map(([x]) => x)) + edge - left;
  const height = Math.max(...all.map(([, y]) => y)) + edge - top;

  const count = {};
  const next = (name) => `${name}_${(count[name] = (count[name] ?? 0) + 1)}`;
  const content = [];
  let hasBody = false;
  for (let index = 0; index < parts.length; index += 1) {
    const { tag, attrs: a, fill } = parts[index];

    // A chair at a table: seat, back and two arms, turned together
    if (a.transform) {
      const { x, y, cos, sin } = placement(a.transform);
      const chair = next("chair");
      const [cx, cy] = [x - left, y - top];
      const matrix = [cos, sin, -sin, cos, cx, cy].map((value) => String(Math.round(value * 10000) / 10000 + 0)).join(",");
      content.push(` <g atv:refpx="${number(cx)}" atv:refpy="${number(cy)}" id="${chair}" transform="matrix(${matrix})">`);
      for (const [offset, name] of ["seat", "back", "left_arm", "right_arm"].entries()) {
        const { transform, ...rect } = parts[index + offset].attrs;
        content.push(element("rect", { ...rect, ry: rect.rx, "atv:refpx": rect.x + rect.width / 2, "atv:refpy": rect.y + rect.height / 2, fill: BODY, id: `${chair}_${name}`, stroke: LINE, "stroke-width": "1" }, "  "));
      }
      content.push(" </g>");
      index += 3;
      continue;
    }

    const own = corners(parts[index]);
    const middle = (axis) => (Math.min(...own.map((point) => point[axis])) + Math.max(...own.map((point) => point[axis]))) / 2;
    const look = { "atv:refpx": middle(0) - left, "atv:refpy": middle(1) - top, stroke: LINE, "stroke-linecap": "round", "stroke-linejoin": "round" };
    if (tag === "line") {
      content.push(element("line", { ...look, id: next("line"), "stroke-width": "1.5", x1: a.x1 - left, x2: a.x2 - left, y1: a.y1 - top, y2: a.y2 - top }));
      continue;
    }
    const id = fill === "leaf" ? next("leaf") : fill === "none" ? next("sign") : hasBody ? next("part") : "body";
    if (id === "body") hasBody = true;
    const paint = { ...look, id, fill: fill === "leaf" ? LEAF : fill === "none" ? "none" : BODY, "stroke-width": "1" };
    if (tag === "circle") content.push(element("circle", { ...paint, cx: a.cx - left, cy: a.cy - top, r: a.r }));
    else if (tag === "rect") {
      const rx = id === "body" && Math.min(a.width, a.height) > 20 ? Math.max(a.rx ?? 0, 4) : a.rx; // the corners of Heat_Exchanger
      content.push(element("rect", { ...paint, x: a.x - left, y: a.y - top, width: a.width, height: a.height, rx, ry: rx }));
    } else {
      const d = pathPoints(a.d).map((point) => (point.command === "Z" ? "Z" : `${point.command}${[...point.arc, point.x - left, point.y - top].map(number).join(",")}`)).join("");
      const door = type === "toiletStall";
      content.push(element("path", { ...paint, d, ...(fill === "none" && { stroke: door ? LINE : SIGN, "stroke-width": door ? "1" : "1.5" }) }));
    }
  }
  return display(width, height, content);
}

/* The single door of Floor plan, 90 wide, with the hinge at the bottom right like the old Door */

const door = display(93.5, 94, [
  element("path", { "atv:refpx": 46.5, "atv:refpy": 47, d: "M91.5,2A90,90,0,0,0,1.5,92L91.5,92Z", fill: BODY, id: "swing", stroke: LINE, "stroke-linejoin": "round", "stroke-width": "1" }),
  element("line", { "atv:refpx": 91.5, "atv:refpy": 47, id: "leaf", stroke: LINE, "stroke-linecap": "round", "stroke-width": "4", x1: 91.5, x2: 91.5, y1: 92, y2: 2 })
]);

/* Recuperation units: 150 x 500, so they reach over both ducts next to the 103 x 203 icons */

const unit = [
  element("rect", { "atv:refpx": 75, "atv:refpy": 250, fill: SHADED, height: 499, id: "body", rx: 4, ry: 4, stroke: LINE, "stroke-width": "1", width: 149, x: 0.5, y: 0.5 }),
  element("polyline", { "atv:refpx": 75, "atv:refpy": 250, fill: "none", id: "diagonal_1", points: "4,4 146,496", stroke: LINE, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-width": "2" }),
  element("polyline", { "atv:refpx": 75, "atv:refpy": 250, fill: "none", id: "diagonal_2", points: "146,4 4,496", stroke: LINE, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-width": "2" })
];
// The two turning arrows, as they are drawn in Auto AHU
const ARROWS = "M101.26,242.5L102.187,242.5C103.745,242.5 104.999,241.246 104.999,239.687L104.999,222.812C104.999,221.675 104.319,220.645 103.264,220.21C102.209,219.777 101.002,220.023 100.195,220.82L94.136,226.891C88.945,222.59 82.264,220 74.999,220C59.882,220 47.378,231.179 45.303,245.722C45.01,247.773 46.429,249.671 48.479,249.964C50.53,250.257 52.429,248.828 52.721,246.789C54.28,235.879 63.667,227.5 74.999,227.5C80.201,227.5 84.983,229.257 88.792,232.222L83.319,237.695C82.51,238.503 82.276,239.71 82.709,240.765C83.144,241.82 84.175,242.5 85.311,242.5ZM104.705,254.277C104.999,252.226 103.569,250.328 101.53,250.035C99.491,249.742 97.581,251.171 97.288,253.21C95.729,264.108 86.343,272.488 75.01,272.488C69.807,272.488 65.025,270.73 61.217,267.765L66.679,262.304C67.487,261.495 67.721,260.289 67.288,259.233C66.854,258.178 65.823,257.5 64.687,257.5L47.811,257.5C46.252,257.5 45,258.752 45,260.312L45,277.187C45,278.324 45.679,279.354 46.733,279.789C47.788,280.222 48.995,279.976 49.803,279.179L55.874,273.108C61.053,277.409 67.733,280 74.999,280C90.116,280 102.62,268.82 104.695,254.277Z";
const middle = { "atv:refpx": 75, "atv:refpy": 250, fill: SHADED, stroke: LINE, "stroke-linejoin": "round", "stroke-width": "1" };

const ADD = [
  ...Object.keys(FURNITURE).map((type) => {
    if (!NAMES[type]) throw new Error(`No name planned for ${type}.`);
    return [`Furniture.${NAMES[type]}`, furniture(type)];
  }),
  ["Furniture.Door", door],
  ["HVAC.Plate_Heat_Exchanger", display(150, 500, [...unit, element("polygon", { ...middle, id: "plates", points: "75,214.645 110.355,250 75,285.355 39.645,250" })], GRADIENT)],
  ["HVAC.Rotary_Heat_Exchanger", display(150, 500, [...unit, element("circle", { ...middle, cx: 75, cy: 250, id: "wheel", r: 50 }), element("path", { "atv:refpx": 75, "atv:refpy": 250, d: ARROWS, fill: SIGN, id: "arrows", stroke: "none" })], GRADIENT)]
];

/* Put them in the master, as copies of a display that is there */

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
const find = db.prepare("SELECT i.id, n.value FROM nodeids i JOIN nodes n ON n.nodeid = i.id WHERE i.ns = 1 AND i.identifier = ?");
const example = find.get(`${ICONS}.HVAC.Cooler`);
const link = db.prepare("SELECT type FROM nodereferences WHERE source = ? AND target = ?");
const DOWN = link.get(find.get(`${ICONS}.HVAC`).id, example.id).type;
const UP = link.get(example.id, find.get(`${ICONS}.HVAC`).id).type;
const columns = db.prepare("PRAGMA table_info(nodes)").all().map((column) => column.name).filter((name) => name !== "nodeid").join(", ");
const addName = db.prepare("INSERT INTO nodeids (ns, type, identifier) SELECT ns, type, ? FROM nodeids WHERE id = ?");
const copyNode = db.prepare(`INSERT INTO nodes (nodeid, ${columns}) SELECT ?, ${columns} FROM nodes WHERE nodeid = ?`);
const fill = db.prepare("UPDATE nodes SET browsename = ?1, displayname = ?1, description = ?1, value = ?2 WHERE nodeid = ?3");
const addLink = db.prepare("INSERT INTO nodereferences (source, target, type) VALUES (?, ?, ?)");
const bytes = Buffer.from(example.value);
const tail = bytes.subarray(6 + bytes.readInt32LE(2));

db.exec("BEGIN");
for (const path of OLD) {
  const { id } = find.get(`${ICONS}.${path}`);
  db.prepare("DELETE FROM nodes WHERE nodeid = ?").run(id);
  db.prepare("DELETE FROM nodereferences WHERE source = ?1 OR target = ?1").run(id);
  db.prepare("DELETE FROM nodeids WHERE id = ?").run(id);
}
for (const [path, svg] of ADD) {
  if (find.get(`${ICONS}.${path}`)) throw new Error(`${path} exists already.`);
  const [folder, name] = path.split(".");
  const parent = find.get(`${ICONS}.${folder}`).id;
  const id = Number(addName.run(`${ICONS}.${path}`, example.id).lastInsertRowid);
  const content = Buffer.from(svg);
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  copyNode.run(id, example.id);
  fill.run(name, Buffer.concat([start, content, tail]), id);
  addLink.run(parent, id, DOWN);
  addLink.run(id, parent, UP);
}
db.exec("COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${OLD.length} old displays deleted, ${ADD.length} added:\n  ${ADD.map(([path]) => path).join("\n  ")}\nIntegrity: ${state}`);
