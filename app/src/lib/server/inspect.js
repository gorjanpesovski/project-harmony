// Reads what is inside a display or script: its code and its parameters.

const ATTRIBUTES = String.raw`(?:[^>"']|"[^"]*"|'[^']*')*?`;

export function attributes(text) {
  const result = {};
  for (const [, name, a, b] of text.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) result[name] = unescape(a ?? b);
  return result;
}

function unescape(text) {
  return text.replace(/&(?:#(\d+)|#x([\da-f]+)|(lt|gt|quot|apos|amp));/gi, (_, dec, hex, name) =>
    dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" }[name.toLowerCase()]);
}

function bodies(text, tag) {
  const found = [];
  for (const [, content] of text.matchAll(new RegExp(`<${tag}\\b${ATTRIBUTES}>([\\s\\S]*?)</${tag}>`, "g"))) {
    const sections = [...content.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)].map((match) => match[1]);
    const code = (sections.length ? sections.join("") : unescape(content)).trim();
    if (code) found.push(code);
  }
  return found;
}

export function displayParameters(text) {
  return [...text.matchAll(new RegExp(`<atv:parameter\\b(${ATTRIBUTES})/?>`, "g"))].map(([, list]) => {
    const entry = attributes(list);
    return {
      name: entry.name ?? "", description: entry.desc ?? "", type: entry.valuetype ?? "", required: entry.behavior === "mandatory",
      value: entry.defaultvalue ?? "", group: entry.group ?? "", options: entry.config ?? "", substitute: entry.substitute ?? ""
    };
  });
}

function scriptParameters(text) {
  const head = text.replace(/<code\b[\s\S]*<\/code>/, "");
  return [...head.matchAll(new RegExp(`<parameter\\b(${ATTRIBUTES})(/>|>([\\s\\S]*?)</parameter>)`, "g"))].map(([, list, , inner]) => {
    const entry = attributes(list);
    const target = [...(inner ?? "").matchAll(/<Name>([^<]*)<\/Name>/g)].map((match) => unescape(match[1])).join(".");
    return {
      name: entry.name ?? "", description: [entry.trigger === "true" ? "Triggers the script" : "", entry.repeat ? `Repeats every ${entry.repeat}` : ""].filter(Boolean).join(". "),
      type: entry.type ?? "", required: false, value: target || entry.value || "", group: "", options: "", substitute: ""
    };
  });
}

// kind: display, script, text or binary
export function inspect(name, data) {
  const kind = name.endsWith(".svg") ? "display" : name.endsWith(".xml") ? "script" : /\.(js|css|html|json)$/.test(name) ? "text" : "binary";
  if (kind === "binary") return { kind, source: null, code: null, parameters: [] };
  const source = data.toString("utf8").replace(/\r\n/g, "\n");
  if (kind === "display") return { kind, source, code: bodies(source, "script").join("\n\n") || null, parameters: displayParameters(source) };
  if (kind === "script") return { kind, source, code: bodies(source, "code").join("\n\n") || null, parameters: scriptParameters(source) };
  return { kind, source, code: null, parameters: [] };
}
