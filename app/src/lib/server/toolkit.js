import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { HOME } from "./store.js";
import { START } from "./toolkit-start.js";
import { unzip } from "./zip.js";

// The toolkit is plain files next to the master project: toolkit.json, and a folder for every Claude skill.
const FOLDER = join(HOME, "toolkit");
const FILE = join(FOLDER, "toolkit.json");
const SKILLS = join(FOLDER, "skills");
const REMOVED = join(FOLDER, "removed");
const INSTALLED = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "skills");

const JUNK = /(^|\/)(\.git|node_modules|__pycache__|__MACOSX|\.DS_Store|Thumbs\.db|[^/]+\.bak[^/]*)(\/|$)/;
const MAX_SIZE = 20 * 1024 * 1024;

/* Palettes, links and notes */

export function entries() {
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : structuredClone(START);
}

function write(all) {
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(`${FILE}.new`, `${JSON.stringify(all, null, 2)}\n`);
  renameSync(`${FILE}.new`, FILE);
}

const line = (value) => String(value ?? "").trim().replace(/\s+/g, " ");
const text = (value) => String(value ?? "").replace(/\r\n/g, "\n").trim();

function needed(value, what) {
  if (!line(value)) throw new Error(`${what} is missing.`);
  return line(value);
}

function address(value) {
  const url = line(value);
  if (!/^https?:\/\/[^\s]+$/i.test(url)) throw new Error(`"${url}" is not a web address. It starts with http:// or https://.`);
  return url;
}

const CLEAN = {
  palettes: (entry) => ({
    name: needed(entry.name, "The name"),
    description: line(entry.description),
    reference: line(entry.reference?.url) ? { name: line(entry.reference.name) || line(entry.reference.url), url: address(entry.reference.url) } : null,
    colors: (entry.colors ?? []).map((color) => {
      const hex = line(color.hex).toUpperCase();
      if (!/^#[0-9A-F]{6}$/.test(hex)) throw new Error(`"${hex}" is not a colour. Write it as #1E293B.`);
      return { name: needed(color.name, `The name of ${hex}`), hex, usage: line(color.usage) };
    })
  }),
  links: (entry) => ({ name: needed(entry.name, "The name"), url: address(entry.url), description: line(entry.description), category: line(entry.category) || "Other" }),
  notes: (entry) => ({ name: needed(entry.name, "The title"), section: needed(entry.section, "The section"), text: text(entry.text) })
};

export function saveEntry(kind, entry) {
  if (!Object.hasOwn(CLEAN, kind)) throw new Error("Unknown kind of entry.");
  const all = entries();
  const at = all[kind].findIndex((item) => item.id === entry.id);
  const saved = { id: at < 0 ? randomUUID() : entry.id, ...CLEAN[kind](entry) };
  if (at < 0) all[kind].push(saved);
  else all[kind][at] = saved;
  write(all);
}

export function removeEntry(kind, id) {
  if (!Object.hasOwn(CLEAN, kind)) throw new Error("Unknown kind of entry.");
  const all = entries();
  all[kind] = all[kind].filter((item) => item.id !== id);
  write(all);
}

/* Claude skills */

// Name and description from the lines between --- at the top of a SKILL.md
export function skillHead(source) {
  const block = source.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const head = {};
  let key = null;
  for (const row of block.split(/\r?\n/)) {
    const start = row.match(/^([\w-]+):\s*(.*)$/);
    if (start) head[(key = start[1])] = /^[>|][+-]?$/.test(start[2]) ? "" : start[2];
    else if (key && /^\s+\S/.test(row)) head[key] = `${head[key]} ${row.trim()}`.trim();
  }
  const plain = (value = "") => {
    if (/^".*"$/.test(value)) {
      try {
        return JSON.parse(value);
      } catch {}
    }
    return value.replace(/^(['"])(.*)\1$/, "$2");
  };
  return { name: plain(head.name), description: plain(head.description) };
}

function filesIn(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => join(item.parentPath, item.name).slice(folder.length + 1).replaceAll("\\", "/"))
    .filter((name) => !JUNK.test(name))
    .sort((a, b) => (b === "SKILL.md") - (a === "SKILL.md") || a.localeCompare(b));
}

function readSkill(folder, id) {
  const at = join(folder, id);
  const head = skillHead(readFileSync(join(at, "SKILL.md"), "utf8"));
  return { id, name: head.name || id, description: head.description, files: filesIn(at).map((name) => ({ name, size: statSync(join(at, name)).size })) };
}

function skillsIn(folder) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((id) => existsSync(join(folder, id, "SKILL.md"))).map((id) => readSkill(folder, id));
}

export const skills = () => skillsIn(SKILLS);

export function skill(id) {
  return skillsIn(SKILLS).find((item) => item.id === id) ?? null;
}

export function skillFile(id, name) {
  const found = skill(id)?.files.find((file) => file.name === name);
  return found ? readFileSync(join(SKILLS, id, name)) : null;
}

export function skillFiles(id) {
  return skill(id)?.files.map(({ name }) => ({ path: `${id}/${name}`, data: readFileSync(join(SKILLS, id, name)) })) ?? null;
}

// The skills Claude Code has on this computer, and whether the toolkit has the same content.
export function installedSkills() {
  return skillsIn(INSTALLED).map((item) => {
    const own = skill(item.id);
    const same = own && own.files.length === item.files.length && item.files.every(({ name }) => skillFile(item.id, name)?.equals(readFileSync(join(INSTALLED, item.id, name))));
    return { id: item.id, name: item.name, description: item.description, state: !own ? "new" : same ? "same" : "changed" };
  });
}

export function addInstalled(id) {
  const item = skillsIn(INSTALLED).find((entry) => entry.id === id);
  if (!item) throw new Error("This skill is no longer on this computer.");
  store(id, item.files.map(({ name }) => ({ path: name, data: readFileSync(join(INSTALLED, id, name)) })));
  return id;
}

function folderName(name) {
  const id = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);
  if (!id) throw new Error("The skill has no name.");
  return id;
}

// Removed and replaced skills are kept in the removed folder.
function putAway(id) {
  mkdirSync(REMOVED, { recursive: true });
  renameSync(join(SKILLS, id), join(REMOVED, `${id} ${new Date().toISOString().replace(/[:.]/g, "-")}`));
}

function store(id, files) {
  if (skill(id)) putAway(id);
  for (const { path, data } of files) {
    const file = join(SKILLS, id, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, data);
  }
}

// files: [{ path, data }] from a folder, a zip or a single SKILL.md. Returns the names of the skills in them.
export function addSkills(files) {
  if (files.length === 1 && /\.(zip|skill)$/i.test(files[0].path)) files = unzip(files[0].data, MAX_SIZE);
  if (files.length === 1 && /\.md$/i.test(files[0].path)) files = [{ path: "SKILL.md", data: files[0].data }];
  files = files.map(({ path, data }) => ({ path: path.replaceAll("\\", "/"), data })).filter(({ path }) => !JUNK.test(path) && !path.endsWith("/"));
  if (files.reduce((sum, { data }) => sum + data.length, 0) > MAX_SIZE) throw new Error("The skill is larger than 20 MB.");
  for (const { path } of files) {
    if (path.split("/").some((part) => !part || /^\.\.?$|[:*?"<>|\x00-\x1f]|[. ]$/.test(part))) throw new Error(`"${path}" is not a safe file name.`);
  }

  const roots = files.filter(({ path }) => /(^|\/)SKILL\.md$/.test(path)).map(({ path }) => path.slice(0, -"SKILL.md".length));
  const outer = roots.filter((root) => !roots.some((other) => other !== root && root.startsWith(other)));
  if (!outer.length) throw new Error("There is no SKILL.md in it.");
  return outer.map((root) => {
    const own = files.filter(({ path }) => path.startsWith(root)).map(({ path, data }) => ({ path: path.slice(root.length), data }));
    const head = skillHead(own.find(({ path }) => path === "SKILL.md").data.toString("utf8"));
    const id = folderName(head.name || root.split("/").at(-2) || "");
    store(id, own);
    return id;
  });
}

export function writeSkill({ name, description, body }) {
  const id = folderName(needed(name, "The name"));
  if (skill(id)) throw new Error(`A skill named ${id} already exists.`);
  store(id, [{ path: "SKILL.md", data: Buffer.from(`---\nname: ${id}\ndescription: ${JSON.stringify(needed(description, "The description"))}\n---\n\n${text(body)}\n`) }]);
  return id;
}

export function editSkill(id, source) {
  if (!skill(id)) throw new Error("This skill is no longer in the toolkit.");
  writeFileSync(join(SKILLS, id, "SKILL.md"), `${text(source)}\n`);
}

export function removeSkill(id) {
  if (skill(id)) putAway(id);
}
