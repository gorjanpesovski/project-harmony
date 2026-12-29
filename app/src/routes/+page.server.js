import { error } from "@sveltejs/kit";
import { compare, part } from "$lib/server/master.js";

export async function load({ url }) {
  const get = (key) => url.searchParams.get(key);
  if (!get("p")) return { part: null };
  const found = await part(get("p"), get("f"), get("v"));
  if (!found) error(404, "This part is not in the master project.");
  let comparison = null;
  if (get("tab") === "versions") {
    const to = get("to") ?? "now";
    let from = get("from") ?? found.history[0]?.ref ?? "none";
    let files = await compare(found.id, from === "none" ? null : from, to);
    // Without unsaved changes, start with what the last version changed.
    if (!get("from") && !get("to") && found.history[1] && files.every((file) => file.state === "same")) {
      from = found.history[1].ref;
      files = await compare(found.id, from, to);
    }
    comparison = { from, to, files };
  }
  return { part: found, comparison };
}
