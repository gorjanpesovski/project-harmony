import { error } from "@sveltejs/kit";
import { skillFiles } from "$lib/server/toolkit.js";
import { zip } from "$lib/server/zip.js";

export function GET({ params }) {
  const files = skillFiles(params.id);
  if (!files) error(404, "This skill is not in the toolkit.");
  return new Response(zip(files), {
    headers: { "content-type": "application/zip", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(params.id)}.zip`, "cache-control": "no-store" }
  });
}
