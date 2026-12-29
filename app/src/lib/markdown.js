// Splits simple Markdown into blocks for Notes: headings, lists, code and paragraphs.
// It gives plain data, never HTML, so nothing in a note can run in the page.

function inline(text) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(/`([^`]+)`|\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)]+)/g)) {
    if (match.index > last) parts.push({ kind: "text", text: text.slice(last, match.index) });
    if (match[1]) parts.push({ kind: "code", text: match[1] });
    else if (match[2]) parts.push({ kind: "bold", text: match[2] });
    else parts.push({ kind: "link", text: match[3] ?? match[5], url: match[4] ?? match[5] });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ kind: "text", text: text.slice(last) });
  return parts;
}

export function blocks(source) {
  const list = [];
  let code = null;
  for (const line of source.split("\n")) {
    if (/^\s*```/.test(line)) {
      if (code) code = null;
      else list.push((code = { kind: "code", lines: [] }));
      continue;
    }
    if (code) {
      code.lines.push(line);
      continue;
    }
    const last = list.at(-1);
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const item = line.match(/^\s*(?:([-*•])|\d+[.)])\s+(.*)$/);
    if (heading) list.push({ kind: "heading", parts: inline(heading[1]) });
    else if (item) {
      const kind = item[1] ? "bullets" : "numbers";
      if (last?.kind === kind) last.items.push(inline(item[2]));
      else list.push({ kind, items: [inline(item[2])] });
    } else if (!line.trim()) list.push({ kind: "gap" });
    else if (last?.kind === "text") last.lines.push(inline(line));
    else list.push({ kind: "text", lines: [inline(line)] });
  }
  return list.filter((block) => block.kind !== "gap");
}
