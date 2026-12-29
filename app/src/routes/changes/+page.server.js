import { fail } from "@sveltejs/kit";
import { pending, saveVersion } from "$lib/server/master.js";

export async function load({ url }) {
  const id = url.searchParams.get("c");
  return { id, detail: id ? await pending(id) : null };
}

export const actions = {
  save: async ({ request, locals }) => {
    const form = await request.formData();
    const title = String(form.get("title") ?? "").trim().replace(/\s+/g, " ");
    const body = String(form.get("body") ?? "").trim();
    if (!title) return fail(400, { error: "Describe what changed." });
    try {
      return { saved: await saveVersion(JSON.parse(String(form.get("selected") ?? "[]")), body ? `${title}\n\n${body}` : title, String(form.get("size") ?? ""), locals.user) };
    } catch (error) {
      return fail(409, { error: error.message });
    }
  }
};
