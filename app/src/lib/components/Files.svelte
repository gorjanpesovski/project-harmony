<script>
  import { decodeName, size } from "$lib/format.js";

  let { files } = $props();

  let onlyChanged = $state(true);
  let changed = $derived(files.filter((file) => file.state !== "same"));
  let shown = $derived(onlyChanged && changed.length ? changed : files);

  const STATES = { added: "Added", removed: "Removed", changed: "Changed" };

  function openByDefault(index) {
    return index < 4;
  }
</script>

{#if changed.length && changed.length < files.length}
  <label class="filter"><input type="checkbox" bind:checked={onlyChanged}> Only changed files ({changed.length} of {files.length})</label>
{/if}

{#each shown as file, index (file.name)}
  <details class="card" open={openByDefault(index)}>
    <summary>
      <span class="file">{decodeName(file.name)}</span>
      {#if STATES[file.state]}<span class={["tag", file.state]}>{STATES[file.state]}</span>{/if}
      {#if file.state === "changed" && !file.note}<span class="lines"><b class="plus">+{file.added}</b> <b class="minus">−{file.removed}</b></span>{/if}
      <span class="size">{size(file.size)}</span>
    </summary>
    {#if file.note}
      <p class="note">{file.note}</p>
    {:else}
      <div class="code">
        <table>
          <tbody>
            {#each file.rows as row, at (at)}
              {#if row.kind === "gap"}
                <tr class="gap"><td colspan="3">{row.text}</td></tr>
              {:else}
                <tr class={row.kind}><td class="number">{row.old ?? ""}</td><td class="number">{row.new ?? ""}</td><td class="text">{row.text}</td></tr>
              {/if}
            {/each}
          </tbody>
        </table>
      </div>
      {#if file.truncated}<p class="note">{file.truncated.toLocaleString("en-GB")} more lines are not shown.</p>{/if}
    {/if}
  </details>
{/each}

<style>
  .filter { display: inline-flex; align-items: center; gap: 8px; margin-bottom: 12px; font-size: 12.5px; color: #475569; cursor: pointer; }
  details { margin-bottom: 12px; overflow: hidden; }
  summary { display: flex; align-items: center; gap: 10px; padding: 9px 14px; font-size: 13px; cursor: pointer; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  summary::before { content: "▸"; flex: none; font-size: 10px; color: #94a3b8; }
  details[open] > summary::before { content: "▾"; }
  summary:hover { background: #f8fafc; }
  .file { min-width: 0; overflow-wrap: anywhere; font-weight: 600; color: #1e293b; }
  .size { margin-left: auto; flex: none; font-size: 11.5px; color: #64748b; }
  .lines { flex: none; font-size: 12px; font-variant-numeric: tabular-nums; }
  .plus { font-weight: 600; color: #15803d; }
  .minus { font-weight: 600; color: #b91c1c; }
  .tag { flex: none; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .tag.added { background: #dcfce7; color: #166534; }
  .tag.removed { background: #fee2e2; color: #991b1b; }
  .tag.changed { background: #ffedd5; color: #9a3412; }
  .code { max-height: 620px; overflow: auto; border-top: 1px solid #e2e8f0; }
  table { width: 100%; border-collapse: collapse; font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12px; line-height: 1.55; }
  td { padding: 0; vertical-align: top; }
  .number { width: 1%; min-width: 40px; padding: 0 8px; text-align: right; color: #94a3b8; user-select: none; }
  .text { padding: 0 14px 0 8px; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; color: #1e293b; }
  tr.add { background: #f0fdf4; }
  tr.add .text { box-shadow: inset 3px 0 0 #22c55e; }
  tr.del { background: #fef2f2; }
  tr.del .text { box-shadow: inset 3px 0 0 #ef4444; }
  .gap td { padding: 3px 14px; background: #f8fafc; color: #64748b; }
  .note { margin: 0; padding: 12px 14px; border-top: 1px solid #e2e8f0; font-size: 12.5px; color: #64748b; }
</style>
