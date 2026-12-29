<script>
  import { untrack } from "svelte";
  import { fromAction } from "svelte/attachments";
  import { beforeNavigate } from "$app/navigation";
  import { enhance } from "$app/forms";
  import { count, decodeName } from "$lib/format.js";
  import KindIcon, { kindOf } from "$lib/components/KindIcon.svelte";

  let { data } = $props();

  // The page reads the master again when its window gets the focus. What is being edited stays as it was opened.
  const part = untrack(() => data.part);
  let files = $state(part.files.map((file) => ({ ...file, now: file.text })));
  let name = $state(untrack(() => data.first));
  let title = $state("");
  let note = $state("");
  let error = $state("");
  let busy = $state(false);
  let sent = false;

  let file = $derived(files.find((entry) => entry.name === name));
  let changed = $derived(files.filter((entry) => entry.now !== entry.text));
  const plain = (value) => (files.length > 1 ? decodeName(value.replace(/\.[^.]+$/, "")) : decodeName(value));
  const kind = (value) => (part.group === "object-types" ? kindOf({ group: "" }, value) : value.endsWith(".svg") ? "display" : "script");

  async function pick(event) {
    const input = event.currentTarget;
    if (input.files[0]) file.now = (await input.files[0].text()).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
    input.value = "";
  }

  // The reason why a text is not valid XML, or nothing.
  function broken(text) {
    const problem = new DOMParser().parseFromString(text, "application/xml").querySelector("parsererror")?.textContent.replace(/\s+/g, " ");
    return problem?.match(/error on line .*?(?=\s*Below is|$)/i)?.[0].replace(/\{[^}]*\}/g, "").replace(/\.?\s*$/, "") ?? problem;
  }

  function send({ formData, cancel }) {
    error = "";
    for (const entry of changed) {
      // Some displays of atvise are not strict XML either, so only a new problem counts.
      const problem = /\.(svg|xml)$/.test(entry.name) && !broken(entry.text) && broken(entry.now);
      if (!problem) continue;
      name = entry.name;
      error = `${plain(entry.name)} can't be read any more: ${problem}.`;
      return cancel();
    }
    formData.set("content", JSON.stringify({ part: part.id, files: changed.map(({ name, sha, now }) => ({ name, sha, text: now })) }));
    busy = true;
    return async ({ result, update }) => {
      busy = false;
      if (result.type === "redirect") {
        sent = true;
        await update();
      } else error = result.data?.error ?? result.error?.message ?? "Sending did not work.";
    };
  }

  beforeNavigate((navigation) => {
    if (sent || !changed.length) return;
    if (navigation.type === "leave" || !confirm("Leave without sending your change?")) navigation.cancel(); // closing the tab has a question of its own
  });
</script>

<svelte:head><title>Edit {part.label} · Harmony</title></svelte:head>

<div class="scroll">
  <form class="page" method="POST" {@attach fromAction(enhance, () => send)}>
    <h1>Edit {part.label}</h1>
    <p class="lead">{part.path}<br>Your change goes to an administrator. The master project stays as it is until it is approved.</p>

    <label class="line">What do you change?<input class="field" name="title" maxlength="120" bind:value={title} required></label>
    <label class="line">Why? <small>optional</small><textarea class="field" name="note" rows="2" maxlength="5000" bind:value={note}></textarea></label>

    {#if files.length > 1}
      <div class="files" role="tablist" aria-label="Files of the part">
        {#each files as entry (entry.name)}<button type="button" role="tab" aria-selected={entry.name === name} class={[entry.name === name && "active"]} onclick={() => (name = entry.name)}><KindIcon kind={kind(entry.name)} size={13}/>{plain(entry.name)}{#if entry.now !== entry.text}<i title="Changed"></i>{/if}</button>{/each}
      </div>
    {/if}

    <div class="bar">
      <b>{decodeName(file.name)}</b>
      <span></span>
      {#if file.now !== file.text}<button type="button" class="button quiet" onclick={() => (file.now = file.text)}>Undo all</button>{/if}
      <label class="button">Replace with a file<input type="file" accept={`.${file.name.split(".").pop()}`} onchange={pick}></label>
    </div>
    <textarea class="field code" aria-label="Text of {decodeName(file.name)}" rows="26" spellcheck="false" wrap="off" bind:value={file.now}></textarea>

    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <footer><a class="button quiet" href="/?{new URLSearchParams(part.group === "object-types" ? { p: part.id, f: name } : { p: part.id })}">Cancel</a><button class="button primary" disabled={busy || !changed.length || !title.trim()}>{busy ? "Sending…" : changed.length > 1 ? `Propose ${count(changed.length, "change")}` : "Propose the change"}</button></footer>
  </form>
</div>

<style>
  .scroll { flex: 1; min-height: 0; overflow-y: auto; }
  .lead { overflow-wrap: anywhere; }
  .line { display: block; margin-bottom: 14px; font-size: 12.5px; font-weight: 600; color: #334155; }
  .line .field { margin-top: 5px; font-weight: 400; }
  small { font-size: 12px; font-weight: 400; color: #64748b; }
  .files { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 20px; }
  .files button { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border: 1px solid #e2e8f0; border-radius: 6px; background: #ffffff; font-size: 12.5px; color: #334155; cursor: pointer; }
  .files button.active { border-color: #1d4ed8; font-weight: 600; color: #1d4ed8; }
  i { width: 7px; height: 7px; border-radius: 50%; background: #ea6a1f; }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 18px 0 8px; font-size: 13px; color: #1e293b; }
  .bar span { flex: 1; }
  .bar input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .bar label:focus-within { outline: 2px solid #2563eb; outline-offset: 2px; }
  .code { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; line-height: 1.55; tab-size: 4; }
  .error { margin-top: 14px; }
  footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
</style>
