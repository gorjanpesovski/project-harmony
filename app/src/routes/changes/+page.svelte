<script>
  import { fromAction } from "svelte/attachments";
  import { SvelteSet } from "svelte/reactivity";
  import { enhance } from "$app/forms";
  import { goto, invalidateAll } from "$app/navigation";
  import { GROUPS } from "$lib/scope.js";
  import { SIZES, nextVersion } from "$lib/version.js";
  import Files from "$lib/components/Files.svelte";
  import Split from "$lib/components/Split.svelte";

  let { data, form } = $props();

  const STATES = { added: "New", changed: "Changed", removed: "Removed" };
  let changes = $derived(data.master.parts.filter((part) => part.state !== "same"));
  let groups = $derived(GROUPS.map((group) => ({ ...group, parts: changes.filter((part) => part.group === group.id) })).filter((group) => group.parts.length));
  let left = new SvelteSet(); // parts taken out of the next version
  let picked = $derived(changes.filter((part) => !left.has(part.id)));
  let current = $derived(changes.find((part) => part.id === data.id));
  let title = $state("");
  let body = $state("");
  let size = $state("patch");
  let saving = $state(false);
  let next = $derived(nextVersion(data.master.version, size));

  function toggle(parts, on) {
    for (const part of parts) on ? left.delete(part.id) : left.add(part.id);
  }

  function save() {
    saving = true;
    return async ({ result, update }) => {
      await update({ reset: false });
      if (result.type === "success") {
        title = body = "";
        size = "patch";
        left.clear();
        await goto("/changes");
      }
      await invalidateAll();
      saving = false;
    };
  }
</script>

<Split>
  {#snippet side()}
    <div class="list">
      {#each groups as group (group.id)}
        <label class="group"><input type="checkbox" checked={group.parts.every((part) => !left.has(part.id))} onchange={(event) => toggle(group.parts, event.currentTarget.checked)}>{group.name}<em>{group.parts.length}</em></label>
        {#each group.parts as part (part.id)}
          <div class={["row", part.id === data.id && "active"]}>
            <input type="checkbox" aria-label="Include {part.name}" checked={!left.has(part.id)} onchange={(event) => toggle([part], event.currentTarget.checked)}>
            <a href="/changes?c={encodeURIComponent(part.id)}" data-sveltekit-noscroll title={part.path}><span>{part.label}</span><small>{part.folder}</small></a>
            <b class={part.state}>{STATES[part.state]}</b>
          </div>
        {/each}
      {:else}<p class="empty">The master project matches {data.master.version}.</p>{/each}
    </div>
    {#if changes.length}
      <form method="POST" action="?/save" {@attach fromAction(enhance, () => save)}>
        {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
        <input class="field" name="title" placeholder="What changed?" aria-label="What changed?" maxlength="120" bind:value={title} required>
        <textarea class="field" name="body" rows="2" placeholder="Details (optional)" aria-label="Details" bind:value={body}></textarea>
        {#if data.master.version}
          <div class="size">
            {#each SIZES as { id, name } (id)}<label title={nextVersion(data.master.version, id)}><input type="radio" name="size" value={id} bind:group={size}> {name}</label>{/each}
          </div>
        {/if}
        <input type="hidden" name="selected" value={JSON.stringify(picked.map(({ id, hash }) => ({ id, hash })))}>
        <button class="button primary" disabled={saving || !picked.length || !title.trim()}>{saving ? "Saving…" : `Save ${next} (${picked.length} of ${changes.length})`}</button>
      </form>
    {/if}
  {/snippet}

  {#if data.detail && current}
    <div class="head"><h1>{current.label}</h1>{#if current.state !== "removed"}<a class="button quiet" href="/?p={encodeURIComponent(current.id)}">Open part</a>{/if}</div>
    <p class="path">{current.path}</p>
    {#key data.id}<Files files={data.detail.files}/>{/key}
  {:else}
    <p class="empty">{form?.saved ? `Saved as ${form.saved}.` : changes.length ? "Pick a part to see what changed." : "Nothing to save. Changes you make to the master project in atvise appear here."}</p>
  {/if}
</Split>

<style>
  .list { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 6px 16px; }
  .group { display: flex; align-items: center; gap: 9px; padding: 9px 8px; font-size: 12.5px; font-weight: 600; color: #1e293b; cursor: pointer; }
  .group em { margin-left: auto; font-size: 11.5px; font-style: normal; font-weight: 500; color: #64748b; }
  .row { display: flex; align-items: center; gap: 9px; padding: 0 8px; border-radius: 6px; }
  .row:hover { background: #f1f5f9; }
  .row.active { background: #e2eaf6; }
  .row a { display: flex; flex: 1; flex-direction: column; min-width: 0; padding: 6px 0; font-size: 13px; overflow-wrap: anywhere; color: #1e293b; text-decoration: none; }
  small { font-size: 11px; color: #64748b; }
  b { flex: none; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  b.added { background: #dcfce7; color: #166534; }
  b.changed { background: #ffedd5; color: #9a3412; }
  b.removed { background: #fee2e2; color: #991b1b; }
  form { display: flex; flex: none; flex-direction: column; gap: 8px; padding: 12px; border-top: 1px solid #e2e8f0; background: #f8fafc; }
  .size { display: flex; gap: 18px; font-size: 12.5px; color: #334155; }
  .size label { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .size input { margin: 0; accent-color: #2563eb; }
  .head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  h1 { font-size: 19px; overflow-wrap: anywhere; }
  .path { margin: 4px 0 16px; font-size: 12.5px; overflow-wrap: anywhere; color: #64748b; }
</style>
