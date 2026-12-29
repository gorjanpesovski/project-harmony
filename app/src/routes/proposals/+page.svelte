<script>
  import { fromAction } from "svelte/attachments";
  import { enhance } from "$app/forms";
  import { count, decodeName, moment } from "$lib/format.js";
  import { groupName } from "$lib/scope.js";
  import Files from "$lib/components/Files.svelte";
  import FileView from "$lib/components/FileView.svelte";
  import Gallery from "$lib/components/Gallery.svelte";
  import KindIcon, { kindOf } from "$lib/components/KindIcon.svelte";
  import Split from "$lib/components/Split.svelte";

  let { data, form } = $props();

  const STATES = { open: "Waiting", approved: "Approved", declined: "Declined", withdrawn: "Withdrawn" };
  let shown = $derived(data.shown);
  let open = $derived(data.list.filter((entry) => entry.state === "open"));
  let decided = $derived(data.list.filter((entry) => entry.state !== "open"));
  let admin = $derived(data.user.role === "admin");
  let part = $derived(shown?.parts.find((entry) => entry.id === data.part));
  let unsaved = $derived(shown?.state === "approved" && data.master.parts.some((entry) => entry.state !== "same" && shown.parts.some(({ id, hash }) => id === entry.id && hash === entry.hash)));
  let target = $derived(shown?.change ? shown.parts[0] : null); // the part that a change is about
  let busy = $state(false);

  const link = (extra = {}) => `/proposals?${new URLSearchParams({ id: shown.id, ...extra })}`;
  const image = (part, file, picture, before = false) => `/proposals/file?${new URLSearchParams({ id: shown.id, p: part, f: file, ...(picture && { picture: 1 }), ...(before && { before: 1 }) })}`;

  let sections = $derived((shown?.parts ?? []).map((entry) => ({
    ...entry,
    items: entry.files.filter((name) => name !== "nodes.json").map((name) => ({
      href: link({ p: entry.id, f: name }), name: decodeName(name.replace(/\.[^.]+$/, "")), kind: kindOf(entry, name), image: name.endsWith(".svg") ? image(entry.id, name, true) : null
    }))
  })));

  function send() {
    busy = true;
    return async ({ update }) => {
      await update();
      busy = false;
    };
  }
</script>

<svelte:head><title>Proposals · Harmony</title></svelte:head>

{#snippet row(entry)}
  <a class={["row", entry.id === shown?.id && "active"]} href="/proposals?id={entry.id}">
    <span>{entry.title}<small>{entry.change ? "Change" : "New"} · {entry.by.name}, {moment(entry.date)}</small></span>
    <b class={entry.state}>{STATES[entry.state]}</b>
  </a>
{/snippet}

<Split>
  {#snippet side()}
    <div class="new"><a class="button primary" href="/proposals/new">Add a part</a></div>
    <div class="list">
      {#each open as entry (entry.id)}{@render row(entry)}{/each}
      {#if decided.length}<h2>Decided</h2>{#each decided as entry (entry.id)}{@render row(entry)}{/each}{/if}
      {#if !data.list.length}<p class="empty">No proposals yet.</p>{/if}
    </div>
  {/snippet}

  {#if shown}
    <div class="head"><h1>{shown.title}</h1><b class={shown.state}>{STATES[shown.state]}</b></div>
    <p class="who">{shown.by.name}, {moment(shown.date)} · {shown.change ? "change to a part" : count(shown.parts.length, "new part")}</p>
    {#if shown.note}<p class="note">{shown.note}</p>{/if}

    {#if shown.state !== "open"}
      <div class={["decision", shown.state]}>
        <p><strong>{STATES[shown.state]}</strong> by {shown.decided.name}, {moment(shown.decided.date)}</p>
        {#if shown.answer}<p class="answer">{shown.answer}</p>{/if}
        {#if unsaved}<p class="answer">In the master project now, but not in a version yet. <a href="/changes">Save it in Changes</a></p>{/if}
      </div>
    {:else}
      {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
      {#if shown.taken.length}
        <div class="remark"><p><strong>Can't be approved.</strong> The master project already has:</p><ul>{#each shown.taken as path (path)}<li class="mono">{path}</li>{/each}</ul></div>
      {/if}
      {#if shown.outdated.length}
        <div class="remark"><p><strong>Can't be approved.</strong> The master project has a newer version of this part than the one that was changed. Decline this and ask for the change again.</p></div>
      {/if}
      {#if shown.remarks.missing.length}
        <div class="remark"><p><strong>Links to parts the master project does not have.</strong> They stay empty until those are added.</p>
          <ul>{#each shown.remarks.missing as { address, parts } (address)}<li><span class="mono">{address}</span> in {parts.join(", ")}</li>{/each}</ul></div>
      {/if}
      {#if shown.remarks.site.length}
        <div class="remark"><p><strong>Fixed addresses of one site.</strong> The master project should not have these.</p>
          <ul>{#each shown.remarks.site as { address, parts } (address)}<li><span class="mono">{address}</span> in {parts.join(", ")}</li>{/each}</ul></div>
      {/if}
      {#if shown.remarks.left.length}
        <div class="remark"><p><strong>Connections that were left out,</strong> because the master project does not have the other end.</p>
          <ul>{#each shown.remarks.left as address (address)}<li class="mono">{address}</li>{/each}</ul></div>
      {/if}

      {#if admin || shown.by.id === data.user.id}
        <form class="card decide" method="POST" {@attach fromAction(enhance, () => send)}>
          <input type="hidden" name="id" value={shown.id}>
          {#if admin}
            <input class="field" name="answer" aria-label="Answer" placeholder="Answer (optional)" maxlength="1000">
            <button class="button primary" formaction="?/approve" disabled={busy || shown.taken.length > 0 || shown.outdated.length > 0}>{busy ? "Working…" : "Approve"}</button>
            <button class="button" formaction="?/decline" disabled={busy}>Decline</button>
          {:else}<p>Waiting for an administrator.</p>{/if}
          {#if shown.by.id === data.user.id}<button class="button quiet" formaction="?/withdraw" disabled={busy}>Withdraw</button>{/if}
        </form>
      {/if}
    {/if}

    {#if target}
      <h2 class="part"><KindIcon kind={kindOf(target)}/><a href="/?p={encodeURIComponent(target.id)}">{target.label}</a></h2>
      <p class="path">{groupName(target.group)} · {target.path}</p>
      {#each shown.differences.filter((file) => file.name.endsWith(".svg")) as file (file.name)}
        <div class="pair">
          <figure class="card"><figcaption>{decodeName(file.name.replace(/\.svg$/, ""))} before</figcaption><img src={image(target.id, file.name, true, true)} alt="Before the change"></figure>
          <figure class="card"><figcaption>{decodeName(file.name.replace(/\.svg$/, ""))} after</figcaption><img src={image(target.id, file.name, true)} alt="After the change"></figure>
        </div>
      {/each}
      {#key shown.id}<Files files={shown.differences}/>{/key}
    {:else if part && data.file}
      {#if !data.alone}<p class="back"><a href={link()}>← All parts of this proposal</a></p>{/if}
      <h2 class="part"><KindIcon kind={kindOf(part, part.group === "object-types" ? data.file.name : null)}/>{part.label}{#if part.group === "object-types"}&nbsp;/ {decodeName(data.file.name.replace(/\.[^.]+$/, ""))}{/if}</h2>
      <p class="path">{part.path}</p>
      {#key `${shown.id}|${part.id}|${data.file.name}`}<FileView file={data.file} image={(picture) => image(part.id, data.file.name, picture)}/>{/key}
    {:else}
      {#each sections as entry (entry.id)}
        <h2 class="part"><KindIcon kind={kindOf(entry)}/>{entry.label}</h2>
        <p class="path">{groupName(entry.group)} · {entry.path}</p>
        {#if entry.items.length}<Gallery items={entry.items}/>{:else}<p class="path">Only nodes, no displays or scripts.</p>{/if}
      {/each}
    {/if}
  {:else}
    <div class="empty">{open.length ? "Pick a proposal to see what is in it." : "Nothing is waiting. Anyone who can sign in can add a part or edit one, and an administrator decides if it gets into the master project."}</div>
  {/if}
</Split>

<style>
  .new { padding: 12px; border-bottom: 1px solid #e2e8f0; }
  .new .button { width: 100%; }
  .list { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 6px 16px; }
  .list h2 { padding: 16px 8px 6px; font-family: inherit; font-size: 12.5px; letter-spacing: 0; color: #475569; }
  .row { display: flex; align-items: center; gap: 9px; padding: 7px 8px; border-radius: 6px; font-size: 13px; color: #1e293b; text-decoration: none; }
  .row:hover { background: #f1f5f9; }
  .row.active { background: #e2eaf6; }
  .row > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  small { display: block; margin-top: 2px; font-size: 11.5px; color: #64748b; }
  b { flex: none; padding: 2px 8px; border-radius: 999px; background: #e2e8f0; font-size: 11px; font-weight: 600; color: #334155; }
  b.open { background: #ffedd5; color: #9a3412; }
  b.approved { background: #dcfce7; color: #166534; }
  b.declined { background: #fee2e2; color: #991b1b; }
  .head { display: flex; align-items: center; gap: 10px; }
  h1 { font-size: 19px; overflow-wrap: anywhere; }
  .who { margin: 5px 0 0; font-size: 12.5px; color: #64748b; }
  .note { max-width: 75ch; margin: 14px 0 0; font-size: 13.5px; line-height: 1.55; white-space: pre-line; overflow-wrap: anywhere; color: #334155; }
  .error { margin-top: 14px; }
  .decision, .remark { margin-top: 14px; padding: 10px 14px; border-radius: 6px; background: #f1f5f9; font-size: 12.5px; line-height: 1.5; color: #334155; }
  .decision { background: #e2e8f0; }
  .decision.approved { background: #dcfce7; color: #166534; }
  .decision.declined { background: #fee2e2; color: #991b1b; }
  .decision p, .remark p { margin: 0; }
  .decision .answer { margin-top: 4px; white-space: pre-line; overflow-wrap: anywhere; }
  .decision a { font-weight: 600; color: inherit; }
  .remark { background: #fffbeb; color: #92400e; }
  .remark ul { max-height: 180px; margin: 6px 0 0; padding-left: 18px; overflow-y: auto; }
  .mono { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12px; overflow-wrap: anywhere; }
  .decide { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 16px; padding: 12px; }
  .decide .field { flex: 1 1 240px; }
  .decide p { flex: 1; margin: 0; font-size: 13px; color: #475569; }
  .back { margin: 22px 0 0; font-size: 12.5px; }
  .back a { font-weight: 600; color: #1d4ed8; text-decoration: none; }
  .part { display: flex; align-items: center; gap: 8px; margin-top: 26px; font-size: 15.5px; overflow-wrap: anywhere; }
  .back + .part { margin-top: 12px; }
  .part a { color: inherit; }
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin-bottom: 14px; }
  figure { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; margin: 0; padding: 12px 16px 18px; }
  figcaption { align-self: flex-start; font-size: 12px; font-weight: 600; color: #64748b; }
  figure img { max-width: 100%; max-height: 320px; margin: auto; }
  .path { margin: 4px 0 14px; font-size: 12.5px; overflow-wrap: anywhere; color: #64748b; }
</style>
