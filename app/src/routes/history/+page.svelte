<script>
  import { count, decodeName, moment } from "$lib/format.js";
  import { GROUPS, friendly } from "$lib/scope.js";

  let { data } = $props();

  const grouped = (ids) => GROUPS.map((group) => ({ ...group, ids: ids.filter((id) => id.startsWith(`${group.id}/`)) })).filter((group) => group.ids.length);
  const href = (version, id) => `/?${new URLSearchParams({ p: id, tab: "versions", from: version.previous, to: version.ref })}`;
</script>

<div class="scroll">
  <div class="page">
    <h1>History</h1>
    <p class="lead">Every version of the master project. Open one and pick a part to see what changed in it.</p>
    {#each data.versions as version, index (version.ref)}
      <details class="card" open={index === 0}>
        <summary>
          <span class={["number", index === 0 && "current"]}>{version.name}</span>
          <span class="what"><b>{version.title}</b>{#if version.body}<span>{version.body}</span>{/if}</span>
          <span class="who">{index === 0 ? "Current version" : ""}<br>{moment(version.date)}, {version.author}</span>
        </summary>
        <div class="changed">
          <p>{count(version.changed.length, "part")} {version.previous === "none" ? "to start with" : "changed"}</p>
          {#each grouped(version.changed) as group (group.id)}
            <h2>{group.name}</h2>
            <ul>{#each group.ids as id (id)}<li><a href={href(version, id)}>{friendly(decodeName(id.slice(group.id.length + 1)))}</a></li>{/each}</ul>
          {/each}
        </div>
      </details>
    {:else}<p class="empty card">No version is saved yet.</p>{/each}
  </div>
</div>

<style>
  .scroll { flex: 1; overflow-y: auto; }
  details { margin-bottom: 12px; }
  summary { display: flex; gap: 16px; padding: 14px 18px; cursor: pointer; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  summary:hover { background: #f8fafc; }
  .number { flex: none; align-self: flex-start; min-width: 46px; padding: 2px 8px; border-radius: 5px; background: #e2eaf6; font-size: 12.5px; font-weight: 600; text-align: center; color: #1d4ed8; }
  .number.current { background: #0c447c; color: #ffffff; }
  .what { display: flex; flex: 1; flex-direction: column; gap: 3px; min-width: 0; font-size: 14px; }
  .what b { font-weight: 600; color: #1e293b; }
  .what span { font-size: 12.5px; line-height: 1.5; white-space: pre-line; color: #475569; }
  .who { flex: none; font-size: 12px; line-height: 1.5; text-align: right; color: #64748b; }
  .changed { padding: 12px 18px 18px 80px; border-top: 1px solid #f1f5f9; }
  .changed p { margin: 0; font-size: 12px; color: #64748b; }
  h2 { margin: 14px 0 6px; font-family: inherit; font-size: 12.5px; letter-spacing: 0; }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 3px 20px; margin: 0; padding: 0; list-style: none; }
  a { overflow-wrap: anywhere; font-size: 12.5px; color: #1d4ed8; text-decoration: none; }
  a:hover { text-decoration: underline; }
</style>
