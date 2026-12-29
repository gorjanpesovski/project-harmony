import { createHmac, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { HOME } from "./store.js";

// Accounts work the same way as in SCADA Network: the first visit creates the administrator.
const FILE = join(HOME, "users.json");
const KEY = join(HOME, "session.key");
const scrypt = promisify(scryptCallback);
const COST = 16384;
const ROLES = ["admin", "user"];
const DAY = 24 * 3600_000;

export const COOKIE = "harmony_session";

function load() {
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];
}

function write(users) {
  mkdirSync(HOME, { recursive: true });
  writeFileSync(`${FILE}.new`, `${JSON.stringify(users, null, 2)}\n`);
  renameSync(`${FILE}.new`, FILE);
}

const shown = ({ id, username, name, role }) => ({ id, username, name, role });

export const listUsers = () => load().map(shown);
export const needsSetup = () => !load().length;

/* Passwords */

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, { N: COST });
  return `scrypt$${COST}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

async function matches(password, stored) {
  const [, cost, salt, hash] = stored.split("$");
  const expected = Buffer.from(hash, "base64url");
  const actual = await scrypt(password, Buffer.from(salt, "base64url"), expected.length, { N: Number(cost) });
  return timingSafeEqual(actual, expected);
}

function checkPassword(password) {
  if (password.length < 8) throw new Error("The password must have at least 8 characters.");
  if (password.length > 200) throw new Error("The password is too long.");
}

/* Signing in */

const failed = new Map(); // username -> { count, until }
const nobody = await hashPassword(randomBytes(12).toString("hex")); // an unknown name takes as long as a wrong password

export async function signIn(username, password) {
  const name = String(username ?? "").trim().toLowerCase();
  const before = failed.get(name);
  if (before?.count >= 5 && before.until > Date.now()) throw new Error("Too many attempts. Try again in a minute.");
  const user = load().find((entry) => entry.username === name);
  const right = await matches(String(password ?? ""), user?.hash ?? nobody);
  if (!user || !right) {
    failed.set(name, { count: (before && before.until > Date.now() ? before.count : 0) + 1, until: Date.now() + 60_000 });
    throw new Error("Wrong username or password.");
  }
  failed.delete(name);
  return shown(user);
}

function sign(text) {
  if (!existsSync(KEY)) {
    mkdirSync(HOME, { recursive: true });
    writeFileSync(KEY, randomBytes(32).toString("hex"), { mode: 0o600, flag: "wx" });
  }
  return createHmac("sha256", Buffer.from(readFileSync(KEY, "utf8").trim(), "hex")).update(text).digest();
}

// The cookie holds who it is and until when, signed with the key in the Harmony folder.
export function createSession(id, remember) {
  const user = load().find((entry) => entry.id === id);
  const body = Buffer.from(JSON.stringify({ id, version: user.version, until: Date.now() + (remember ? 30 * DAY : DAY / 2) })).toString("base64url");
  return {
    value: `${body}.${sign(body).toString("base64url")}`,
    options: { path: "/", httpOnly: true, sameSite: "lax", secure: false, ...(remember ? { maxAge: (30 * DAY) / 1000 } : {}) }
  };
}

export function readSession(cookie) {
  const [body, mark] = String(cookie ?? "").split(".");
  if (!body || !mark) return null;
  const given = Buffer.from(mark, "base64url");
  const expected = sign(body);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { id, version, until } = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  const user = until > Date.now() && load().find((entry) => entry.id === id);
  return user && user.version === version ? shown(user) : null;
}

/* Managing users */

export async function createUser({ username, name, role, password }) {
  const clean = String(username ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(clean)) throw new Error("The username must have 3 to 32 characters: letters, numbers, dot, dash or underscore.");
  if (!ROLES.includes(role)) throw new Error("Unknown role.");
  checkPassword(String(password ?? ""));
  const user = { id: randomUUID(), username: clean, name: String(name ?? "").trim().slice(0, 80) || clean, role, hash: await hashPassword(String(password)), version: 1 };
  const users = load();
  if (users.some((entry) => entry.username === clean)) throw new Error("That username is already taken.");
  write([...users, user]);
  return shown(user);
}

// The first account. It can only be made while there are none.
export async function createAdmin(entry) {
  if (!needsSetup()) throw new Error("There is already an administrator. Sign in instead.");
  return createUser({ ...entry, role: "admin" });
}

function change(id, edit) {
  const users = load();
  const user = users.find((entry) => entry.id === id);
  if (!user) throw new Error("This user no longer exists.");
  edit(user);
  if (!users.some((entry) => entry.role === "admin")) throw new Error("At least one administrator is needed.");
  write(users);
}

export function setRole(id, role) {
  if (!ROLES.includes(role)) throw new Error("Unknown role.");
  change(id, (user) => (user.role = role));
}

// A new version number signs the user out everywhere else.
export async function setPassword(id, password) {
  checkPassword(String(password ?? ""));
  const hash = await hashPassword(String(password));
  change(id, (user) => {
    user.hash = hash;
    user.version++;
  });
}

export async function changeOwnPassword(id, current, next) {
  const user = load().find((entry) => entry.id === id);
  if (!user || !(await matches(String(current ?? ""), user.hash))) throw new Error("The current password is wrong.");
  await setPassword(id, next);
}

export function removeUser(id) {
  const users = load().filter((user) => user.id !== id);
  if (!users.some((user) => user.role === "admin")) throw new Error("At least one administrator is needed.");
  write(users);
}
