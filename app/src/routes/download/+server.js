import { error } from "@sveltejs/kit";
import { collect } from "$lib/server/master.js";
import { zip } from "$lib/server/zip.js";

// One file is sent as it is, more files as a zip with the folders of the tree.
async function send(selected) {
  const { files, name } = await collect(selected);
  if (!files.length) error(404, "These parts are not in the master project.");
  const single = files.length === 1;
  const fileName = single ? files[0].path.split("/").pop() : `${name}.zip`;
  return new Response(single ? files[0].data : zip(files), {
    headers: {
      "content-type": single ? "application/octet-stream" : "application/zip",
      "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "x-content-type-options": "nosniff",
      "cache-control": "no-store"
    }
  });
}

export function GET({ url }) {
  return send([{ id: url.searchParams.get("p") }]);
}

export async function POST({ request }) {
  const form = await request.formData();
  let selected;
  try {
    selected = JSON.parse(String(form.get("selected")));
  } catch {}
  if (!Array.isArray(selected)) error(400, "Select what to download.");
  return send(selected);
}
