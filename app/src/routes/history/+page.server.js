import { versions } from "$lib/server/store.js";

export async function load() {
  const list = await versions();
  return { versions: list.map((version, index) => ({ ...version, previous: list[index + 1]?.ref ?? "none" })) };
}
