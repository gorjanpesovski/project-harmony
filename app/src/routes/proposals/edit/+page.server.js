import { error, fail, redirect } from "@sveltejs/kit";
import { changeable, proposeChange } from "$lib/server/proposals.js";

export function load({ url }) {
  const part = changeable(url.searchParams.get("p"));
  if (!part) error(404, "This part is not in the master project.");
  if (!part.files.length) error(404, "This part has nothing that can be changed here.");
  const wanted = url.searchParams.get("f");
  return { part, first: part.files.some((file) => file.name === wanted) ? wanted : part.files[0].name };
}

export const actions = {
  default: async ({ request, locals }) => {
    const form = await request.formData();
    let id;
    try {
      id = proposeChange({ title: form.get("title"), note: form.get("note") }, JSON.parse(String(form.get("content"))), locals.user);
    } catch (problem) {
      return fail(400, { error: problem.message });
    }
    redirect(303, `/proposals?id=${id}`);
  }
};
