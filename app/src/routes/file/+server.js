import { error } from "@sveltejs/kit";
import { safeHeaders } from "$lib/server/headers.js";
import { inspect } from "$lib/server/inspect.js";
import { picture, readFile } from "$lib/server/master.js";

export async function GET({ url }) {
  const [id, name, ref] = ["p", "f", "v"].map((key) => url.searchParams.get(key) ?? "");
  const drawn = url.searchParams.has("picture");
  let data = drawn ? await picture(id, name, ref || "now") : await readFile(id, name, ref || "now");
  if (!data) error(404, "This file is not in this version.");
  // Only the script of a display or script node.
  const script = url.searchParams.has("code");
  if (script) data = inspect(name, data).code;
  if (!data) error(404, "This file has no code.");
  const headers = safeHeaders(name);
  if (url.searchParams.has("download")) headers["content-disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(script ? name.replace(/\.[^.]+$/, ".js") : name)}`;
  return new Response(data, { headers });
}
