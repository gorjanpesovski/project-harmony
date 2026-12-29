<script>
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { count, decodeName } from "$lib/format.js";
  import { OWN } from "$lib/scope.js";
  import KindIcon, { kindOf } from "./KindIcon.svelte";

  // choosing shows a box at every line, to pick what to download
  let { parts, choosing = $bindable(false) } = $props();

  let query = $state("");
  let typesOpen = $state(true);
  let libraryOpen = $state(true);
  let chosen = $state.raw(new Set()); // files to download, as "part id|file name"

  let active = $derived(page.url.searchParams.get("p"));
  let activeFolder = $derived(page.url.searchParams.get("d"));
  let activeFile = $derived(page.url.searchParams.get("f"));
  let words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
  let found = $derived(parts.filter((part) => words.every((word) => full(part).includes(word) || (part.group === "object-types" && inside(part).some((file) => plain(file).toLowerCase().includes(word))))));
  let types = $derived(found.filter((part) => part.group === "object-types"));
  let library = $derived(tree(found.filter((part) => part.group !== "object-types")));

  // Folders (by path) and object types (by id) that are open. They stay so when the master is read again.
  const opened = new SvelteSet();

  function isOpen(key) {
    return words.length > 0 || opened.has(key); // a search opens everything it finds
  }

  function setOpen(key, on) {
    if (!words.length) on ? opened.add(key) : opened.delete(key);
  }

  // Opens the lines above the part that is shown, or the folder that is shown.
  function reveal(id, folder) {
    folder?.split("/").forEach((name, at, names) => opened.add(names.slice(0, at + 1).join("/")));
    const part = parts.find((entry) => entry.id === id);
    if (part?.group === "object-types") opened.add(id);
    else part?.trail.forEach((name, at) => opened.add(part.trail.slice(0, at + 1).join("/")));
  }

  reveal(page.url.searchParams.get("p"), page.url.searchParams.get("d"));
  $effect.pre(() => {
    const [id, folder] = [active, activeFolder];
    untrack(() => reveal(id, folder));
  });

  const folderHref = (key) => `/?${new URLSearchParams({ d: key })}`;

  // The name shows the folder. When it is shown already, the name closes and opens it.
  function pressName(event, key) {
    if (key !== activeFolder) return;
    event.preventDefault();
    setOpen(key, !opened.has(key));
  }

  // Next to the name, such as on the arrow: opening also shows the folder.
  function pressLine(event, key) {
    if (!event.target.closest("a, input") && !isOpen(key)) goto(folderHref(key), { noScroll: true, keepFocus: true });
  }

  const plain = (file) => decodeName(file.replace(/\.[^.]+$/, ""));
  const full = (part) => `${part.name} ${part.folder}`.toLowerCase();
  // nodes.json lists the nodes of an object type. It has no line of its own in the tree.
  const inside = (part) => part.files.filter((file) => file !== "nodes.json");
  const matching = (part) => inside(part).filter((file) => words.every((word) => `${full(part)} ${plain(file).toLowerCase()}`.includes(word)));
  const href = (id, file = null) => `/?${new URLSearchParams(file ? { p: id, f: file } : { p: id })}`;

  function tree(list) {
    const root = { key: "", folders: new Map(), parts: [], all: [] };
    for (const part of list) {
      let at = root;
      at.all.push(part);
      for (const name of part.trail) {
        if (!at.folders.has(name)) at.folders.set(name, { name, key: at.key ? `${at.key}/${name}` : name, folders: new Map(), parts: [], all: [] });
        at = at.folders.get(name);
        at.all.push(part);
      }
      at.parts.push(part);
    }
    root.folders = new Map([...root.folders].sort(([a], [b]) => (b === OWN) - (a === OWN)));
    return root;
  }

  function keys(list) {
    return list.flatMap((part) => {
      const files = part.group === "object-types" ? matching(part) : part.files;
      return (files.length ? files : part.files).map((file) => `${part.id}|${file}`);
    });
  }

  const all = (list) => list.length > 0 && list.every((key) => chosen.has(key));

  function choose(list, on) {
    const next = new Set(chosen);
    for (const key of list) on ? next.add(key) : next.delete(key);
    chosen = next;
  }

  // An object type that is chosen as a whole also gets its nodes.json.
  let selected = $derived(parts.flatMap((part) => {
    const files = part.files.filter((file) => chosen.has(`${part.id}|${file}`));
    if (!files.length) return [];
    return [{ id: part.id, files: files.length === inside(part).length ? part.files : files }];
  }));
  let total = $derived(selected.reduce((sum, part) => sum + part.files.length, 0));

  function search(event) {
    query = event.currentTarget.value;
    typesOpen = libraryOpen = true;
  }

  function stop() {
    choosing = false;
    chosen = new Set();
  }
</script>

{#snippet mark(part)}
  {#if part.state !== "same"}<i class={part.state} title={{ added: "New, not saved yet", changed: "Changed since the last version" }[part.state]}></i>{/if}
{/snippet}

{#snippet box(list, name)}
  {#if choosing}
    <input type="checkbox" aria-label="Choose {name}" disabled={!list.length} checked={all(list)} indeterminate={!all(list) && list.some((key) => chosen.has(key))} onchange={(event) => choose(list, event.currentTarget.checked)}>
  {/if}
{/snippet}

{#snippet add(name, where = {})}
  {#if !choosing}<a class="add" href="/proposals/new?{new URLSearchParams(where)}" title="Add a part to {name}" aria-label="Add a part to {name}">+</a>{/if}
{/snippet}

{#snippet folder(node)}
  {#each [...node.folders.values()] as child (child.name)}
    <details bind:open={() => isOpen(child.key), (on) => setOpen(child.key, on)}>
      <summary class={[child.key === activeFolder && "active"]} onclick={(event) => pressLine(event, child.key)}>{@render box(keys(child.all), child.name)}<KindIcon kind="folder"/><a href={folderHref(child.key)} data-sveltekit-noscroll onclick={(event) => pressName(event, child.key)}>{child.name}</a><em>{child.all.length}</em>{@render add(child.name, { d: child.key })}</summary>
      <div class="inside">{@render folder(child)}</div>
    </details>
  {/each}
  {#each node.parts as part (part.id)}
    <div class="line">{@render box(keys([part]), part.label)}<a class={["item", part.id === active && "active"]} href={href(part.id)} data-sveltekit-noscroll title={part.path}><KindIcon kind={kindOf(part)}/><span>{part.label}</span>{@render mark(part)}</a></div>
  {/each}
{/snippet}

<div class="search">
  <input class="field" type="search" placeholder="Find a part" aria-label="Find a part" value={query} oninput={search}>
</div>
<nav aria-label="Parts of the master project">
  {#if library.all.length}
    <details class="group" bind:open={libraryOpen}>
      <summary>{@render box(keys(library.all), "the whole library")}<h2>Library</h2><em>{library.all.length}</em>{@render add("the library")}</summary>
      <div class="inside">{@render folder(library)}</div>
    </details>
  {/if}
  {#if types.length}
    <details class="group" bind:open={typesOpen}>
      <summary>{@render box(keys(types), "all object types")}<h2>Object types</h2><em>{types.length}</em>{@render add("the object types", { way: "project" })}</summary>
      <div class="inside">
        {#each types as part (part.id)}
          <details bind:open={() => isOpen(part.id), (on) => setOpen(part.id, on)}>
            <summary class={[part.id === active && !activeFile && "active"]}>{@render box(keys([part]), part.label)}<KindIcon kind="type"/><a href={href(part.id)} data-sveltekit-noscroll title={part.path}>{part.label}</a>{@render mark(part)}</summary>
            <div class="inside">
              {#each matching(part) as file (file)}
                <div class="line">{@render box([`${part.id}|${file}`], plain(file))}<a class={["item", part.id === active && file === activeFile && "active"]} href={href(part.id, file)} data-sveltekit-noscroll><KindIcon kind={kindOf(part, file)}/><span>{plain(file)}</span></a></div>
              {/each}
            </div>
          </details>
        {/each}
      </div>
    </details>
  {/if}
  {#if !found.length}<p class="empty">No part matches.</p>{/if}
</nav>
{#if choosing}
  <form method="POST" action="/download">
    <label>{@render box(keys(found), "everything")} {words.length ? "Everything found" : "Everything"}</label>
    <input type="hidden" name="selected" value={JSON.stringify(selected)}>
    <button class="button primary" disabled={!total}>{total ? `Download ${count(total, "file")}` : "Download"}</button>
    <button type="button" class="button quiet" onclick={stop}>Close</button>
  </form>
{/if}

<style>
  .search { flex: none; padding: 12px; border-bottom: 1px solid #e2e8f0; }
  nav { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 6px 24px; }
  .group { margin-top: 6px; }
  h2 { flex: 1; font-size: 13px; letter-spacing: 0; }
  em { font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif; font-size: 11.5px; font-style: normal; font-weight: 500; color: #64748b; }
  summary { display: flex; align-items: center; gap: 7px; padding: 5px 8px; border-radius: 6px; font-size: 13px; color: #334155; cursor: pointer; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  summary::before { content: "▸"; flex: none; width: 9px; font-size: 10px; color: #94a3b8; }
  details[open] > summary::before { content: "▾"; }
  summary:hover, .item:hover { background: #f1f5f9; }
  summary a { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  summary a { color: inherit; text-decoration: none; }
  summary .add { flex: none; width: 20px; border-radius: 4px; font-size: 15px; font-weight: 500; line-height: 18px; text-align: center; color: #64748b; }
  summary .add:hover { background: #dbeafe; color: #1d4ed8; }
  .inside { margin-left: 12px; padding-left: 5px; border-left: 1px solid #e2e8f0; }
  .line { display: flex; align-items: center; padding-left: 12px; }
  .line:not(:has(input)) { padding-left: 0; }
  .item { display: flex; flex: 1; min-width: 0; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 6px; font-size: 13px; color: #334155; text-decoration: none; }
  .item span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .item.active, summary.active { background: #e2eaf6; font-weight: 600; color: #1d4ed8; }
  nav input { flex: none; }
  form { display: flex; flex: none; align-items: center; gap: 8px; padding: 12px; border-top: 1px solid #e2e8f0; background: #f8fafc; }
  form label { display: inline-flex; flex: 1; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; color: #334155; cursor: pointer; }
  i { flex: none; width: 7px; height: 7px; border-radius: 50%; }
  i.added { background: #16a34a; }
  i.changed { background: #ea6a1f; }
</style>
