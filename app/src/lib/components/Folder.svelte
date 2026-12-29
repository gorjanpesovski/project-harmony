<script>
  import { count } from "$lib/format.js";
  import Gallery from "./Gallery.svelte";
  import { kindOf } from "./KindIcon.svelte";

  // folder is the path in the tree, such as "T3-Tech/6. Ikone"
  let { parts, folder } = $props();

  let inside = $derived(parts.filter((part) => part.group !== "object-types" && `${part.trail.join("/")}/`.startsWith(`${folder}/`)));

  const addHref = (key) => `/proposals/new?${new URLSearchParams({ d: key })}`;

  // One section for what is directly in the folder, then one for each folder in it.
  let sections = $derived.by(() => {
    const found = new Map([["", []]]);
    for (const part of inside) {
      const name = part.trail.join("/").slice(folder.length + 1);
      if (!found.has(name)) found.set(name, []);
      found.get(name).push(item(part));
    }
    return [...found].filter(([, items]) => items.length).sort(([a], [b]) => a.localeCompare(b));
  });

  function item(part) {
    const svg = part.files.find((name) => name.endsWith(".svg"));
    return {
      href: `/?${new URLSearchParams({ p: part.id })}`,
      name: part.label,
      image: svg ? `/file?${new URLSearchParams({ p: part.id, f: svg, v: "now", picture: 1 })}` : null,
      kind: kindOf(part)
    };
  }
</script>

<div class="head">
  <div><h1>{folder.split("/").at(-1)}</h1><p>{["Library", ...folder.split("/").slice(0, -1)].join(" / ")} · {count(inside.length, "part")}</p></div>
  <a class="button" href={addHref(folder)}>Add a part</a>
</div>

{#each sections as [name, items] (name)}
  {#if name}<h2><a href="/?{new URLSearchParams({ d: `${folder}/${name}` })}">{name.split("/").join(" / ")}</a><a class="add" href={addHref(`${folder}/${name}`)} title="Add a part to {name.split("/").at(-1)}" aria-label="Add a part to {name.split("/").at(-1)}">+</a></h2>{/if}
  <Gallery {items}/>
{:else}
  <div class="empty card">This folder is not in the master project.</div>
{/each}

<style>
  .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  h1 { font-size: 19px; overflow-wrap: anywhere; }
  p { margin: 5px 0 18px; font-size: 12.5px; color: #64748b; }
  h2 { display: flex; align-items: center; gap: 8px; margin: 26px 0 12px; font-size: 14.5px; }
  h2 .add { width: 22px; border: 1px solid #bfdbfe; border-radius: 5px; background: #ffffff; line-height: 20px; text-align: center; color: #1d4ed8; }
  h2 .add:hover { background: #eff6ff; }
  h2 a { color: inherit; text-decoration: none; }
  h2 a:hover { color: #1d4ed8; }
</style>
