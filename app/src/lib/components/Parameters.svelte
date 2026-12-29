<script>
  let { parameters, kind } = $props();

  let groups = $derived([...Map.groupBy(parameters, (entry) => entry.group)]);
  const COLOUR = /^#[0-9a-f]{3,8}$/i;
</script>

{#if parameters.length}
  <div class="card">
    <table>
      <thead><tr><th>Name</th><th>Type</th><th>{kind === "display" ? "Default" : "Value"}</th><th>Description</th></tr></thead>
      {#each groups as [group, entries] (group)}
        <tbody>
          {#if groups.length > 1 || group}<tr class="group"><th colspan="4">{group || "No group"}</th></tr>{/if}
          {#each entries as entry, index (index)}
            <tr>
              <td class="name">{entry.name}{#if entry.required}<b>required</b>{/if}</td>
              <td>{entry.type}</td>
              <td class="value">{#if COLOUR.test(entry.value)}<i style="background: {entry.value}"></i>{/if}{entry.value || "–"}</td>
              <td>{entry.description}{#if entry.options}<small>Options: {entry.options.split(";").join(", ")}</small>{/if}{#if entry.substitute}<small>Used as {entry.substitute}</small>{/if}</td>
            </tr>
          {/each}
        </tbody>
      {/each}
    </table>
  </div>
{:else}
  <p class="empty card">This {kind === "display" ? "display" : "script"} has no parameters.</p>
{/if}

<style>
  .card { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; line-height: 1.45; }
  th, td { padding: 8px 14px; text-align: left; vertical-align: top; }
  thead th { font-size: 12px; font-weight: 600; color: #64748b; }
  td { border-top: 1px solid #f1f5f9; color: #475569; }
  .group th { padding: 9px 14px; border-top: 1px solid #e2e8f0; background: #f8fafc; font-size: 12.5px; font-weight: 600; color: #1e293b; }
  .name { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; color: #1e293b; }
  .name b { margin-left: 8px; padding: 1px 6px; border-radius: 999px; background: #ffedd5; font-family: 'IBM Plex Sans', 'Segoe UI', sans-serif; font-size: 11px; font-weight: 600; color: #9a3412; }
  .value { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; overflow-wrap: anywhere; }
  i { display: inline-block; width: 12px; height: 12px; margin-right: 6px; border: 1px solid #cbd5e1; border-radius: 3px; vertical-align: -2px; }
  small { display: block; margin-top: 2px; font-size: 12px; color: #64748b; }
</style>
