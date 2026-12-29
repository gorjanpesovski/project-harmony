// Sorts the T3-Tech displays (OBJECTDISPLAYS) by what they are for, with English names and no numbers.
//   node scripts/structure-library.js <nodes.db> <new nodes.db>
// The source is opened read-only. The result is always a new file.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const [source, target] = process.argv.slice(2);
if (!target) throw new Error("Usage: node scripts/structure-library.js <nodes.db> <new nodes.db>");
if (existsSync(target)) throw new Error(`${target} already exists. It is not overwritten.`);

const ROOT = "SYSTEM.LIBRARY.PROJECT.OBJECTDISPLAYS";

// Old folder: { old name: new address }
const MOVE = {
  "4. Gumbi": { Avtomatsko_Alarmiranje_Trigger: "Developer_Tools.Automatic_Alarming_Trigger" },
  "4. Gumbi.Header": { Developer: "Buttons.Header.Developer", User: "Buttons.Header.User" },
  "4. Gumbi.Round_Buttons": { Button: "Buttons.Round_Button", Close_Popup: "Buttons.Close_Popup" },
  "4. Gumbi.Rectangular_Buttons": Object.fromEntries([1, 2, 3, 4, 5, 6].map((units) => [`${units}U`, `Buttons.Rectangular.Rectangular_Button_${units}U`])), // the width of the button
  "5. In_and_Out": {
    Custom_In_Out_Normal: "Values.Custom_In_Out_Normal",
    Custom_Info_Start_Anchored: "Values.Custom_Info_Start_Anchored",
    Custom_Info_Middle_Anchored: "Values.Custom_Info_Middle_Anchored",
    Custom_Info_End_Anchored: "Values.Custom_Info_End_Anchored"
  },
  "7. Indikatorji": { Communication: "Indicators.Communication", General: "Indicators.General", Custom_Text_Output: "Values.Custom_Text_Output" },
  "7. Indikatorji.Lights": { Circle: "Indicators.Lights.Circle", Dot: "Indicators.Lights.Dot", Line: "Indicators.Lights.Line" },
  "8. Kontrola in Prikaz": {
    "Adder_Subtractor _Button": "Buttons.Add_Subtract_Button",
    "Adder_Subtractor _Button_2": "Buttons.Add_Subtract_Pair",
    On_Off_Button: "Buttons.On_Off.On_Off_Button",
    On_Off_Button_Lights: "Buttons.On_Off.On_Off_Button_Lights",
    On_Off_Button_Meeting: "Buttons.On_Off.On_Off_Button_Meeting",
    On_Off_Button_Simple: "Buttons.On_Off.On_Off_Button_Simple_Light",
    On_Off_Button_Simple_2: "Buttons.On_Off.On_Off_Button_Simple_Power",
    Stikalo: "Controls.Switch",
    Radio_Button: "Controls.Radio_Button",
    Horizontal_Slider: "Controls.Horizontal_Slider",
    Horizonta_Slider_Status: "Controls.Horizontal_Slider_Status",
    Vertikalni_Drsnik: "Controls.Vertical_Slider",
    Blinds: "Controls.Blinds",
    Current_Hour_Mode: "Indicators.Current_Hour_Mode",
    Krozni_Merilnik: "Gauges.Round_Gauge",
    Polkrozni_Merilnik: "Gauges.Half_Round_Gauge",
    Polkrozni_Merilnik_Setpoint: "Gauges.Half_Round_Gauge_Setpoint",
    Polkrozni_Merilnik_2_Setpoint: "Gauges.Half_Round_Gauge_Simple"
  },
  "8. Kontrola in Prikaz.Kalorimetri": {
    New: "Gauges.Heat_Meter.Heat_Meter",
    Radial_Gauge: "Gauges.Heat_Meter.Radial_Gauge",
    Ring_Gauge: "Gauges.Heat_Meter.Ring_Gauge",
    Temperatures: "Gauges.Heat_Meter.Temperatures"
  },
  "8. Kontrola in Prikaz.Posebne funkcije": { Omogocanje_Vizualizacijo_Topologija: "Developer_Tools.Enable_Topology_View" },
  "6. Ikone": {
    Crpalka: "Icons.HVAC.Pump",
    Dvosmerni_Ventil: "Icons.HVAC.Two_Way_Valve",
    Trismerni_Ventil: "Icons.HVAC.Three_Way_Valve",
    Energy_Valve: "Icons.HVAC.Energy_Valve",
    Nepovratna_Loputa: "Icons.HVAC.Check_Valve",
    Ekspanzijska_Posoda: "Icons.HVAC.Expansion_Vessel",
    Zalogovnik: "Icons.HVAC.Storage_Tank",
    Toplotni_Izmenjevalnik: "Icons.HVAC.Heat_Exchanger",
    Kocka: "Icons.HVAC.Plate_Heat_Exchanger",
    Rototerm: "Icons.HVAC.Rotary_Heat_Exchanger",
    Filter: "Icons.HVAC.Filter",
    Grelec: "Icons.HVAC.Heater",
    Hladilec: "Icons.HVAC.Cooler",
    Vlazilec: "Icons.HVAC.Humidifier",
    Zaluzija: "Icons.HVAC.Damper",
    Ventilator: "Icons.HVAC.Fan",
    Hladilni_Agregat: "Icons.HVAC.Chiller",
    Delta_P: "Icons.Sensors.Differential_Pressure",
    Senzor_Vlaznosti: "Icons.Sensors.Humidity_Sensor",
    Temperaturni_Sezor: "Icons.Sensors.Temperature_Sensor",
    Tlacni_Senzor: "Icons.Sensors.Pressure_Sensor",
    Varnostni_Termostat: "Icons.Sensors.Safety_Thermostat",
    Varnostno_Tlacno_Stikalo: "Icons.Sensors.Safety_Pressure_Switch",
    Opozorilo: "Icons.Alarms.Warning",
    Pozarni_Alarm: "Icons.Alarms.Fire_Alarm"
  },
  "6. Ikone.Pohistvo": { Chair: "Icons.Furniture.Chair", Door: "Icons.Furniture.Door", Round_Table: "Icons.Furniture.Round_Table", Table: "Icons.Furniture.Table" },
  "6. Ikone.Topologija": {
    Gateway: "Icons.Network.Gateway",
    Hub: "Icons.Network.Hub",
    Info: "Icons.Network.Info",
    IP_Naprava: "Icons.Network.IP_Device",
    RTU_Naprava: "Icons.Network.RTU_Device"
  },
  "1. Glavni Zaslon": { Komponenta: "Heating_Station.Overview.Card", Komponenta_noTemp: "Heating_Station.Overview.Card_No_Temperature" },
  "1. Glavni Zaslon.1. Toplotna Postaja": {
    "2_Veje": "Heating_Station.Overview.Two_Branches",
    "3_Veje": "Heating_Station.Overview.Three_Branches",
    "4_Veje": "Heating_Station.Overview.Four_Branches"
  },
  "2. Toplotna Postaja": { Veja: "Heating_Station.Branch" },
  "2. Toplotna Postaja.1. Nastavitve": {
    Rezim: "Heating_Station.Settings.Mode",
    Sistem: "Heating_Station.Settings.System",
    Veja: "Heating_Station.Settings.Branch",
    Veja2: "Heating_Station.Settings.Branch_No_Schedule"
  },
  "2. Toplotna Postaja.1. Nastavitve.Posamezne_Nastavitve": {
    Antilegionella: "Heating_Station.Settings.Individual.Legionella_Protection",
    Cirkulacijska_Crpalka: "Heating_Station.Settings.Individual.Circulation_Pump",
    Glavne_Nastavitve: "Heating_Station.Settings.Individual.Main_Settings",
    Glavne_Nastavitve_HLA: "Heating_Station.Settings.Individual.Main_Settings_Cooling",
    Glavne_Nastavitve_noSetpoint: "Heating_Station.Settings.Individual.Main_Settings_No_Setpoint",
    Glavne_Nastavitve_noSetpoint_HLA: "Heating_Station.Settings.Individual.Main_Settings_No_Setpoint_Cooling",
    Glavne_Nastavitve_noSetpoint_Konvektorji: "Heating_Station.Settings.Individual.Main_Settings_No_Setpoint_Convectors",
    Glavne_Nastavitve_noSetpoint_HLA_Konvektorji: "Heating_Station.Settings.Individual.Main_Settings_No_Setpoint_Cooling_Convectors",
    Krivulja: "Heating_Station.Settings.Individual.Heating_Curve",
    STV: "Heating_Station.Settings.Individual.Hot_Water",
    STV_Pretocni_Modul: "Heating_Station.Settings.Individual.Hot_Water_Flow_Module",
    Urnik: "Heating_Station.Settings.Individual.Schedule"
  },
  "2. Toplotna Postaja.2. Servisne Funkcije": { Analogni_Izhodi: "Heating_Station.Service.Analog_Output", Digitalni_Izhod: "Heating_Station.Service.Digital_Output" },
  Advanced: { Display: "Weather.Weather_Station", Light_Levels: "Weather.Light_Levels", Sun_Position: "Weather.Sun_Position", Wind: "Weather.Wind" },
  "Advanced.Display": {
    Ilumination_and_Radiation: "Weather.Illumination_and_Radiation",
    Rain: "Weather.Rain",
    Number_Output: "Values.Number_Output",
    Custom_Yes_No: "Values.Custom_Yes_No"
  },
  "Advanced.AlarmLog": { Dsiplay: "Alarms.Alarm_List" },
  "Advanced.Graphs": { datePicker: "Charts.Date_Picker", timeRangeSelector: "Charts.Time_Range_Selector" },
  "JS Libraries": { ExternalChart: "Charts.External_Chart", ExternalChart_CoolingCurve: "Charts.External_Chart_Cooling_Curve" },
  Developer_Tools: {
    Automatic_Alarming: "Developer_Tools.Automatic_Alarming",
    Automatic_Historization: "Developer_Tools.Automatic_Historization",
    Calculate_RTU_Return_Time: "Developer_Tools.Calculate_RTU_Return_Time",
    OPC_Certificate: "Developer_Tools.OPC_Certificate"
  }
};

// An empty display, and an older copy of the timeline that Scheduler has.
const DROP = /^(FlatComponents(\..*)?|JS Libraries\.New Display|timeline)$/;
const KEEP = "LAYOUTS"; // an empty folder of atvise

// Links in the master to displays that do not exist any more, and what replaced them.
const REPLACED = {
  "4. Gumbi.Okrogli_Gumbi.Zapri_Okno": "Buttons.Close_Popup",
  "4. Gumbi.Okrogli_Gumb": "Buttons.Round_Button",
  "4. Gumbi.Odpri_Tab_Gumb": "Buttons.Round_Button",
  "5. In_and_Out.Custom_In_Out_Celsius": "Values.Custom_In_Out_Normal"
};

const moves = new Map(Object.entries(MOVE).flatMap(([folder, names]) => Object.entries(names).map(([name, to]) => [`${folder}.${name}`, to])));
if (new Set(moves.values()).size !== moves.size) throw new Error("Two displays have the same new address.");

const original = new DatabaseSync(source, { readOnly: true });
original.prepare("VACUUM INTO ?").run(target);
original.close();

const db = new DatabaseSync(target);
db.exec("PRAGMA temp_store = MEMORY; BEGIN; CREATE INDEX harmony_target ON nodereferences (target)");
const find = db.prepare("SELECT i.id, n.nodeclass AS cls FROM nodeids i JOIN nodes n ON n.nodeid = i.id WHERE i.ns = 1 AND i.identifier = ?");
const removeNode = db.prepare("DELETE FROM nodes WHERE nodeid = ?");
const removeRefs = db.prepare("DELETE FROM nodereferences WHERE source = ?1 OR target = ?1");
const removeName = db.prepare("DELETE FROM nodeids WHERE id = ?");
const removeLink = db.prepare("DELETE FROM nodereferences WHERE source = ? AND target = ?");
const addLink = db.prepare("INSERT INTO nodereferences (source, target, type) VALUES (?, ?, ?)");
const typeOfLink = db.prepare("SELECT type FROM nodereferences WHERE source = ? AND target = ?");
const rename = db.prepare("UPDATE nodeids SET identifier = ? WHERE id = ?");
const label = db.prepare("UPDATE nodes SET browsename = ?1, displayname = ?1, description = ?1 WHERE nodeid = ?2");

const root = find.get(ROOT).id;
const example = find.get(`${ROOT}.${KEEP}`).id;
const DOWN = typeOfLink.get(root, example).type;
const UP = typeOfLink.get(example, root).type;
const nodes = db.prepare("SELECT i.id, substr(i.identifier, ?) AS path, n.nodeclass AS cls FROM nodeids i JOIN nodes n ON n.nodeid = i.id WHERE i.ns = 1 AND i.identifier GLOB ?").all(ROOT.length + 2, `${ROOT}.*`);
const byPath = new Map(nodes.map((node) => [node.path, node]));

// Every display must have a new place or be dropped on purpose.
const displays = nodes.filter((node) => node.cls !== 1);
const forgotten = displays.filter((node) => !moves.has(node.path) && !DROP.test(node.path)).map((node) => node.path);
const missing = [...moves.keys()].filter((path) => !byPath.has(path));
if (forgotten.length || missing.length) throw new Error(`Not planned: ${forgotten.join(", ")}\nNot found: ${missing.join(", ")}`);

/* Take everything out of the old folders, then delete the folders */

const oldFolders = nodes.filter((node) => node.cls === 1 && node.path !== KEEP);
const parents = db.prepare("SELECT source FROM nodereferences WHERE target = ? AND type = ?");
for (const from of moves.keys()) {
  const { id } = byPath.get(from);
  for (const { source: parent } of parents.all(id, DOWN)) {
    removeLink.run(parent, id);
    removeLink.run(id, parent);
  }
}
for (const { id } of [...displays.filter((node) => DROP.test(node.path)), ...oldFolders]) {
  removeNode.run(id);
  removeRefs.run(id);
  removeName.run(id);
}

/* New folders and names */

const addName = db.prepare("INSERT INTO nodeids (ns, type, identifier) SELECT ns, type, ? FROM nodeids WHERE id = ?");
const columns = db.prepare("PRAGMA table_info(nodes)").all().map((column) => column.name).filter((name) => name !== "nodeid").join(", ");
const copyNode = db.prepare(`INSERT INTO nodes (nodeid, ${columns}) SELECT ?, ${columns} FROM nodes WHERE nodeid = ?`);
const folders = new Map([["", root]]);

function folder(path) {
  if (folders.has(path)) return folders.get(path);
  const at = path.lastIndexOf(".");
  const parent = folder(at < 0 ? "" : path.slice(0, at));
  const id = Number(addName.run(`${ROOT}.${path}`, example).lastInsertRowid);
  copyNode.run(id, example);
  label.run(path.slice(at + 1), id);
  addLink.run(parent, id, DOWN);
  addLink.run(id, parent, UP);
  folders.set(path, id);
  return id;
}

for (const [from, to] of [...moves].sort(([, a], [, b]) => (a < b ? -1 : 1))) {
  const { id } = byPath.get(from);
  const at = to.lastIndexOf(".");
  const parent = folder(to.slice(0, at));
  rename.run(`${ROOT}.${to}`, id);
  label.run(to.slice(at + 1), id);
  addLink.run(parent, id, DOWN);
  addLink.run(id, parent, UP);
}

/* Links, written with a space or with %20 */

const addresses = new Map([...moves, ...Object.entries(REPLACED)].flatMap(([from, to]) => [[from, to], [from.replaceAll(" ", "%20"), to]]));
const escaped = [...addresses.keys()].sort((a, b) => b.length - a.length).map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const LINK = new RegExp(`(SYSTEM\\.LIBRARY\\.PROJECT\\.OBJECTDISPLAYS\\.)(${escaped.join("|")})(?![\\w%]|[. ]\\w)`, "g");
const setValue = db.prepare("UPDATE nodes SET value = ? WHERE nodeid = ?");
const edited = [];
for (const { id, path, value } of db.prepare("SELECT i.id, i.identifier AS path, n.value FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE n.value IS NOT NULL").all()) {
  if (!(value instanceof Uint8Array) || ![12, 15, 16].includes(value[1]) || String(path).startsWith("SYSTEM.JOURNALS.")) continue;
  const bytes = Buffer.from(value);
  const length = Math.max(bytes.readInt32LE(2), 0);
  const before = bytes.subarray(6, 6 + length).toString("latin1"); // latin1 keeps every byte as it is
  let after = before.replace(LINK, (all, start, from) => start + addresses.get(from));
  // The old button only opened a tab. The one that replaced it has to be told.
  if (before.includes("Odpri_Tab_Gumb")) after = after.replace(/(<svg [^>]*id="id_38"[^>]*>)/, '$1\n  <atv:argument name="functionality" value="Open tab"/>');
  // The header still had the logo of a site. Its place stays free for the logo of the next site.
  if (path === "AGENT.DISPLAYS.Default") after = after.replace(/\n[ \t]*<image [^>]*id="id_0"[^>]*xlink:href="data:image\/png;base64,[^>]*\/>/, "");
  if (after === before) continue;
  const content = Buffer.from(after, "latin1");
  const start = Buffer.from(bytes.subarray(0, 6));
  start.writeInt32LE(content.length, 2);
  setValue.run(Buffer.concat([start, content, bytes.subarray(6 + length)]), id);
  edited.push(path);
}

db.exec("DROP INDEX harmony_target; COMMIT; VACUUM");
const state = db.prepare("PRAGMA integrity_check").get().integrity_check;
db.close();
console.log(`${target}\n${moves.size} displays moved, ${displays.length - moves.size} deleted, ${folders.size - 1} folders made, ${oldFolders.length} old folders deleted\nLinks changed in ${edited.length} nodes\nIntegrity: ${state}`);
