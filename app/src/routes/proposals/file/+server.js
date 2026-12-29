import { error } from "@sveltejs/kit";
import { safeHeaders } from "$lib/server/headers.js";
import { proposalFile, proposalPicture } from "$lib/server/proposals.js";

export function GET({ url }) {
  const [id, part, name] = ["id", "p", "f"].map((key) => url.searchParams.get(key) ?? "");
  const before = url.searchParams.has("before");
  const data = url.searchParams.has("picture") ? proposalPicture(id, part, name, before) : proposalFile(id, part, name, before);
  if (!data) error(404, "This file is not in the proposal.");
  return new Response(data, { headers: safeHeaders(name) });
}
