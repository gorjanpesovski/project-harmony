import { existsSync, statSync } from "node:fs";
import { readNodes } from "./nodesdb.js";
import { buildComponents, encodeName, hashFiles } from "./components.js";
import { compareFiles } from "./compare.js";
import { inspect } from "./inspect.js";
import { drawPicture } from "./picture.js";
import { decodeName } from "../format.js";
import { friendly, groupName } from "../scope.js";
import { nextVersion } from "../version.js";
import * as store from "./store.js";

const TYPE = "ObjectTypes.PROJECT.";
const LIBRARY = "SYSTEM.LIBRARY.PROJECT.";

let cached = null;

function current() {
  const path = store.masterPath();
  if (!existsSync(path)) throw new Error(`The master project was not found at ${path}`);
  const { mtimeMs, size } = statSync(path);
  const key = `${path}|${mtimeMs}|${size}`;
  if (cached?.key !== key) {
    const nodes = readNodes(path);
    cached = { key, nodes, parts: buildComponents(nodes) };
  }
  return cached;
}

// For proposals: what is in the master now, and the content of each part.
export const masterNodes = () => current().nodes;
export const masterParts = () => current().parts;

function groupFiles(files) {
  const parts = new Map();
  for (const [path, sha] of files) {
    const [group, name, ...rest] = path.split("/");
    if (!rest.length) continue;
    const id = `${group}/${name}`;
    if (!parts.has(id)) parts.set(id, []);
    parts.get(id).push({ name: rest.join("/"), sha });
  }
  return parts;
}

const trees = new Map(); // a saved version never changes, so its file list is kept
async function savedParts(ref) {
  if (!ref) return new Map();
  if (!trees.has(ref)) trees.set(ref, groupFiles(await store.tree(ref)));
  return trees.get(ref);
}

// The part list for the sidebar, with the version each part was last changed in.
export async function overview() {
  const { parts } = current();
  const versions = await store.versions();
  const saved = await savedParts(versions[0]?.ref);
  const lastChange = new Map();
  for (const version of versions) for (const id of version.changed) if (!lastChange.has(id)) lastChange.set(id, version.name);

  const list = parts.map(({ files, ...part }) => {
    const before = saved.get(part.id);
    return {
      ...part,
      files: files.map((file) => file.name),
      state: !before ? "added" : hashFiles(before) === part.hash ? "same" : "changed",
      version: before ? (lastChange.get(part.id) ?? null) : null
    };
  });
  const known = new Set(parts.map((part) => part.id));
  for (const [id, files] of saved) {
    if (known.has(id)) continue;
    const [group, encoded] = id.split("/");
    const name = decodeName(encoded);
    // Folder names such as "4. Gumbi" have a dot of their own, followed by a space.
    const trail = group === "object-types" ? [name] : friendly(name).split(/\.(?! )/);
    const label = trail.pop();
    list.push({ id, group, name, label, folder: trail.join("."), trail, path: (group === "object-types" ? TYPE : LIBRARY) + name, modified: null, hash: null, files: files.map((file) => file.name), state: "removed", version: lastChange.get(id) ?? null });
  }
  return {
    path: store.masterPath(),
    parts: list,
    changes: list.filter((part) => part.state !== "same").length,
    versions: versions.map(({ changed, ...version }) => ({ ...version, count: changed.length })),
    version: versions[0]?.name ?? null
  };
}

// ref is "now" for the content of nodes.db, or a saved version
async function filesOf(id, ref) {
  if (ref === "now") return current().parts.find((part) => part.id === id)?.files.map((file) => ({ name: file.name, sha: file.sha, read: async () => file.data })) ?? null;
  if (!store.isRef(ref)) return null;
  return (await savedParts(ref)).get(id)?.map((file) => ({ ...file, read: () => store.readBlob(file.sha) })) ?? null;
}

export async function part(id, fileName, ref) {
  const all = await store.versions();
  const history = all.filter((version) => version.changed.includes(id)).map(({ changed, ...version }) => version);
  let shown = store.isRef(ref) ? ref : "now";
  let files = await filesOf(id, shown);
  if (!files && shown === "now") {
    // Taken out of the project: show the last version that still had it.
    for (const version of all) {
      files = await filesOf(id, version.ref);
      shown = version.ref;
      if (files) break;
    }
  }
  if (!files) return null;

  const nodesFile = files.find((file) => file.name === "nodes.json");
  const nodes = nodesFile ? Object.entries(JSON.parse((await nodesFile.read()).toString("utf8"))).map(([path, node]) => ({ path, ...node })) : null;
  const wanted = files.find((file) => file.name === fileName) ?? (nodes ? null : files[0]);
  let file = null;
  if (wanted) {
    const data = await wanted.read();
    file = { name: wanted.name, size: data.length, ...inspect(wanted.name, data) };
  }
  return { id, ref: shown, history, nodes, files: files.map((entry) => entry.name).filter((name) => name !== "nodes.json"), file };
}

export async function compare(id, from, to) {
  const [before, after] = [from ? await filesOf(id, from) : null, await filesOf(id, to || "now")];
  return before || after ? compareFiles(before, after) : [];
}

// What a part looked like before its last change, for the Changes page.
export async function pending(id) {
  const ref = await store.head();
  return { from: ref, to: "now", files: await compare(id, ref, "now") };
}

export async function readFile(id, name, ref) {
  const file = (await filesOf(id, ref))?.find((entry) => entry.name === name);
  return file ? file.read() : null;
}

// Node address of a stored file, to find the displays embedded in another display.
function addressOf(id, name) {
  const [group, encoded] = id.split("/");
  const own = decodeName(encoded);
  const inside = decodeName(name.replace(/\.[^.]+$/, ""));
  if (group === "object-types") return `${TYPE}${own}.${inside}`;
  return LIBRARY + own;
}

export async function picture(id, name, ref) {
  const data = await readFile(id, name, ref);
  if (!data) return null;
  const { nodes } = current();
  const texts = new Map();
  if (ref !== "now") {
    // Embedded displays come from the same version. Load the ones that are needed, level by level.
    const byAddress = new Map();
    for (const [partId, files] of await savedParts(ref)) {
      for (const file of files) if (file.name.endsWith(".svg")) byAddress.set(addressOf(partId, file.name), file.sha);
    }
    let open = [data.toString("utf8")];
    while (open.length) {
      const needed = new Set();
      for (const text of open) {
        for (const [, href] of text.matchAll(/xlink:href="([^"#][^"]*)"/g)) {
          let target = href;
          try {
            target = decodeURIComponent(href);
          } catch {}
          if (byAddress.has(target) && !texts.has(target)) needed.add(target);
        }
      }
      open = await Promise.all([...needed].map(async (target) => {
        const text = (await store.readBlob(byAddress.get(target))).toString("utf8");
        texts.set(target, text);
        return text;
      }));
    }
  }
  return drawPicture(data.toString("utf8"), (address) => {
    if (texts.has(address)) return texts.get(address);
    const value = nodes.get(address)?.value;
    return Buffer.isBuffer(value) ? value.toString("utf8") : null;
  });
}

// The files of a download, with the folders of the tree as their path. Without names, a part comes with all its files.
export async function collect(selected) {
  const { parts } = current();
  const wanted = new Map(selected.map(({ id, files }) => [id, files]));
  const files = [];
  for (const part of parts) {
    if (!wanted.has(part.id)) continue;
    const names = wanted.get(part.id);
    const folder = part.group === "object-types" ? [groupName(part.group), part.label] : ["Library", ...part.trail];
    for (const file of part.files) {
      if (!names || names.includes(file.name)) files.push({ path: [...folder.map(encodeName), file.name].join("/"), data: file.data });
    }
  }
  const { version, changes } = await overview();
  const only = wanted.size === 1 ? parts.find((part) => wanted.has(part.id))?.label : null;
  return { files, name: `${only ? encodeName(only) : "Harmony"} ${version ?? ""}${changes ? " with unsaved changes" : ""}`.replace("  ", " ") };
}

export async function saveVersion(selected, message, size, user) {
  const { parts } = current();
  const state = await overview();
  const known = new Map(state.parts.map((entry) => [entry.id, entry]));
  const changes = [];
  for (const { id, hash } of selected) {
    const entry = known.get(id);
    if (!entry || entry.hash !== (hash || null)) throw new Error("The master project changed while you were looking at it. The list is now up to date, check it and save again.");
    if (entry.state !== "same") changes.push({ id, files: parts.find((item) => item.id === id)?.files ?? [] });
  }
  if (!changes.length) throw new Error("Select at least one change to save.");
  const name = nextVersion(state.version, size);
  await store.save(name, await store.head(), changes, message, user);
  return name;
}
