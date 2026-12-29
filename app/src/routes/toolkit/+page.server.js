import { fail } from "@sveltejs/kit";
import { addInstalled, addSkills, entries, installedSkills, removeEntry, saveEntry, skills, writeSkill } from "$lib/server/toolkit.js";

export function load() {
  return { ...entries(), skills: skills(), installed: installedSkills() };
}

// Runs one change with the form. A problem is shown in the form it came from.
function change(run) {
  return async ({ request }) => {
    try {
      return { done: (await run(await request.formData())) ?? true };
    } catch (error) {
      return fail(400, { error: error.message });
    }
  };
}

export const actions = {
  save: change((form) => saveEntry(form.get("kind"), JSON.parse(form.get("entry")))),
  remove: change((form) => removeEntry(form.get("kind"), form.get("id"))),
  installed: change((form) => addInstalled(form.get("id"))),
  write: change((form) => writeSkill({ name: form.get("name"), description: form.get("description"), body: form.get("body") })),
  upload: change(async (form) => {
    const paths = form.getAll("path").map(String);
    const files = await Promise.all(form.getAll("file").map(async (file, at) => ({ path: paths[at] ?? "", data: Buffer.from(await file.arrayBuffer()) })));
    return addSkills(files);
  })
};
