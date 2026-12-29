<script>
  import { untrack } from "svelte";
  import { fromAction } from "svelte/attachments";
  import { enhance } from "$app/forms";
  import { count } from "$lib/format.js";
  import Modal from "./Modal.svelte";

  // Three ways to add a Claude skill: from this computer, from files, or written here.
  let { installed, onclose } = $props();

  let way = $state(untrack(() => (installed.length ? "installed" : "files")));
  let error = $state("");
  let saving = $state(false);
  let picked = $state.raw([]);

  const WAYS = [["installed", "From this computer"], ["files", "Folder or zip"], ["write", "Write a new one"]];
  const STATES = { new: "Add", changed: "Update", same: "Added" };

  function pick(event) {
    picked = [...event.currentTarget.files];
  }

  function send({ formData }) {
    saving = true;
    error = "";
    // A form does not say which folder a file was in, so the path goes along with it.
    if (way === "files") for (const file of picked) {
      formData.append("file", file);
      formData.append("path", file.webkitRelativePath || file.name);
    }
    return async ({ result, update }) => {
      saving = false;
      if (result.type === "success") {
        await update({ reset: false });
        if (way !== "installed") onclose();
      } else error = result.data?.error ?? result.error?.message ?? "Adding did not work.";
    };
  }
</script>

<Modal title="Add a Claude skill" {onclose}>
  <div class="ways" role="tablist">
    {#each WAYS as [id, name] (id)}<button type="button" role="tab" aria-selected={way === id} class={[way === id && "active"]} onclick={() => { way = id; error = ""; }}>{name}</button>{/each}
  </div>

  {#if way === "installed"}
    <div class="body">
      <p class="help">Skills that Claude Code has on this computer. Adding makes a copy, the original stays where it is.</p>
      {#each installed as item (item.id)}
        <form class="row" method="POST" action="?/installed" {@attach fromAction(enhance, () => send)}>
          <input type="hidden" name="id" value={item.id}>
          <span><b>{item.name}</b><span class="description">{item.description}</span></span>
          <button class="button" disabled={saving || item.state === "same"} title={item.state === "changed" ? "The skill on this computer is different from the one here" : undefined}>{STATES[item.state]}</button>
        </form>
      {:else}<p class="empty">There are no skills in the .claude folder of this computer.</p>{/each}
      {#if error}<p class="error" role="alert">{error}</p>{/if}
    </div>
  {:else if way === "files"}
    <form class="body" method="POST" action="?/upload" enctype="multipart/form-data" {@attach fromAction(enhance, () => send)}>
      <p class="help">A skill is a folder with a SKILL.md. Choose the folder, a .zip or .skill file, or only the SKILL.md. A skill with the same name is replaced.</p>
      <div class="choose">
        <label class="button">Choose folder<input type="file" webkitdirectory multiple onchange={pick}></label>
        <label class="button">Choose file<input type="file" accept=".zip,.skill,.md" onchange={pick}></label>
        <span>{!picked.length ? "Nothing chosen yet" : picked.length === 1 ? picked[0].name : `${picked[0].webkitRelativePath.split("/")[0]}, ${count(picked.length, "file")}`}</span>
      </div>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <footer><button class="button primary" disabled={saving || !picked.length}>{saving ? "Adding…" : "Add skill"}</button></footer>
    </form>
  {:else}
    <form class="body" method="POST" action="?/write" {@attach fromAction(enhance, () => send)}>
      <label>Name<input class="field" name="name" placeholder="atvise-popup" required></label>
      <label>When should Claude use it?<textarea class="field" name="description" rows="2" placeholder="Use when making a popup display for atvise." required></textarea></label>
      <label>Instructions<textarea class="field" name="body" rows="11" required></textarea></label>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <footer><button class="button primary" disabled={saving}>{saving ? "Adding…" : "Add skill"}</button></footer>
    </form>
  {/if}
</Modal>

<style>
  .ways { display: flex; gap: 4px; padding: 8px 20px 0; border-bottom: 1px solid #e2e8f0; }
  .ways button { margin-bottom: -1px; padding: 8px 10px; border: none; border-bottom: 2px solid transparent; background: none; font-size: 13px; font-weight: 600; color: #475569; cursor: pointer; }
  .ways button.active { border-color: #1d4ed8; color: #1d4ed8; }
  .body { display: flex; flex-direction: column; gap: 14px; padding: 16px 20px 20px; }
  .help { margin: 0; font-size: 12.5px; line-height: 1.5; color: #475569; }
  .row { display: flex; align-items: center; gap: 16px; padding-top: 12px; border-top: 1px solid #f1f5f9; }
  .row > span { flex: 1; min-width: 0; font-size: 13px; }
  .row b { display: block; font-weight: 600; color: #1e293b; }
  .description { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; margin-top: 2px; font-size: 12.5px; line-height: 1.45; color: #64748b; }
  .choose { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12.5px; color: #475569; }
  .choose input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .choose label:focus-within { outline: 2px solid #2563eb; outline-offset: 2px; }
  .body > label { font-size: 12.5px; font-weight: 600; color: #334155; }
  .body > label .field { margin-top: 5px; font-weight: 400; }
  footer { display: flex; justify-content: flex-end; }
  .empty { padding: 20px 0; }
</style>
