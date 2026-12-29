import { createHash } from "node:crypto";
import { friendly } from "../scope.js";

const TYPE = "ObjectTypes.PROJECT.";
const LIBRARY = "SYSTEM.LIBRARY.PROJECT.";
const CAREL = "SYSTEM.LIBRARY.CAREL.";
const CAREL_COPY = "SYSTEM.LIBRARY.PROJECT.CAREL.";

const EXTENSIONS = { Display: "svg", Css: "css", Javascript: "js", Html: "html", HtmlHelp: "html", Png: "png", Gif: "gif" };
const CLASSES = { 1: "Object", 2: "Variable", 4: "Method", 8: "ObjectType", 16: "VariableType" };
const RULES = { 78: "New", 79: "Shared", 336: "SharedExclusive" };
const BASE_TYPES = { 0: null, 61: "Folder", 62: null, 63: null, 68: "Property" };

// Git's own blob id, so the files in nodes.db can be compared with a saved version without writing them.
export function blobId(data) {
  return createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");
}

// Node names may hold characters that are not allowed in file names.
export function encodeName(name) {
  return name
    .replace(/[%/\\:*?"<>|\x00-\x1f\x7f]/g, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, "0").toUpperCase()}`)
    .replace(/[. ]$/, (char) => (char === "." ? "%2E" : "%20"))
    .replace(/^\.(?=git$|\.?$)/i, "%2E");
}


function isPayload(node) {
  // Alarm nodes carry an empty XML value as a placeholder. Only code types may be empty.
  return Buffer.isBuffer(node.value) && (node.value.length > 0 || !!node.typedef?.startsWith("VariableTypes."));
}

function extension(node) {
  const kind = node.typedef?.split(".").pop() ?? "";
  if (EXTENSIONS[kind]) return EXTENSIONS[kind];
  if (kind === "Jpeg") return node.value[0] === 0xff && node.value[1] === 0xd8 ? "jpg" : "bin";
  return node.type === "XmlElement" ? "xml" : "bin";
}

// Names contain dots ("1. Nastavitve"), so the parent is the longest path that is a real node.
// Resources are separated by slashes instead of dots.
function parentOf(nodes, path) {
  for (let at = path.length - 1; at > 0; at--) {
    if ((path[at] === "." || path[at] === "/") && nodes.has(path.slice(0, at))) return path.slice(0, at);
  }
  return null;
}

function json(value) {
  return Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
}

function newest(nodes) {
  return nodes.reduce((latest, node) => Math.max(latest, node.modified ?? 0), 0) || null;
}

function describeNode(node) {
  const typedef = node.typedef in BASE_TYPES ? BASE_TYPES[node.typedef] : node.typedef;
  const entry = { class: CLASSES[node.cls] ?? String(node.cls) };
  if (typedef) entry.type = typedef;
  if (node.rule) entry.rule = RULES[node.rule] ?? node.rule;
  if (node.type) entry.dataType = node.type;
  if (node.type && !isPayload(node)) entry.value = node.value;
  return entry;
}

function component(group, path, name, folder, nodes, files) {
  const dir = `${group}/${encodeName(name)}`;
  const list = files.map((file) => ({ path: `${dir}/${file.name}`, name: file.name, node: file.node ?? null, sha: blobId(file.data), size: file.data.length, data: file.data }));
  list.sort((a, b) => (a.path < b.path ? -1 : 1));
  return { id: dir, group, path, name, folder, modified: newest(nodes), files: list, hash: hashFiles(list) };
}

export function hashFiles(files) {
  const hash = createHash("sha1");
  for (const file of [...files].sort((a, b) => (a.name < b.name ? -1 : 1))) hash.update(`${file.name}\0${file.sha}\n`);
  return hash.digest("hex");
}

// Turns the nodes of the master project into parts: one per object type, display or script.
export function buildComponents(nodes) {
  const components = [];
  const all = [...nodes.values()];

  const types = new Map();
  for (const node of all) {
    if (!node.path.startsWith(TYPE)) continue;
    let root = node.path;
    for (let parent = parentOf(nodes, root); parent; parent = parentOf(nodes, root)) root = parent;
    if (!types.has(root)) types.set(root, []);
    types.get(root).push(node);
  }
  for (const [root, members] of types) {
    const inside = (node) => (node.path === root ? "" : node.path.slice(root.length + 1));
    const files = members.filter(isPayload).map((node) => ({ name: `${encodeName(inside(node) || "type")}.${extension(node)}`, node: node.path, data: node.value }));
    files.push({ name: "nodes.json", data: json(Object.fromEntries(members.map((node) => [inside(node) || "(type)", describeNode(node)]))) });
    components.push(component("object-types", root, root.slice(TYPE.length), "", members, files));
  }

  // A display or script is one component. Payloads below it, such as its help page, belong to it.
  function single(prefix, groupOf, accept = () => true) {
    const owned = new Map();
    for (const node of all) {
      if (!node.path.startsWith(prefix) || !isPayload(node) || !accept(node)) continue;
      let owner = node;
      for (let parent = parentOf(nodes, node.path); parent; parent = parentOf(nodes, parent)) {
        if (isPayload(nodes.get(parent)) && accept(nodes.get(parent))) owner = nodes.get(parent);
      }
      if (!owned.has(owner.path)) owned.set(owner.path, []);
      owned.get(owner.path).push(node);
    }
    for (const [path, members] of owned) {
      const parent = parentOf(nodes, path);
      const folder = parent?.startsWith(prefix) ? parent.slice(prefix.length) : "";
      const leaf = parent ? path.slice(parent.length + 1) : path.slice(prefix.length);
      const files = members.map((node) => ({ name: `${encodeName(node.path === path ? leaf : node.path.slice(parent ? parent.length + 1 : prefix.length))}.${extension(node)}`, node: node.path, data: node.value }));
      const built = component(groupOf(path), path, path.slice(prefix.length), folder, members, files);
      const trail = [];
      for (let at = parent, up; at?.startsWith(prefix); at = up) {
        up = parentOf(nodes, at);
        trail.unshift(at.slice((up ?? prefix.slice(0, -1)).length + 1));
      }
      if (trail.length) trail[0] = friendly(trail[0]);
      components.push({ ...built, folder: friendly(folder), label: leaf, trail });
    }
  }

  // Anything else in the library, such as fonts and translations, is not shown and has no versions.
  const libraryGroup = (path) => {
    const area = path.slice(LIBRARY.length).split(/[./]/)[0];
    if (area === "OBJECTDISPLAYS" || area === "CAREL") return "library";
    return /SCRIPTS$|^WEBMIMETHODS$|^QUICKDYNAMICS$/.test(area) ? "scripts" : null;
  };
  single(LIBRARY, libraryGroup, (node) => {
    if (!libraryGroup(node.path)) return false;
    if (!node.path.startsWith(CAREL_COPY)) return true;
    const original = nodes.get(CAREL + node.path.slice(CAREL_COPY.length));
    return !original || !isPayload(original) || !original.value.equals(node.value);
  });

  const ids = new Set();
  for (const entry of components) {
    // Two different roots can give the same name. The full path keeps them apart.
    if (ids.has(entry.id)) {
      Object.assign(entry, component(entry.group, entry.path, entry.path, entry.folder, [], entry.files), { modified: entry.modified });
    }
    ids.add(entry.id);
    entry.label ??= entry.name;
    entry.trail ??= [];
  }
  components.sort((a, b) => a.id.localeCompare(b.id, "sl", { numeric: true }));
  return components;
}
