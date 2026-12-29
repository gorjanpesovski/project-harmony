import { fail, redirect } from "@sveltejs/kit";
import { folders, proposeFiles, proposeFromProject } from "$lib/server/proposals.js";

export function load({ url }) {
  const all = folders();
  const key = url.searchParams.get("d");
  const place = (kind) => all[kind].find((folder) => folder.key === key) ?? null;
  return { folders: all, start: { display: place("display"), script: place("script") }, way: url.searchParams.get("way") === "project" ? "project" : "files" };
}

function action(run) {
  return async ({ request, locals }) => {
    const form = await request.formData();
    let id;
    try {
      id = run({ title: form.get("title"), note: form.get("note") }, JSON.parse(String(form.get("content"))), locals.user);
    } catch (problem) {
      return fail(400, { error: problem.message });
    }
    redirect(303, `/proposals?id=${id}`);
  };
}

export const actions = { files: action(proposeFiles), project: action(proposeFromProject) };
