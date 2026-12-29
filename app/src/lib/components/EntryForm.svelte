<script>
  import { fromAction } from "svelte/attachments";
  import { enhance } from "$app/forms";
  import DeleteButton from "./DeleteButton.svelte";
  import Modal from "./Modal.svelte";

  // The form for a palette, link or note. entry is a copy, so closing the form leaves everything as it was.
  let { kind, entry = $bindable(), sections, categories, onclose } = $props();

  const NAMES = { palettes: "palette", links: "link", notes: "note" };
  let error = $state("");
  let saving = $state(false);

  function send({ formData }) {
    formData.set("entry", JSON.stringify(entry));
    saving = true;
    error = "";
    return async ({ result, update }) => {
      saving = false;
      if (result.type === "success") {
        await update({ reset: false });
        onclose();
      } else error = result.data?.error ?? result.error?.message ?? "Saving did not work.";
    };
  }
</script>

<Modal title={`${entry.id ? "Edit" : "New"} ${NAMES[kind]}`} {onclose}>
  <form method="POST" action="?/save" {@attach fromAction(enhance, () => send)}>
    <input type="hidden" name="kind" value={kind}>
    <input type="hidden" name="id" value={entry.id ?? ""}>

    {#if kind === "palettes"}
      <label>Name<input class="field" bind:value={entry.name} required></label>
      <label>Description <small>optional</small><input class="field" bind:value={entry.description}></label>
      <div class="pair">
        <label>Taken from <small>optional</small><input class="field" placeholder="Auto Settings" bind:value={entry.reference.name}></label>
        <label>Its address<input class="field" type="url" placeholder="https://" bind:value={entry.reference.url}></label>
      </div>
      <fieldset>
        <legend>Colours</legend>
        {#each entry.colors as color, at (color)}
          <div class="color">
            <input type="color" aria-label="Pick colour {at + 1}" bind:value={() => (/^#[0-9a-f]{6}$/i.test(color.hex) ? color.hex : "#000000"), (value) => (color.hex = value.toUpperCase())}>
            <input class="field hex" aria-label="Hex of colour {at + 1}" placeholder="#1E293B" pattern="#[0-9A-Fa-f]{'{6}'}" title="Six digits, such as #1E293B" bind:value={color.hex} required>
            <input class="field" aria-label="Name of colour {at + 1}" placeholder="Name" bind:value={color.name} required>
            <input class="field" aria-label="Use of colour {at + 1}" placeholder="Where it is used" bind:value={color.usage}>
            <button type="button" aria-label="Remove colour {at + 1}" onclick={() => entry.colors.splice(at, 1)}>✕</button>
          </div>
        {/each}
        <button type="button" class="button" onclick={() => entry.colors.push({ hex: "#3B82F6", name: "", usage: "" })}>Add colour</button>
      </fieldset>
    {:else if kind === "links"}
      <label>Name<input class="field" bind:value={entry.name} required></label>
      <label>Address<input class="field" type="url" placeholder="https://" bind:value={entry.url} required></label>
      <label>Description <small>optional</small><input class="field" bind:value={entry.description}></label>
      <label>Category<input class="field" list="categories" placeholder="Icons" bind:value={entry.category}></label>
      <datalist id="categories">{#each categories as name (name)}<option value={name}></option>{/each}</datalist>
    {:else}
      <label>Section<input class="field" list="sections" placeholder="A new name makes a new section" bind:value={entry.section} required></label>
      <datalist id="sections">{#each sections as name (name)}<option value={name}></option>{/each}</datalist>
      <label>Title<input class="field" bind:value={entry.name} required></label>
      <label>Text<textarea class="field" rows="10" bind:value={entry.text}></textarea></label>
      <p class="help">Lines that start with - become a list. **bold**, `code`, # heading and links work too.</p>
    {/if}

    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <footer>
      {#if entry.id}<DeleteButton formaction="?/remove" disabled={saving}/>{/if}
      <span></span>
      <button type="button" class="button quiet" onclick={(event) => event.currentTarget.closest("dialog").close()}>Cancel</button>
      <button class="button primary" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
    </footer>
  </form>
</Modal>

<style>
  form { display: flex; flex-direction: column; gap: 14px; padding: 18px 20px 20px; }
  label { display: block; flex: 1; font-size: 12.5px; font-weight: 600; color: #334155; }
  label .field { margin-top: 5px; font-weight: 400; }
  small { font-size: 12px; font-weight: 400; color: #64748b; }
  .pair { display: flex; gap: 12px; }
  fieldset { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin: 0; padding: 0; border: none; }
  legend { padding: 0 0 8px; font-size: 12.5px; font-weight: 600; color: #334155; }
  .color { display: grid; grid-template-columns: 36px 92px 1fr 1.3fr 28px; gap: 8px; width: 100%; }
  .color input[type="color"] { width: 36px; height: 32px; padding: 2px; border: 1px solid #cbd5e1; border-radius: 6px; background: #ffffff; cursor: pointer; }
  .hex { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; }
  .color button { border: none; border-radius: 6px; background: none; font-size: 12px; color: #64748b; cursor: pointer; }
  .color button:hover { background: #fee2e2; color: #991b1b; }
  .help { margin: -6px 0 0; font-size: 12px; color: #64748b; }
  footer { display: flex; align-items: center; gap: 8px; }
  footer span { flex: 1; }
  @media (max-width: 560px) { .pair { flex-direction: column; } .color { grid-template-columns: 36px 1fr 28px; } }
</style>
