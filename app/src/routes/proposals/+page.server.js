import { error, fail, redirect } from "@sveltejs/kit";
import { approve, decline, proposal, proposals, showFile, withdraw } from "$lib/server/proposals.js";

export async function load({ url }) {
  const get = (key) => url.searchParams.get(key);
  const list = proposals();
  if (!get("id")) return { list, shown: null, file: null };
  const shown = await proposal(get("id"));
  if (!shown) error(404, "This proposal is not here.");
  if (shown.change) return { list, shown, part: null, alone: false, file: null };
  // With one file there is nothing to choose, so it is shown at once.
  const only = shown.parts.length === 1 && shown.parts[0].files.filter((name) => name !== "nodes.json").length === 1 ? shown.parts[0] : null;
  const part = shown.parts.find((entry) => entry.id === get("p")) ?? only;
  const name = get("f") ?? part?.files.find((entry) => entry !== "nodes.json");
  return { list, shown, part: part?.id ?? null, alone: !!only, file: part ? showFile(shown.id, part.id, name) : null };
}

function action(run) {
  return async ({ request, locals }) => {
    const form = await request.formData();
    const id = String(form.get("id") ?? "");
    try {
      run(id, locals.user, String(form.get("answer") ?? ""));
    } catch (problem) {
      return fail(400, { error: problem.message });
    }
    redirect(303, `/proposals?id=${encodeURIComponent(id)}`);
  };
}

export const actions = { approve: action(approve), decline: action(decline), withdraw: action(withdraw) };
