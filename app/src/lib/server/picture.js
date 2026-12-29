import { displayParameters } from "./inspect.js";

// Draws a display as a plain picture: embedded displays are put in place and $Substitutes$ get their values.
// Scripts are removed, so colours and texts that a script sets keep the look they have in the Builder.

const TAG = String.raw`(?:[^>"']|"[^"]*"|'[^']*')*?`;
const EMBED = new RegExp(`<svg\\b(${TAG}\\bxlink:href="([^"]*)"${TAG})(?:/>|>([\\s\\S]*?)</svg>)`, "g");
const ROOT = new RegExp(`<svg\\b(${TAG})>`);
const MAX_DEPTH = 6;
const MAX_EMBEDS = 400;

function attribute(list, name) {
  return list.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1] ?? null;
}

function without(list, names) {
  return list.replace(new RegExp(`(^|\\s)(?:${names.join("|")})="[^"]*"`, "g"), "$1");
}

// Some displays have the same attribute twice on one element, which a browser refuses to draw. The first one stays.
function withoutRepeats(text) {
  return text.replace(new RegExp(`<[a-zA-Z][\\w:-]*\\s${TAG}>`, "g"), (tag) => {
    const seen = new Set();
    return tag.replace(/\s([\w:-]+)=("[^"]*"|'[^']*')/g, (whole, name) => (seen.has(name) ? "" : (seen.add(name), whole)));
  });
}

function address(href) {
  try {
    return decodeURIComponent(href.replace(/&amp;/g, "&"));
  } catch {
    return href;
  }
}

function body(text, given, find, state, depth) {
  const root = text.match(ROOT);
  if (!root) return null;
  const values = new Map();
  for (const { name, value, substitute } of displayParameters(text)) if (substitute) values.set(substitute, given[name] ?? value);

  let inner = text.slice(root.index + root[0].length, text.lastIndexOf("</svg>"));
  inner = inner.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/<script\b[^>]*\/>/g, "").replace(/<metadata\b[\s\S]*?<\/metadata>/g, "");
  for (const [mark, value] of values) if (mark) inner = inner.replaceAll(mark, () => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"));

  if (depth > 0) {
    // Every embedded display has its own ids, so gradients of two displays do not mix.
    const prefix = `e${state.count}_`;
    inner = inner.replace(/(\sid=")([^"]+)"/g, `$1${prefix}$2"`).replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`).replace(/(href=")#([^"]+)"/g, `$1#${prefix}$2"`);
  }

  inner = inner.replace(EMBED, (whole, list, href, content = "") => {
    const source = depth < MAX_DEPTH && state.count < MAX_EMBEDS ? find(address(href)) : null;
    if (!source) return "";
    state.count++;
    const args = {};
    for (const [, entry] of content.matchAll(new RegExp(`<atv:argument\\b(${TAG})/?>`, "g"))) args[attribute(entry, "name")] = attribute(entry, "value") ?? "";
    const drawn = body(source, args, find, state, depth + 1);
    if (!drawn) return "";
    const transform = attribute(list, "transform");
    const box = `viewBox="0 0 ${drawn.width} ${drawn.height}" preserveAspectRatio="none"`;
    const nested = `<svg ${without(list, ["xlink:href", "transform", "viewBox", "overflow"]).trim()} ${box} ${drawn.spaces}>${drawn.inner}</svg>`;
    return transform ? `<g transform="${transform}">${nested}</g>` : nested;
  });

  return {
    inner,
    width: parseFloat(attribute(root[1], "width")) || 100,
    height: parseFloat(attribute(root[1], "height")) || 100,
    viewBox: attribute(root[1], "viewBox"),
    spaces: (root[1].match(/xmlns(?::[\w-]+)?="[^"]*"/g) ?? []).join(" ")
  };
}

// find(address) returns the text of an embedded display, or null.
export function drawPicture(text, find) {
  const drawn = body(text, {}, find, { count: 0 }, 0);
  if (!drawn) return null;
  const spaces = drawn.spaces.includes('xmlns="') ? drawn.spaces : `xmlns="http://www.w3.org/2000/svg" ${drawn.spaces}`;
  return `<svg ${spaces} width="${drawn.width}" height="${drawn.height}" viewBox="${drawn.viewBox ?? `0 0 ${drawn.width} ${drawn.height}`}">${withoutRepeats(drawn.inner)}</svg>`;
}
