import { structuredPatch } from "diff";

const MAX_TEXT = 3_000_000;
const MAX_LINE = 400;
const MAX_ROWS = 4000;
const TEXT = /\.(svg|xml|js|css|html|json)$/;
const IMAGE = /\.(svg|png|gif|jpg)$/;

function clip(line) {
  return line.length > MAX_LINE ? `${line.slice(0, MAX_LINE)} … (${line.length} characters)` : line;
}

// A changed long line is cut around the first character that differs, so the change itself stays visible.
function clipPair(a, b) {
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  const from = start > MAX_LINE / 2 ? start - 80 : 0;
  const cut = (line) => (from ? `… ${clip(line.slice(from))}` : clip(line));
  return a.length > MAX_LINE || b.length > MAX_LINE ? [cut(a), cut(b)] : [a, b];
}

function clipRows(rows) {
  for (let at = 0; at < rows.length; ) {
    if (rows[at].kind !== "del") {
      rows[at].text = clip(rows[at].text);
      at++;
      continue;
    }
    let adds = at;
    while (rows[adds]?.kind === "del") adds++;
    let end = adds;
    while (rows[end]?.kind === "add") end++;
    const pairs = Math.min(adds - at, end - adds);
    for (let step = 0; step < pairs; step++) {
      [rows[at + step].text, rows[adds + step].text] = clipPair(rows[at + step].text, rows[adds + step].text);
    }
    for (let row = at + pairs; row < adds; row++) rows[row].text = clip(rows[row].text);
    for (let row = adds + pairs; row < end; row++) rows[row].text = clip(rows[row].text);
    at = end;
  }
  return rows;
}

function lines(text) {
  const list = text.replace(/\r\n/g, "\n").split("\n");
  if (list.at(-1) === "") list.pop();
  return list;
}

function whole(text, kind) {
  return lines(text).map((line, index) => ({ kind, old: kind === "add" ? null : index + 1, new: kind === "del" ? null : index + 1, text: clip(line) }));
}

export function diffRows(before, after) {
  const patch = structuredPatch("a", "b", before, after, "", "", { context: 3, timeout: 4000 });
  if (!patch) return null;
  const rows = [];
  for (const hunk of patch.hunks) {
    rows.push({ kind: "gap", text: `Line ${hunk.newStart}` });
    let left = hunk.oldStart;
    let right = hunk.newStart;
    for (const line of hunk.lines) {
      if (line[0] === "\\") continue;
      const text = line.slice(1).replace(/\r$/, "");
      if (line[0] === "+") rows.push({ kind: "add", old: null, new: right++, text });
      else if (line[0] === "-") rows.push({ kind: "del", old: left++, new: null, text });
      else rows.push({ kind: "same", old: left++, new: right++, text });
    }
  }
  return clipRows(rows);
}

export async function compareFiles(before, after) {
  const left = new Map((before ?? []).map((file) => [file.name, file]));
  const right = new Map((after ?? []).map((file) => [file.name, file]));
  const names = [...new Set([...left.keys(), ...right.keys()])].sort((a, b) => a.localeCompare(b, "sl", { numeric: true }));
  const result = [];
  for (const name of names) {
    const [a, b] = [left.get(name), right.get(name)];
    const [oldData, newData] = [await a?.read(), await b?.read()];
    const same = !!a && !!b && oldData.equals(newData);
    const file = { name, state: same ? "same" : !a ? "added" : !b ? "removed" : "changed", image: IMAGE.test(name), size: (newData ?? oldData).length, hasOld: !!a, hasNew: !!b, rows: [], note: null, added: 0, removed: 0, truncated: 0 };
    if (!TEXT.test(name)) file.note = "Binary file";
    else if (Math.max(oldData?.length ?? 0, newData?.length ?? 0) > MAX_TEXT) file.note = "Too large to show";
    else if (file.state === "changed") {
      file.rows = diffRows(oldData.toString("utf8"), newData.toString("utf8"));
      if (!file.rows) {
        file.rows = [];
        file.note = "The two versions are too different to compare line by line.";
      } else if (!file.rows.some((row) => row.kind === "add" || row.kind === "del")) file.note = "Only the end of the file differs.";
    } else file.rows = whole((newData ?? oldData).toString("utf8"), file.state === "added" ? "add" : file.state === "removed" ? "del" : "same");
    for (const row of file.rows) {
      if (row.kind === "add") file.added++;
      if (row.kind === "del") file.removed++;
    }
    if (file.rows.length > MAX_ROWS) {
      file.truncated = file.rows.length - MAX_ROWS;
      file.rows.length = MAX_ROWS;
    }
    result.push(file);
  }
  return result;
}
