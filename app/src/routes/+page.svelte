<script>
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { count, day, decodeName, moment, size } from "$lib/format.js";
  import { GROUPS, groupName } from "$lib/scope.js";
  import Code from "$lib/components/Code.svelte";
  import KindIcon from "$lib/components/KindIcon.svelte";
  import Folder from "$lib/components/Folder.svelte";
  import Gallery from "$lib/components/Gallery.svelte";
  import Files from "$lib/components/Files.svelte";
  import Parameters from "$lib/components/Parameters.svelte";
  import PartTree from "$lib/components/PartTree.svelte";
  import Split from "$lib/components/Split.svelte";

  let { data } = $props();

  let choosing = $state(false); // picking what to download, in the tree
  const ICONS = { "object-types": "type", library: "display", scripts: "script" };

  let parts = $derived(data.master.parts.filter((item) => item.state !== "removed"));
  let folder = $derived(page.url.searchParams.get("d"));
  let part = $derived(data.part);
  let file = $derived(part?.file ?? null);
  let entry = $derived(part ? data.master.parts.find((item) => item.id === part.id) : null);
  let label = $derived(entry?.label ?? (part ? decodeName(part.id.split("/")[1]) : ""));
  let inner = $derived(file && part.nodes ? decodeName(file.name.replace(/\.[^.]+$/, "")) : "");
  let displays = $derived(part?.nodes ? part.files.filter((name) => name.endsWith(".svg")) : []);
  let editable = $derived(part?.ref === "now" && (file ? file.kind !== "binary" : part.files.some((name) => /\.(svg|xml|js|css|html)$/.test(name))));
  let latest = $derived(data.master.versions[0]);

  let tabs = $derived.by(() => {
    if (!part) return [];
    const list = [];
    if (file?.kind === "display") list.push(["picture", "Picture"]);
    if (file?.code) list.push(["code", "Code"]);
    if (file?.kind === "display") list.push(["source", "SVG"]);
    if (file?.kind === "script") list.push(["source", "XML"]);
    if (file?.kind === "text") list.push(["source", "Code"]);
    if (file?.kind === "binary") list.push(["picture", "File"]);
    if (file?.kind === "display" || file?.kind === "script") list.push(["parameters", `Parameters (${file.parameters.length})`]);
    if (!file && part.nodes) list.push(["displays", `Displays (${displays.length})`], ["nodes", `Nodes and values (${part.nodes.length})`]);
    list.push(["versions", "Versions"]);
    return list;
  });
  let wanted = $derived(page.url.searchParams.get("tab"));
  let tab = $derived(tabs.some(([id]) => id === wanted) ? wanted : tabs[0]?.[0]);

  function link(changes) {
    const url = new URLSearchParams(page.url.searchParams);
    for (const [key, value] of Object.entries(changes)) value === null ? url.delete(key) : url.set(key, value);
    return `/?${url}`;
  }

  const raw = (name, extra = {}) => `/file?${new URLSearchParams({ p: part.id, f: name, v: part.ref, ...extra })}`;
  const language = (name) => (/\.(svg|xml|html)$/.test(name) ? "xml" : /\.(js|json|css)$/.test(name) ? "js" : "");
  const shown = (value) => (value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value));
  const pick = (key) => (event) => goto(link({ [key]: event.currentTarget.value, tab }), { noScroll: true, keepFocus: true });
</script>

<Split>
  {#snippet side()}<PartTree {parts} bind:choosing/>{/snippet}

  {#if part}
    <div class="head">
      <div class="title">
        <h1>{label}{#if inner}<span> / {inner}</span>{/if}</h1>
        <p>{groupName(part.id.split("/")[0])} · {entry?.path ?? ""}{entry?.modified ? ` · last edited ${moment(entry.modified)}` : ""}</p>
      </div>
      {#if entry?.version}<span class="badge" title="The version this part was last changed in">{entry.version}</span>{/if}
      {#if entry && entry.state !== "same"}<a class={["flag", entry.state]} href="/changes?c={encodeURIComponent(part.id)}">{{ added: "New, not saved", changed: "Changed, not saved", removed: "Removed" }[entry.state]}</a>{/if}
      {#if editable}<a class="button edit" href="/proposals/edit?{new URLSearchParams(file ? { p: part.id, f: file.name } : { p: part.id })}">Edit</a>{/if}
    </div>

    {#if part.ref !== "now" && entry?.state !== "removed"}
      <p class="old">You are looking at {data.master.versions.find((version) => version.ref === part.ref)?.name}. <a href={link({ v: null })}>Back to the current content</a></p>
    {/if}

    <div class="tabs" role="tablist">
      {#each tabs as [id, name] (id)}<a role="tab" aria-selected={id === tab} class={[id === tab && "active"]} href={link({ tab: id })} data-sveltekit-noscroll>{name}</a>{/each}
      {#if file && tab === "code"}<a class="download" href={raw(file.name, { download: 1, code: 1 })} download>Download code</a>
      {:else if file}<a class="download" href={raw(file.name, { download: 1 })} download>Download, {size(file.size)}</a>
      {:else if part.ref === "now"}<a class="download" href="/download?p={encodeURIComponent(part.id)}" download>Download all files</a>{/if}
    </div>

    {#if tab === "picture"}
      <div class="picture card">
        {#if file.kind === "display"}<img src={raw(file.name, { picture: 1 })} alt="Picture of {inner || label}">
        {:else if /\.(png|gif|jpg)$/.test(file.name)}<img src={raw(file.name)} alt={label}>
        {:else}<p class="empty">This file has no picture or text to show.</p>{/if}
      </div>
      {#if file.kind === "display"}<p class="hint">Drawn with the default parameters and without running the script. Icons, colours and texts that the script sets are missing.</p>{/if}
    {:else if tab === "code"}<Code text={file.code} language="js"/>
    {:else if tab === "source"}<Code text={file.source} language={language(file.name)}/>
    {:else if tab === "parameters"}<Parameters parameters={file.parameters} kind={file.kind}/>
    {:else if tab === "displays"}
      {#if displays.length}<Gallery items={displays.map((name) => ({ href: link({ f: name, tab: null }), name: decodeName(name.replace(/\.svg$/, "")), image: raw(name, { picture: 1 }) }))}/>
      {:else}<p class="empty card">This object type has no displays.</p>{/if}
    {:else if tab === "nodes"}
      <div class="card nodes">
        <table>
          <thead><tr><th>Node</th><th>Type</th><th>Default value</th></tr></thead>
          <tbody>
            {#each part.nodes as node (node.path)}
              <tr><td class="mono">{node.path}</td><td>{node.dataType ?? node.type ?? node.class}</td><td class="mono">{node.dataType === "XmlElement" ? "" : shown(node.value)}</td></tr>
            {/each}
          </tbody>
        </table>
      </div>
    {:else if tab === "versions"}
      {#if part.history.length && data.comparison}
        <div class="versions">
          <label>From
            <select value={data.comparison.from} onchange={pick("from")}>
              <option value="none">Nothing</option>
              {#each data.master.versions as version (version.ref)}<option value={version.ref}>{version.name} · {version.title}</option>{/each}
            </select>
          </label>
          <label>To
            <select value={data.comparison.to} onchange={pick("to")}>
              <option value="now">Current content</option>
              {#each data.master.versions as version (version.ref)}<option value={version.ref}>{version.name} · {version.title}</option>{/each}
            </select>
          </label>
          <p>Changed in {#each part.history as version, index (version.ref)}{index ? ", " : ""}<a href={link({ v: version.ref, tab: null, from: null, to: null })} title="{version.title}, {day(version.date)}">{version.name}</a>{/each}</p>
        </div>
        {#if data.comparison.files.every((item) => item.state === "same")}<p class="hint">No difference between these two.</p>
        {:else}{#key `${data.comparison.from}|${data.comparison.to}`}<Files files={data.comparison.files}/>{/key}{/if}
      {:else}<p class="empty card">This part is not in a saved version yet.</p>{/if}
    {/if}
  {:else if folder}
    <Folder {parts} {folder}/>
  {:else}
    <div class="welcome">
      <div class="top">
        <div>
          <h1>Master project</h1>
          <p class="version">{latest ? `Version ${latest.name}` : "No version saved yet"}</p>
        </div>
        {#if choosing}<p class="choose">Tick what you want in the list on the left.</p>
        {:else}<div class="actions"><a class="button" href="/proposals/new">Add a part</a><button type="button" class="button primary" onclick={() => (choosing = true)}>Download</button></div>{/if}
      </div>
      {#if latest}
        <section class="card latest">
          <h2>Latest change</h2>
          <p class="what">{latest.title}</p>
          {#if latest.body}<p class="more">{latest.body}</p>{/if}
          <p class="who">{latest.author}, {moment(latest.date)}</p>
          {#if data.master.versions.length > 1}
            <ul>
              {#each data.master.parts.filter((item) => item.version === latest.name).slice(0, 6) as item (item.id)}<li><a href="/?{new URLSearchParams({ p: item.id, tab: "versions" })}">{item.label}</a></li>{/each}
              {#if latest.count > 6}<li><a href="/history">All {latest.count} parts</a></li>{/if}
            </ul>
          {/if}
        </section>
      {/if}
      <dl>
        {#each GROUPS as group (group.id)}<div class="card"><dt><KindIcon kind={ICONS[group.id]} size={16}/>{group.name}</dt><dd>{parts.filter((item) => item.group === group.id).length}</dd></div>{/each}
      </dl>
      {#if data.master.changes}<a class="button primary" href="/changes">Review {count(data.master.changes, "unsaved change")}</a>{/if}
    </div>
  {/if}
</Split>

<style>
  .head { display: flex; align-items: flex-start; gap: 10px; }
  .title { flex: 1; min-width: 0; }
  h1 { font-size: 19px; overflow-wrap: anywhere; }
  h1 span { font-weight: 600; color: #64748b; }
  .title p { margin: 5px 0 0; font-size: 12.5px; line-height: 1.5; overflow-wrap: anywhere; color: #64748b; }
  .badge { flex: none; padding: 3px 10px; border-radius: 5px; background: #e2eaf6; font-size: 12.5px; font-weight: 600; color: #1d4ed8; }
  .flag { flex: none; padding: 3px 10px; border-radius: 5px; background: #ffedd5; font-size: 12.5px; font-weight: 600; color: #9a3412; text-decoration: none; }
  .flag.added { background: #dcfce7; color: #166534; }
  .flag.removed { background: #fee2e2; color: #991b1b; }
  .edit { flex: none; }
  .old { margin: 14px 0 0; padding: 9px 12px; border-radius: 6px; background: #fffbeb; font-size: 12.5px; color: #92400e; }
  .old a, .versions a { font-weight: 600; color: #1d4ed8; }
  .tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 18px 0 14px; border-bottom: 1px solid #e2e8f0; }
  .tabs a { margin-bottom: -1px; padding: 8px 12px; border-bottom: 2px solid transparent; font-size: 13px; font-weight: 600; color: #475569; text-decoration: none; }
  .tabs a:hover { color: #0f172a; }
  .tabs a.active { border-color: #1d4ed8; color: #1d4ed8; }
  .tabs .download { margin-left: auto; font-size: 12px; font-weight: 500; }
  .picture { display: flex; align-items: center; justify-content: center; min-height: 220px; padding: 24px; background: #ffffff linear-gradient(45deg, #f8fafc 25%, transparent 25%, transparent 75%, #f8fafc 75%) 0 0 / 20px 20px; }
  .picture img { display: block; max-width: 100%; max-height: 70vh; }
  .hint { margin: 10px 0; font-size: 12.5px; color: #64748b; }
  .nodes { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 6px 14px; text-align: left; vertical-align: top; }
  th { font-size: 12px; font-weight: 600; color: #64748b; }
  td { border-top: 1px solid #f1f5f9; color: #475569; overflow-wrap: anywhere; }
  .mono { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; color: #1e293b; }
  .versions { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; margin-bottom: 14px; }
  .versions label { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; font-weight: 600; color: #475569; }
  .versions p { margin: 0 0 6px auto; font-size: 12.5px; color: #475569; }
  select { width: 230px; height: 30px; padding: 0 8px; border: 1px solid #cbd5e1; border-radius: 6px; background: #ffffff; font-size: 12.5px; color: #0f172a; }
  .welcome { max-width: 640px; margin: 9vh auto 0; }
  .welcome h1 { font-size: 26px; }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 24px; }
  .actions { display: flex; gap: 8px; }
  .choose { max-width: 24ch; margin: 0; font-size: 13px; line-height: 1.45; text-align: right; color: #475569; }
  .version { margin: 6px 0 0; font-size: 16px; font-weight: 600; color: #1d4ed8; }
  .latest { padding: 16px 18px; }
  .latest h2 { font-family: inherit; font-size: 12.5px; letter-spacing: 0; color: #475569; }
  .latest p { margin: 6px 0 0; font-size: 12.5px; line-height: 1.5; color: #64748b; }
  .latest .what { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; color: #1e293b; }
  .latest .more { white-space: pre-line; color: #475569; }
  .latest ul { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 12px 0 0; padding: 12px 0 0; border-top: 1px solid #f1f5f9; list-style: none; }
  .latest a { font-size: 12.5px; color: #1d4ed8; text-decoration: none; }
  .latest a:hover { text-decoration: underline; }
  dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 14px 0 24px; }
  dl div { padding: 14px 16px; }
  dt { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: #475569; }
  dd { margin: 4px 0 0; font-size: 22px; font-weight: 600; color: #1e293b; }
</style>
