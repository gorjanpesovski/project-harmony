import { error, fail, redirect } from "@sveltejs/kit";
import { editSkill, removeSkill, skill, skillFile } from "$lib/server/toolkit.js";

const MAX_TEXT = 1024 * 1024;

export function load({ params, url }) {
  const found = skill(params.id);
  if (!found) error(404, "This skill is not in the toolkit.");
  const name = found.files.find((file) => file.name === url.searchParams.get("f"))?.name ?? "SKILL.md";
  const data = skillFile(found.id, name);
  const readable = data.length <= MAX_TEXT && !data.includes(0);
  return { skill: found, file: { name, text: readable ? data.toString("utf8").replace(/\r\n/g, "\n") : null } };
}

export const actions = {
  edit: async ({ request, params }) => {
    try {
      editSkill(params.id, (await request.formData()).get("text"));
    } catch (problem) {
      return fail(400, { error: problem.message });
    }
  },
  remove: ({ params }) => {
    removeSkill(params.id);
    redirect(303, "/toolkit#skills");
  }
};
