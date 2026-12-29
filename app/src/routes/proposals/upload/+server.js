import { json } from "@sveltejs/kit";
import { receiveProject } from "$lib/server/proposals.js";

// The nodes.db of a project is large, so it is written to a file while it comes in.
export async function POST({ request }) {
  if (!request.body) return json({ error: "Choose a nodes.db." }, { status: 400 });
  try {
    return json(await receiveProject(request.body));
  } catch (problem) {
    return json({ error: problem.message }, { status: 400 });
  }
}
