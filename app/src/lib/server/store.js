import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { blobId } from "./components.js";

// Kept out of OneDrive and AppData on purpose: Git repositories do not survive file syncing well.
export const HOME = process.env.HARMONY_HOME || join(homedir(), "Harmony");
const BRANCH = "refs/heads/main";

const REPO = join(HOME, "master.git");

// The master project itself. Another place can be set in master.json: { "path": "D:/.../nodes.db" }
export function masterPath() {
  const file = join(HOME, "master.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).path : join(HOME, "master", "nodes.db");
}

function run(args, input = null) {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, { windowsHide: true });
    const out = [];
    const errors = [];
    child.stdout.on("data", (chunk) => out.push(chunk));
    child.stderr.on("data", (chunk) => errors.push(chunk));
    child.on("error", (error) => reject(error.code === "ENOENT" ? new Error("Git is not installed or not on the PATH.") : error));
    child.on("close", (code) => {
      if (code === 0) resolve(Buffer.concat(out));
      else reject(new Error(Buffer.concat(errors).toString("utf8").trim() || `git ended with code ${code}`));
    });
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

function git(args, input) {
  return run([`--git-dir=${REPO}`, "-c", "core.quotepath=false", ...args], input);
}

async function ensure() {
  if (existsSync(join(REPO, "HEAD"))) return;
  mkdirSync(HOME, { recursive: true });
  await run(["init", "--bare", "--quiet", "--initial-branch=main", REPO]);
}

export async function head() {
  if (!existsSync(join(REPO, "HEAD"))) return null;
  try {
    return (await git(["rev-parse", "--verify", "--quiet", BRANCH])).toString().trim();
  } catch {
    return null;
  }
}

export function isRef(ref) {
  return /^[0-9a-f]{40}$/.test(ref ?? "");
}

// path -> blob id of every file in a version
export async function tree(ref) {
  const files = new Map();
  if (!ref) return files;
  for (const line of (await git(["ls-tree", "-r", "-z", ref])).toString("utf8").split("\0")) {
    const match = line.match(/^\d+ blob ([0-9a-f]+)\t(.*)$/s);
    if (match) files.set(match[2], match[1]);
  }
  return files;
}

export function readBlob(sha) {
  return git(["cat-file", "blob", sha]);
}

// All saved versions, newest first. The name of a version, such as 1.2.0, is a Git tag.
export async function versions() {
  if (!(await head())) return [];
  const names = new Map();
  for (const line of (await git(["for-each-ref", "--format=%(objectname) %(refname:strip=2)", "refs/tags"])).toString().trim().split("\n")) {
    const [ref, name] = line.split(" ");
    if (name) names.set(ref, name);
  }
  const text = (await git(["log", "--format=%x01%H%x02%an%x02%aI%x02%B%x03", "--name-only", "--no-renames", "--root", BRANCH])).toString("utf8");
  return text.split("\x01").slice(1).map((entry) => {
    const [meta, files] = entry.split("\x03");
    const [ref, author, date, message] = meta.split("\x02");
    const [title, ...rest] = message.trim().split("\n");
    const changed = new Set(files.split("\n").filter(Boolean).map((path) => path.split("/").slice(0, 2).join("/")));
    return { ref, name: names.get(ref) ?? ref.slice(0, 8), author, date, title, body: rest.join("\n").trim(), changed: [...changed] };
  });
}

// Writes one commit with fast-import: no working folder, so node names never meet the Windows path limit.
// changes: [{ id, files }], with files empty for a removed component. user is who saves it.
export async function save(name, parent, changes, message, user) {
  await ensure();
  const writer = user.name.replace(/[<>\n]/g, "");
  const parts = [];
  const text = (value) => parts.push(Buffer.from(value));
  const body = Buffer.from(message);
  const marks = new Map();

  for (const change of changes) {
    for (const file of change.files) {
      const sha = blobId(file.data);
      if (marks.has(sha)) continue;
      marks.set(sha, marks.size + 1);
      text(`blob\nmark :${marks.get(sha)}\ndata ${file.data.length}\n`);
      parts.push(file.data);
      text("\n");
    }
  }
  text(`commit ${BRANCH}\ncommitter ${writer} <${user.username}@harmony> ${Math.floor(Date.now() / 1000)} ${offset()}\ndata ${body.length}\n`);
  parts.push(body);
  text("\n");
  if (parent) text(`from ${parent}\n`);
  for (const change of changes) {
    if (parent) text(`D ${change.id}\n`);
    for (const file of change.files) text(`M 100644 :${marks.get(blobId(file.data))} ${file.path}\n`);
  }
  text(`\nreset refs/tags/${name}\nfrom ${BRANCH}\n\ndone\n`);
  await git(["fast-import", "--quiet", "--done"], Buffer.concat(parts));
  return head();
}

function offset() {
  const minutes = -new Date().getTimezoneOffset();
  const size = Math.abs(minutes);
  return `${minutes < 0 ? "-" : "+"}${String(Math.floor(size / 60)).padStart(2, "0")}${String(size % 60).padStart(2, "0")}`;
}
