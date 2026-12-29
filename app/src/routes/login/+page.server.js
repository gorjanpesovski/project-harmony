import { fail, redirect } from "@sveltejs/kit";
import { COOKIE, createAdmin, createSession, needsSetup, signIn } from "$lib/server/users.js";

// Only a page of Harmony, never another site.
function target(url) {
  const to = url.searchParams.get("to") ?? "/";
  return /^\/(?![/\\])/.test(to) ? to : "/";
}

export function load({ locals, url }) {
  if (locals.user) redirect(303, target(url));
  return { setup: needsSetup() };
}

function enter(run) {
  return async ({ request, cookies, url }) => {
    const form = await request.formData();
    let user;
    try {
      user = await run(form);
    } catch (error) {
      return fail(400, { error: error.message, username: form.get("username"), name: form.get("name") });
    }
    const session = createSession(user.id, form.has("remember"));
    cookies.set(COOKIE, session.value, session.options);
    redirect(303, target(url));
  };
}

export const actions = {
  login: enter((form) => signIn(form.get("username"), form.get("password"))),
  setup: enter((form) => {
    if (form.get("password") !== form.get("repeat")) throw new Error("The passwords are not the same.");
    return createAdmin({ username: form.get("username"), name: form.get("name"), password: form.get("password") });
  })
};
