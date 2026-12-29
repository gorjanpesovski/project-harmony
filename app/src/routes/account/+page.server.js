import { fail, redirect } from "@sveltejs/kit";
import { COOKIE, changeOwnPassword, createSession, createUser, listUsers, removeUser, setPassword, setRole } from "$lib/server/users.js";

export function load({ locals }) {
  return { users: locals.user.role === "admin" ? listUsers() : null };
}

// about says which form the answer belongs to
function change(about, run) {
  return async (event) => {
    try {
      return { about, done: await run(await event.request.formData(), event) };
    } catch (error) {
      return fail(400, { about, error: error.message });
    }
  };
}

function manage(run) {
  return change("users", (form, event) => {
    if (event.locals.user.role !== "admin") throw new Error("Only administrators can manage users.");
    return run(form, event.locals.user);
  });
}

export const actions = {
  logout: ({ cookies }) => {
    cookies.delete(COOKIE, { path: "/" });
    redirect(303, "/login");
  },
  password: change("password", async (form, { cookies, locals }) => {
    if (form.get("next") !== form.get("repeat")) throw new Error("The new passwords are not the same.");
    await changeOwnPassword(locals.user.id, form.get("current"), form.get("next"));
    const session = createSession(locals.user.id, true);
    cookies.set(COOKIE, session.value, session.options);
    return "Your password is changed.";
  }),
  create: manage(async (form) => {
    const user = await createUser({ username: form.get("username"), name: form.get("name"), role: form.get("role"), password: form.get("password") });
    return `${user.name} can now sign in.`;
  }),
  role: manage((form, me) => {
    if (form.get("id") === me.id) throw new Error("You can't change your own role.");
    setRole(form.get("id"), form.get("role"));
    return "The role is changed.";
  }),
  reset: manage(async (form, me) => {
    if (form.get("id") === me.id) throw new Error("Change your own password above.");
    await setPassword(form.get("id"), form.get("password"));
    return "The new password is set.";
  }),
  remove: manage((form, me) => {
    if (form.get("id") === me.id) throw new Error("You can't delete your own account.");
    removeUser(form.get("id"));
    return "The user is deleted.";
  })
};
