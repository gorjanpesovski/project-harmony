<script>
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { fromAction } from "svelte/attachments";
  import { enhance } from "$app/forms";
  import { count, size } from "$lib/format.js";
  import { groupName } from "$lib/scope.js";
  import KindIcon, { kindOf } from "$lib/components/KindIcon.svelte";

  let { data } = $props();

  const WAYS = [["files", "Displays and scripts"], ["project", "From another project"]];
  let start = $derived(data.start.display ?? data.start.script);
  let way = $state(untrack(() => data.way));
  let title = $state("");
  let note = $state("");
  let error = $state("");
  let busy = $state(false);

  /* Files, or code that is pasted */

  let items = $state([]);
  let next = 0;

  function add(kind, name = "", text = "", pasted = true) {
    items.push({ key: next++, kind, name, text, pasted, folder: data.start[kind]?.path ?? "" });
  }

  async function pick(event) {
    const input = event.currentTarget;
    for (const file of input.files) add(/\.svg$/i.test(file.name) ? "display" : "script", file.name.replace(/\.[^.]+$/, "").trim().replace(/[^\p{L}\p{N}_-]+/gu, "_"), await file.text(), false);
    input.value = "";
  }

  /* The nodes.db of a project */

  let project = $state.raw(null); // { name, upload, parts }
  let reading = $state("");
  let query = $state("");
  let folder = $state(untrack(() => data.start.display?.path ?? ""));
  const ticked = new SvelteSet();
  let words = $derived(query.toLowerCase().split(/\s+/).filter(Boolean));
  let found = $derived((project?.parts ?? []).filter((part) => words.every((word) => `${groupName(part.group)} ${part.path}`.toLowerCase().includes(word))));
  let groups = $derived([...Map.groupBy(found, (part) => (part.group === "object-types" ? "Object types" : part.trail.join(" / ")))]);
  let picked = $derived((project?.parts ?? []).filter((part) => ticked.has(part.path)));

  async function read(event) {
    const input = event.currentTarget;
    const [file] = input.files;
    if (!file) return;
    error = "";
    project = null;
    ticked.clear();
    reading = `Reading ${file.name}, ${size(file.size)}…`;
    try {
      const answer = await fetch("/proposals/upload", { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file });
      const result = await answer.json().catch(() => ({ error: "The file could not be read." }));
      if (result.error) error = result.error;
      else project = { name: file.name, ...result };
    } catch {
      error = "The file could not be read.";
    }
    reading = "";
    input.value = "";
  }

  function tick(parts, on) {
    for (const part of parts) on ? ticked.add(part.path) : ticked.delete(part.path);
  }

  let ready = $derived(way === "files" ? items.length : picked.length);

  function send({ formData }) {
    const content = way === "files" ? items.map(({ kind, name, folder, text }) => ({ kind, name, folder, text })) : { upload: project.upload, paths: picked.map((part) => part.path), folder };
    formData.set("content", JSON.stringify(content));
    busy = true;
    error = "";
    return async ({ result, update }) => {
      busy = false;
      if (result.type === "redirect") await update();
      else error = result.data?.error ?? result.error?.message ?? "Sending did not work.";
    };
  }
</script>

<svelte:head><title>Add a part · Harmony</title></svelte:head>

<div class="scroll">
  <form class="page" method="POST" action="?/{way}" {@attach fromAction(enhance, () => send)}>
    <h1>Add a part{start ? ` to ${start.name}` : ""}</h1>
    <p class="lead">Your part goes to an administrator. It is added to the master project when it is approved, until then nothing changes.</p>

    <label class="line">Title<input class="field" name="title" maxlength="120" bind:value={title} required></label>
    <label class="line">What is it for? <small>optional</small><textarea class="field" name="note" rows="3" maxlength="5000" bind:value={note}></textarea></label>

    <div class="ways" role="tablist">
      {#each WAYS as [id, name] (id)}<button type="button" role="tab" aria-selected={way === id} class={[way === id && "active"]} onclick={() => { way = id; error = ""; }}>{name}</button>{/each}
    </div>

    {#if way === "files"}
      <div class="add">
        <label class="button">Choose files<input type="file" accept=".svg,.xml,.js" multiple onchange={pick}></label>
        <button type="button" class="button" onclick={() => add("display")}>Paste a display</button>
        <button type="button" class="button" onclick={() => add("script")}>Paste a script</button>
        <span>.svg for displays, .xml or .js for scripts</span>
      </div>
      {#each items as item, at (item.key)}
        <section class="card item">
          <KindIcon kind={item.kind}/>
          <input class="field" aria-label="Name" placeholder="Name, such as Heat_Pump" bind:value={item.name} required>
          <select class="field" aria-label="Folder" bind:value={item.folder} required>
            <option value="" disabled>Choose a folder</option>
            {#each data.folders[item.kind] as place (place.path)}<option value={place.path}>{place.name}</option>{/each}
          </select>
          <button type="button" class="remove" aria-label="Remove {item.name || 'this part'}" onclick={() => items.splice(at, 1)}>✕</button>
          {#if item.pasted}<textarea class="field code" rows="9" spellcheck="false" aria-label={item.kind === "display" ? "SVG" : "Code"} placeholder={item.kind === "display" ? "The whole SVG of the display" : "The code, or the whole XML of the script"} bind:value={item.text} required></textarea>{/if}
        </section>
      {/each}
    {:else}
      <div class="add">
        <label class={["button", reading && "off"]}>Choose nodes.db<input type="file" accept=".db" disabled={!!reading} onchange={read}></label>
        <span>{reading || (project ? `${count(project.parts.length, "part")} that the master project does not have` : "For object types, or many parts at once. Harmony lists what the master project does not have.")}</span>
      </div>
      {#if project?.parts.length}
        <div class="tools">
          <input class="field" type="search" aria-label="Find a part" placeholder="Find a part" bind:value={query}>
          <label>Put displays in
            <select class="field" bind:value={folder}>
              <option value="">The folder they have in the project</option>
              {#each data.folders.display as place (place.path)}<option value={place.path}>{place.name}</option>{/each}
            </select>
          </label>
        </div>
        <div class="card parts">
          {#each groups as [name, parts] (name)}
            <label class="group"><input type="checkbox" checked={parts.every((part) => ticked.has(part.path))} onchange={(event) => tick(parts, event.currentTarget.checked)}>{name}</label>
            {#each parts as part (part.path)}
              <label class="part" title={part.path}><input type="checkbox" checked={ticked.has(part.path)} onchange={(event) => tick([part], event.currentTarget.checked)}><KindIcon kind={kindOf(part)}/>{part.label}</label>
            {/each}
          {:else}<p class="empty">Nothing found.</p>{/each}
        </div>
      {/if}
    {/if}

    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <footer><a class="button quiet" href="/proposals">Cancel</a><button class="button primary" disabled={busy || !ready || !title.trim()}>{busy ? "Sending…" : ready ? `Propose ${count(ready, "part")}` : "Propose"}</button></footer>
  </form>
</div>

<style>
  .scroll { flex: 1; min-height: 0; overflow-y: auto; }
  .page { max-width: 820px; }
  .line { display: block; margin-bottom: 14px; font-size: 12.5px; font-weight: 600; color: #334155; }
  .line .field { margin-top: 5px; font-weight: 400; }
  small { font-size: 12px; font-weight: 400; color: #64748b; }
  .ways { display: flex; gap: 4px; margin: 22px 0 16px; border-bottom: 1px solid #e2e8f0; }
  .ways button { margin-bottom: -1px; padding: 8px 10px; border: none; border-bottom: 2px solid transparent; background: none; font-size: 13px; font-weight: 600; color: #475569; cursor: pointer; }
  .ways button.active { border-color: #1d4ed8; color: #1d4ed8; }
  .add { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; font-size: 12.5px; color: #475569; }
  .add input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .add label:focus-within { outline: 2px solid #2563eb; outline-offset: 2px; }
  .off { opacity: 0.5; }
  .item { display: grid; grid-template-columns: auto 1fr 1fr 28px; align-items: center; gap: 10px; margin-bottom: 10px; padding: 12px 14px; }
  .code { grid-column: 1 / -1; font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; tab-size: 2; }
  .remove { width: 28px; height: 28px; border: none; border-radius: 6px; background: none; font-size: 12px; color: #64748b; cursor: pointer; }
  .remove:hover { background: #fee2e2; color: #991b1b; }
  .tools { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-bottom: 10px; }
  .tools > * { flex: 1 1 260px; }
  .tools label { font-size: 12.5px; font-weight: 600; color: #334155; }
  .tools label .field { margin-top: 5px; font-weight: 400; }
  .parts { max-height: 420px; padding: 6px 8px; overflow-y: auto; }
  .parts label { display: flex; align-items: center; gap: 9px; padding: 5px 8px; border-radius: 6px; font-size: 13px; overflow-wrap: anywhere; color: #1e293b; cursor: pointer; }
  .parts label:hover { background: #f1f5f9; }
  .parts .group { margin-top: 6px; font-size: 12.5px; font-weight: 600; }
  .parts .part { padding-left: 32px; }
  .error { margin-top: 14px; }
  footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
  @media (max-width: 560px) { .item { grid-template-columns: auto 1fr 28px; } .item select { grid-column: 1 / -1; grid-row: 2; } }
</style>
