import { randomUUID } from "node:crypto";
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { DatabaseSync } from "node:sqlite";
import { compareFiles } from "./compare.js";
import { blobId, buildComponents } from "./components.js";
import { inspect } from "./inspect.js";
import { masterNodes, masterParts } from "./master.js";
import { readNodes } from "./nodesdb.js";
import { addContent, changeMaster, copyNodes, emptyLike, libraryFolders, parentPath, pathsBelow, setContent } from "./nodeswrite.js";
import { drawPicture } from "./picture.js";
import { HOME, masterPath } from "./store.js";
import { OWN, friendly } from "../scope.js";

// A proposal is a folder with proposal.json and a small nodes.db that holds only its own nodes, so it can be shown like the master.
// One that changes a part also has before.db, with the part as it was. "nodes" are the new nodes, "edits" the changed ones.
// Nothing gets into the master before an administrator approves it.
const FOLDER = join(HOME, "proposals");
const UPLOADS = join(FOLDER, "uploads"); // nodes.db files of other projects, until the proposal is made
const LIBRARY = "SYSTEM.LIBRARY.PROJECT.";
const DISPLAYS = `${LIBRARY}OBJECTDISPLAYS`;
const DISPLAY_FOLDER = /^SYSTEM\.LIBRARY\.PROJECT\.(CAREL\.)?OBJECTDISPLAYS(?=\.|$)/;
const SCRIPTS = /^SYSTEM\.LIBRARY\.PROJECT\.(CAREL\.)?(SERVERSCRIPTS|MENUSCRIPTS|WEBMIMETHODS|QUICKDYNAMICS)(?=\.|$)/;
const QUICK = /^SYSTEM\.LIBRARY\.PROJECT\.(CAREL\.)?QUICKDYNAMICS(?=\.|$)/;
const TYPES = "VariableTypes.ATVISE.";
const DISPLAY = /<svg\b[\s\S]*<\/svg>\s*$/;
const SCRIPT = /^\s*(<\?xml[^>]*>\s*)?<script\b/;
const ID = /^[0-9a-f-]{36}$/;
const DAY = 24 * 3600_000;

const line = (value, length) => String(value ?? "").trim().replace(/\s+/g, " ").slice(0, length);
const text = (value) => String(value ?? "").replace(/\r\n/g, "\n").trim().slice(0, 5000);

/* Reading */

const metaFile = (id) => join(FOLDER, id, "proposal.json");
const nodesFile = (id) => join(FOLDER, id, "nodes.db");

function read(id) {
  return ID.test(id ?? "") && existsSync(metaFile(id)) ? JSON.parse(readFileSync(metaFile(id), "utf8")) : null;
}

function write(proposal) {
  const file = metaFile(proposal.id);
  writeFileSync(`${file}.new`, `${JSON.stringify(proposal, null, 2)}\n`);
  renameSync(`${file}.new`, file);
}

const summary = ({ nodes, folders, edits = [], ...proposal }) => ({ ...proposal, change: edits.length > 0 });

// Newest first
export function proposals() {
  if (!existsSync(FOLDER)) return [];
  return readdirSync(FOLDER).map(read).filter(Boolean).map(summary).sort((a, b) => b.date.localeCompare(a.date));
}

export const openCount = () => proposals().filter((proposal) => proposal.state === "open").length;

const contents = new Map(); // the nodes of a proposal never change

function content(id, file = "nodes.db") {
  const key = `${id}/${file}`;
  if (!contents.has(key)) {
    const nodes = readNodes(join(FOLDER, id, file));
    contents.set(key, { nodes, parts: buildComponents(nodes) });
    if (contents.size > 20) contents.delete(contents.keys().next().value);
  }
  return contents.get(key);
}

const oldContent = (found) => (found.edits?.length ? content(found.id, "before.db") : null);

function decoded(value) {
  try {
    return decodeURIComponent(value.replace(/&amp;/g, "&"));
  } catch {
    return value;
  }
}

// What the person who decides should know: what is missing in the master, and addresses of a site.
function remarks(found, { nodes, parts }) {
  const master = masterNodes();
  const before = oldContent(found)?.nodes; // what a changed part already had is not worth a remark
  const missing = new Map();
  const site = new Map();
  const note = (map, key, label) => map.set(key, new Set([...(map.get(key) ?? []), label]));
  for (const part of parts) for (const file of part.files) {
    if (!/\.(svg|xml|js|html)$/.test(file.name)) continue;
    const source = file.data.toString("utf8");
    const old = before?.get(file.node)?.value.toString("utf8") ?? "";
    for (const [, link] of source.matchAll(/["'`]((?:SYSTEM\.LIBRARY\.PROJECT|ObjectTypes\.PROJECT)\.[^"'`<>\n]+)["'`]/g)) {
      const address = decoded(link);
      if (old.includes(link) || /[$.]$|\$/.test(address) || master.has(address) || nodes.has(address)) continue;
      note(missing, address, part.label);
    }
    for (const [address] of source.matchAll(/\bAGENT\.OBJECTS\.[\w.]*\w/g)) if (!old.includes(address)) note(site, address, part.label);
  }
  const list = (map) => [...map].map(([address, labels]) => ({ address, parts: [...labels] })).sort((a, b) => a.address.localeCompare(b.address));
  return { missing: list(missing), site: list(site), left: found.left ?? [] };
}

// Parts whose content in the master is not the one the change was made from.
function outdated(found) {
  const master = masterNodes();
  return (found.edits ?? []).filter(({ node, sha }) => !Buffer.isBuffer(master.get(node)?.value) || blobId(master.get(node).value) !== sha).map(({ node }) => node);
}

export async function proposal(id) {
  const found = read(id);
  if (!found) return null;
  const inside = content(id);
  const master = masterNodes();
  const before = oldContent(found)?.parts[0].files;
  const readable = (files) => files.map((file) => ({ ...file, read: () => file.data }));
  return {
    ...summary(found),
    parts: inside.parts.map(({ files, ...part }) => ({ ...part, files: files.map((file) => file.name) })),
    differences: before ? (await compareFiles(readable(before), readable(inside.parts[0].files))).filter((file) => file.state !== "same") : [],
    outdated: found.state === "open" ? outdated(found) : [],
    taken: found.state === "open" ? found.nodes.filter((path) => master.has(path)) : [],
    remarks: found.state === "open" ? remarks(found, inside) : { missing: [], site: [], left: [] }
  };
}

// before gives the file as it was, for a proposal that changes a part.
export function proposalFile(id, part, name, before = false) {
  const found = read(id);
  if (!found) return null;
  return (before ? oldContent(found) : content(id))?.parts.find((entry) => entry.id === part)?.files.find((file) => file.name === name)?.data ?? null;
}

export function showFile(id, part, name) {
  const data = proposalFile(id, part, name);
  return data ? { name, size: data.length, ...inspect(name, data) } : null;
}

export function proposalPicture(id, part, name, before = false) {
  const data = proposalFile(id, part, name, before);
  if (!data) return null;
  const { nodes } = content(id);
  return drawPicture(data.toString("utf8"), (address) => {
    const value = (nodes.get(address) ?? masterNodes().get(address))?.value;
    return Buffer.isBuffer(value) ? value.toString("utf8") : null;
  });
}

/* Making a proposal */

function openMaster() {
  return new DatabaseSync(masterPath(), { readOnly: true, timeout: 4000 });
}

function nameOfFolder(path) {
  return trailOf(path, (name) => masterNodes().has(name)).join(" / ");
}

// The names in the tree of the folders down to this one
function trailOf(path, exists) {
  const trail = [];
  for (let at = path, up; at?.startsWith(LIBRARY); at = up) {
    up = parentPath(at, exists);
    trail.unshift(at.slice((up?.startsWith(LIBRARY) ? up : LIBRARY.slice(0, -1)).length + 1));
  }
  trail[0] = friendly(trail[0]);
  return trail;
}

// Where a new display or script can go. key is the folder in the address of the Parts page.
export function folders() {
  const db = openMaster();
  try {
    const all = libraryFolders(db);
    const has = new Set(all);
    const place = (path) => {
      const trail = trailOf(path, (name) => has.has(name));
      return { path, name: trail.join(" / "), key: trail.join("/") };
    };
    const list = (paths) => paths.map(place).sort((a, b) => b.name.startsWith(OWN) - a.name.startsWith(OWN) || a.name.localeCompare(b.name));
    return { display: list(all.filter((path) => DISPLAY_FOLDER.test(path))), script: list(all.filter((path) => SCRIPTS.test(path))) };
  } finally {
    db.close();
  }
}

// Makes the folder of the proposal. fill gets the empty nodes.db and gives back the paths of the new nodes and of the folders they need.
// For a change it gives back the nodes of the part as "own", and what gets new content as "contents".
function make({ title, note }, user, fill) {
  title = line(title, 120);
  if (!title) throw new Error("Give the proposal a title.");
  const id = randomUUID();
  mkdirSync(join(FOLDER, id), { recursive: true });
  const master = openMaster();
  let small;
  try {
    small = emptyLike(master, nodesFile(id));
    small.exec("BEGIN");
    const { nodes = [], newFolders = [], left = [], own = [], contents: edits = [] } = fill(master, small);
    // The folders around the new nodes, so their place can be shown. They are not part of the proposal.
    const has = new Set([...nodes, ...newFolders, ...own]);
    const around = new Set();
    for (const path of [...nodes, ...own]) for (let up = parentPath(path, (name) => masterNodes().has(name)); up; up = parentPath(up, (name) => masterNodes().has(name))) if (!has.has(up)) around.add(up);
    copyNodes(master, small, [...around].sort(), { known: () => true });
    small.exec("COMMIT");
    if (edits.length) copyFileSync(nodesFile(id), join(FOLDER, id, "before.db"));
    for (const { node, data } of edits) setContent(small, node, data);
    small.close();
    small = null;
    const parts = buildComponents(readNodes(nodesFile(id)));
    if (!parts.length) throw new Error("There is nothing in it that Harmony can show.");
    write({ id, title, note: text(note), by: { id: user.id, name: user.name }, date: new Date().toISOString(), state: "open", count: parts.length, nodes, folders: newFolders, left, edits: edits.map(({ node, sha }) => ({ node, sha })) });
    return id;
  } catch (error) {
    small?.close();
    rmSync(join(FOLDER, id), { recursive: true, force: true });
    throw error;
  } finally {
    master.close();
  }
}

function scriptFile(code, folder) {
  const head = QUICK.test(folder)
    ? ['    <icon type="image/png"></icon>', "    <visible>1</visible>", "    <title></title>", "    <description></description>"]
    : ["    <priority>0</priority>", "    <owner>root</owner>", "    <runcontext>caller</runcontext>"];
  return ['<?xml version="1.0" encoding="UTF-8"?>', "<script>", "  <metadata>", ...head, "  </metadata>", `  <code><![CDATA[${code.replaceAll("]]>", "]]]]><![CDATA[>")}]]></code>`, "</script>", ""].join("\n");
}

// items: [{ kind: "display" or "script", name, folder, text }]. The text of a script is its XML or only its code.
export function proposeFiles(entry, items, user) {
  if (!Array.isArray(items) || !items.length) throw new Error("Add at least one display or script.");
  const places = folders();
  const ready = items.map(({ kind, name, folder, text: source }) => {
    name = line(name, 80);
    source = String(source ?? "").replace(/^\uFEFF/, "");
    if (!/^[\p{L}\p{N}_-]+$/u.test(name)) throw new Error(name ? `"${name}" can't be a name. Use letters, numbers and _ without spaces.` : "Every part needs a name.");
    if (!["display", "script"].includes(kind) || !places[kind].some(({ path }) => path === folder)) throw new Error(`Choose a folder for ${name}.`);
    if (!source.trim()) throw new Error(`${name} is empty.`);
    if (kind === "display" && !DISPLAY.test(source)) throw new Error(`${name} is not an SVG display.`);
    if (kind === "script" && !SCRIPT.test(source)) {
      if (/^\s*</.test(source)) throw new Error(`${name} is not a script of atvise.`);
      source = scriptFile(source, folder);
    }
    const typedef = TYPES + (kind === "display" ? "Display" : QUICK.test(folder) ? "QuickDynamic" : "ScriptCode");
    return { path: `${folder}.${name}`, parent: folder, typedef, data: Buffer.from(source) };
  });
  const paths = ready.map((item) => item.path);
  free(paths);
  return make(entry, user, (master, small) => {
    for (const item of ready) addContent(master, small, item);
    return { nodes: paths };
  });
}

function free(paths) {
  const seen = new Set();
  for (const path of paths) {
    if (masterNodes().has(path)) throw new Error(`${path.split(".").pop()} is already in the master project, in ${nameOfFolder(path.slice(0, path.lastIndexOf(".")))}. Give the new one another name.`);
    if (seen.has(path)) throw new Error(`${path.split(".").pop()} is in the proposal twice.`);
    seen.add(path);
  }
}

/* Changing a part that is in the master */

const CHANGEABLE = /\.(svg|xml|js|css|html)$/;

// The files of a part that can be changed, with their text.
export function changeable(id) {
  const part = masterParts().find((entry) => entry.id === id);
  if (!part) return null;
  const files = part.files.filter((file) => file.node && CHANGEABLE.test(file.name)).map(({ name, sha, data }) => ({ name, sha, text: data.toString("utf8") }));
  return { id, label: part.label, path: part.path, group: part.group, files };
}

// files: [{ name, sha, text }] of what was changed. sha is the content that the change was made from.
export function proposeChange(entry, { part: id, files }, user) {
  const part = masterParts().find((item) => item.id === id);
  if (!part) throw new Error("This part is not in the master project any more.");
  const edits = [];
  for (const { name, sha, text: source } of files ?? []) {
    const file = part.files.find((item) => item.name === name && item.node && CHANGEABLE.test(name));
    if (!file) throw new Error(`${name} can't be changed here.`);
    if (file.sha !== sha) throw new Error("Somebody changed this part in the master project while you were editing. Copy your text, open the part again and make the change once more.");
    const old = file.data.toString("utf8");
    const changed = String(source ?? "").replace(/\r\n/g, "\n").replace(/\n/g, old.includes("\r\n") ? "\r\n" : "\n"); // a browser drops the line ends of Windows
    if (changed === old) continue;
    if (name.endsWith(".svg") && DISPLAY.test(old) && !DISPLAY.test(changed)) throw new Error("The text is not an SVG display any more.");
    if (name.endsWith(".xml") && SCRIPT.test(old) && !SCRIPT.test(changed)) throw new Error("The text is not a script of atvise any more. It needs the whole XML, not only the code.");
    if (!changed.trim()) throw new Error("The text is empty.");
    edits.push({ node: file.node, sha, data: Buffer.from(changed) });
  }
  if (!edits.length) throw new Error("Nothing is changed yet.");
  return make(entry, user, (master, small) => {
    const own = pathsBelow(master, part.path);
    copyNodes(master, small, own, { known: () => true });
    return { own, contents: edits };
  });
}

/* From the nodes.db of another project */

const uploadFile = (id) => {
  const file = join(UPLOADS, `${id}.db`);
  if (!ID.test(id ?? "") || !existsSync(file)) throw new Error("The file of the project is no longer here. Choose it again.");
  return file;
};

export async function receiveProject(body) {
  mkdirSync(UPLOADS, { recursive: true });
  for (const name of readdirSync(UPLOADS)) if (Date.now() - statSync(join(UPLOADS, name)).mtimeMs > DAY) rmSync(join(UPLOADS, name), { force: true });
  const id = randomUUID();
  const file = join(UPLOADS, `${id}.db`);
  try {
    await pipeline(Readable.fromWeb(body), createWriteStream(file));
    return { upload: id, parts: newParts(file) };
  } catch (error) {
    rmSync(file, { force: true });
    throw error;
  }
}

// What the project has and the master does not. A copy of a display of the master under another name does not count.
function newParts(file) {
  const master = masterNodes();
  const known = new Set(masterParts().flatMap((part) => part.files.map((item) => item.sha)));
  return buildComponents(readNodes(file))
    .filter((part) => !master.has(part.path) && !(part.group !== "object-types" && part.files.every((item) => known.has(item.sha))))
    .map(({ id, group, path, name, label, folder, trail, files }) => ({ id, group, path, name, label, folder, trail, files: files.map((item) => item.name) }));
}

const escaped = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bytes = (value) => Buffer.from(value).toString("latin1");

// Displays name each other with the whole address, written plainly or with %20 for a space.
function relink(moved) {
  const pairs = new Map();
  for (const [from, to] of moved) {
    pairs.set(bytes(from), bytes(to));
    pairs.set(encodeURI(from), encodeURI(to));
  }
  const all = [...pairs.keys()].sort((a, b) => b.length - a.length).map(escaped).join("|");
  const search = new RegExp(`(?:${all})(?![\\w%\\- \\x80-\\xff])`, "g");
  return (source) => source.replace(search, (address) => pairs.get(address));
}

// paths: the parts to take. folder: where its displays go, or nothing to leave them in the folder they have in the project.
export function proposeFromProject(entry, { upload, paths, folder }, user) {
  const file = uploadFile(upload);
  const offered = newParts(file);
  const chosen = offered.filter((part) => paths?.includes(part.path));
  if (!chosen.length) throw new Error("Tick at least one part.");
  if (folder && !folders().display.some(({ path }) => path === folder)) throw new Error("Choose a folder for the displays.");
  const project = new DatabaseSync(file, { readOnly: true });
  let id;
  try {
    const nodes = new Set();
    const moved = new Map();
    for (const part of chosen) {
      for (const path of pathsBelow(project, part.path)) {
        nodes.add(path);
        if (folder && part.path.startsWith(`${DISPLAYS}.`)) moved.set(path, `${folder}.${part.label}${path.slice(part.path.length)}`);
      }
    }
    // Folders that the master does not have come along.
    const newFolders = new Set();
    const inProject = project.prepare("SELECT 1 FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE i.ns = 1 AND i.identifier = ?");
    for (const path of [...nodes]) {
      if (moved.has(path) || !path.startsWith(LIBRARY)) continue;
      for (let up = parentPath(path, (name) => !!inProject.get(name)); up?.startsWith(LIBRARY); up = parentPath(up, (name) => !!inProject.get(name))) if (!masterNodes().has(up) && !nodes.has(up)) newFolders.add(up);
    }
    const list = [...nodes].sort();
    const result = list.map((path) => moved.get(path) ?? path);
    free(result);
    id = make(entry, user, (master, small) => {
      const has = master.prepare("SELECT 1 FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE i.ns = 1 AND i.identifier = ?");
      const left = copyNodes(project, small, [...newFolders, ...list].sort(), { moved, known: (path) => !!has.get(path), edit: moved.size ? relink(moved) : null });
      return { nodes: result, newFolders: [...newFolders], left };
    });
  } finally {
    project.close();
  }
  rmSync(file, { force: true });
  return id;
}

/* Deciding */

function open(id) {
  const found = read(id);
  if (!found) throw new Error("This proposal is no longer here.");
  if (found.state !== "open") throw new Error("This proposal is already decided.");
  return found;
}

function decide(found, state, user, answer) {
  write({ ...found, state, answer: text(answer), decided: { name: user.name, date: new Date().toISOString() } });
}

function onlyAdmin(user) {
  if (user?.role !== "admin") throw new Error("Only an administrator can decide this.");
}

export function approve(id, user, answer) {
  onlyAdmin(user);
  const found = open(id);
  free(found.nodes);
  if (outdated(found).length) throw new Error("The master project has a newer version of this part than the one that was changed. Decline this and ask for the change again.");
  const small = new DatabaseSync(nodesFile(id), { readOnly: true });
  try {
    changeMaster(masterPath(), (db) => {
      const has = db.prepare("SELECT 1 FROM nodes n JOIN nodeids i ON i.id = n.nodeid WHERE i.ns = 1 AND i.identifier = ?");
      const missing = found.folders.filter((path) => !has.get(path)); // another proposal may have brought the folder already
      copyNodes(small, db, [...missing, ...found.nodes].sort(), { known: (path) => !!has.get(path) });
      for (const { node } of found.edits ?? []) setContent(db, node, content(id).nodes.get(node).value);
    });
  } finally {
    small.close();
  }
  decide(found, "approved", user, answer);
}

export function decline(id, user, answer) {
  onlyAdmin(user);
  decide(open(id), "declined", user, answer);
}

export function withdraw(id, user) {
  const found = open(id);
  if (found.by.id !== user.id) throw new Error("Only the one who made the proposal can withdraw it.");
  decide(found, "withdrawn", user, "");
}
