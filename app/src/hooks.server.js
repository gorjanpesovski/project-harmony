import { redirect } from "@sveltejs/kit";
import { COOKIE, readSession } from "$lib/server/users.js";

// Problems such as a missing nodes.db are for the user to solve, so their text is shown.
export function handleError({ error, status, message }) {
  if (status === 404) return { message };
  console.error(error);
  return { message: error?.message ?? message };
}

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function handle({ event, resolve }) {
  // Only answers to this machine's own address, so a web page can't reach the project files through a changed DNS name.
  if (!LOCAL.test(event.request.headers.get("host") ?? "")) return new Response("Harmony is only available on this machine.", { status: 403 });

  event.locals.user = readSession(event.cookies.get(COOKIE));
  const { pathname, search } = event.url;
  if (!event.locals.user && pathname !== "/login") {
    const back = event.request.method === "GET" && pathname !== "/" ? `?to=${encodeURIComponent(pathname + search)}` : "";
    redirect(303, `/login${back}`);
  }
  return resolve(event);
}
