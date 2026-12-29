<script>
  import { fromAction } from "svelte/attachments";
  import { enhance } from "$app/forms";
  import { size } from "$lib/format.js";
  import Code from "$lib/components/Code.svelte";
  import DeleteButton from "$lib/components/DeleteButton.svelte";
  import Split from "$lib/components/Split.svelte";

  let { data, form } = $props();

  let editing = $state(false);
  let text = $state("");

  const language = (name) => (/\.(js|mjs|ts|json|css)$/.test(name) ? "js" : /\.(svg|xml|html)$/.test(name) ? "xml" : "");

  function edit() {
    text = data.file.text;
    editing = true;
  }

  function save() {
    return async ({ result, update }) => {
      await update({ reset: false });
      if (result.type === "success") editing = false;
    };
  }
</script>

<svelte:head><title>{data.skill.name} · Harmony</title></svelte:head>

<Split>
  {#snippet side()}
    <a class="back" href="/toolkit#skills">← Toolkit</a>
    <nav aria-label="Files of the skill">
      {#each data.skill.files as file (file.name)}
        <a class={[file.name === data.file.name && "active"]} href="?f={encodeURIComponent(file.name)}" onclick={() => (editing = false)}><span>{file.name}</span><small>{size(file.size)}</small></a>
      {/each}
    </nav>
  {/snippet}

  <div class="head">
    <h1>{data.skill.name}</h1>
    <a class="button" href="/toolkit/skills/{data.skill.id}/download" download>Download zip</a>
    <form method="POST" action="?/remove" {@attach fromAction(enhance, () => undefined)}><DeleteButton/></form>
  </div>
  <p class="description">{data.skill.description}</p>

  {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
  {#if editing}
    <form class="editor" method="POST" action="?/edit" {@attach fromAction(enhance, () => save)}>
      <textarea class="field" name="text" aria-label="SKILL.md" rows="28" spellcheck="false" bind:value={text}></textarea>
      <div><button type="button" class="button quiet" onclick={() => (editing = false)}>Cancel</button><button class="button primary">Save</button></div>
    </form>
  {:else}
    <div class="file"><b>{data.file.name}</b>{#if data.file.name === "SKILL.md"}<button type="button" class="button quiet" onclick={edit}>Edit</button>{/if}</div>
    {#if data.file.text === null}<p class="empty card">This file has no text to show.</p>
    {:else}{#key data.file.name}<Code text={data.file.text} language={language(data.file.name)}/>{/key}{/if}
  {/if}
</Split>

<style>
  .back { flex: none; padding: 14px 16px; border-bottom: 1px solid #e2e8f0; font-size: 13px; font-weight: 600; color: #1d4ed8; text-decoration: none; }
  nav { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 6px; }
  nav a { display: flex; align-items: baseline; gap: 8px; padding: 6px 10px; border-radius: 6px; font-size: 13px; color: #334155; text-decoration: none; }
  nav a:hover { background: #f1f5f9; }
  nav a.active { background: #e2eaf6; font-weight: 600; color: #1d4ed8; }
  nav span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  small { flex: none; font-size: 11px; font-weight: 400; color: #64748b; }
  .head { display: flex; align-items: center; gap: 8px; }
  h1 { flex: 1; min-width: 0; font-size: 19px; overflow-wrap: anywhere; }
  .description { max-width: 90ch; margin: 8px 0 20px; font-size: 13px; line-height: 1.55; color: #475569; }
  .file { display: flex; align-items: center; justify-content: space-between; min-height: 30px; margin-bottom: 8px; font-size: 13px; }
  .file b { font-weight: 600; color: #1e293b; }
  .editor textarea { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; line-height: 1.6; }
  .editor div { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; }
</style>
