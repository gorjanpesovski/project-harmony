import { overview } from "$lib/server/master.js";
import { openCount } from "$lib/server/proposals.js";

export async function load({ url, locals }) {
  void url.pathname; // read nodes.db again when the view changes
  if (!locals.user) return { user: null, master: null, proposals: 0 }; // the sign-in page
  return { user: locals.user, master: await overview(), proposals: openCount() };
}
