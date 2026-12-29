<script>
  import { count } from "$lib/format.js";
  import EntryForm from "$lib/components/EntryForm.svelte";
  import Note from "$lib/components/Note.svelte";
  import SkillForm from "$lib/components/SkillForm.svelte";

  let { data } = $props();

  const PRINCIPLES = "Design principles"; // this section is always there, others come from the notes
  const slug = (name) => `section-${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}`;

  let categories = $derived([...new Set(data.links.map((link) => link.category))]);
  let sections = $derived([...new Set([PRINCIPLES, ...data.notes.map((note) => note.section)])]);
  let jumps = $derived([["palettes", "Colour palettes"], ["links", "Links"], ["skills", "Claude skills"], ...sections.map((name) => [slug(name), name])]);

  let kind = $state(null); // the form that is open
  let entry = $state(null);
  let addingSkill = $state(false);

  const EMPTY = {
    palettes: { name: "", description: "", reference: { name: "", url: "" }, colors: [{ hex: "#3B82F6", name: "", usage: "" }] },
    links: { name: "", url: "", description: "", category: "" },
    notes: { name: "", section: "", text: "" }
  };

  function edit(which, item = {}) {
    entry = structuredClone({ ...EMPTY[which], ...$state.snapshot(item) });
    if (which === "palettes") entry.reference ??= { name: "", url: "" };
    kind = which;
  }

  let copied = $state(null);
  let timer;

  async function copy(id, hex) {
    await navigator.clipboard.writeText(hex);
    copied = id;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = null), 1400);
  }

  const host = (url) => new URL(url).hostname.replace(/^www\./, "");
</script>

<svelte:head><title>Toolkit · Harmony</title></svelte:head>

<div class="scroll">
  <div class="page">
    <div class="top">
      <h1>Toolkit</h1>
      <button type="button" class="button" onclick={() => edit("notes")}>New section</button>
    </div>
    <p class="lead">What we use to build projects: colours, links, Claude skills and principles. It has no part in the versions of the master.</p>

    <nav class="jump" aria-label="Sections">{#each jumps as [id, name] (id)}<a href="#{id}">{name}</a>{/each}</nav>

    <section id="palettes">
      <div class="bar"><h2>Colour palettes</h2><button type="button" class="button quiet" onclick={() => edit("palettes")}>Add palette</button></div>
      {#each data.palettes as palette (palette.id)}
        <article class="card" id="palette-{palette.id}">
          <div class="bar">
            <h3>{palette.name}</h3>
            <button type="button" class="edit" aria-label="Edit {palette.name}" onclick={() => edit("palettes", palette)}>Edit</button>
          </div>
          {#if palette.description}<p>{palette.description}</p>{/if}
          {#if palette.reference}<p>Taken from <a href={palette.reference.url} target="_blank" rel="noopener noreferrer">{palette.reference.name} ↗</a></p>{/if}
          <div class="swatches">
            {#each palette.colors as color, at (at)}
              <button type="button" class="swatch" title="Copy {color.hex}" onclick={() => copy(`${palette.id}${at}`, color.hex)}>
                <span class="paint" style:background={color.hex}></span>
                <b>{color.name}</b>
                <code>{copied === `${palette.id}${at}` ? "Copied" : color.hex}</code>
                {#if color.usage}<span class="usage">{color.usage}</span>{/if}
              </button>
            {/each}
          </div>
        </article>
      {:else}<p class="empty card">No palettes yet.</p>{/each}
    </section>

    <section id="links">
      <div class="bar"><h2>Links</h2><button type="button" class="button quiet" onclick={() => edit("links")}>Add link</button></div>
      {#each categories as category (category)}
        <h4>{category}</h4>
        <div class="grid">
          {#each data.links.filter((link) => link.category === category) as link (link.id)}
            <article class="card">
              <div class="bar">
                <h3><a class="cover" href={link.url} target="_blank" rel="noopener noreferrer">{link.name}</a></h3>
                <button type="button" class="edit" aria-label="Edit {link.name}" onclick={() => edit("links", link)}>Edit</button>
              </div>
              {#if link.description}<p>{link.description}</p>{/if}
              <span class="host">{host(link.url)} ↗</span>
            </article>
          {/each}
        </div>
      {:else}<p class="empty card">No links yet.</p>{/each}
    </section>

    <section id="skills">
      <div class="bar"><h2>Claude skills</h2><button type="button" class="button quiet" onclick={() => (addingSkill = true)}>Add skill</button></div>
      {#if data.skills.length}
        <div class="grid">
          {#each data.skills as skill (skill.id)}
            <article class="card">
              <h3><a class="cover" href="/toolkit/skills/{skill.id}">{skill.name}</a></h3>
              <p class="clamp">{skill.description}</p>
              <span class="host">{count(skill.files.length, "file")}</span>
            </article>
          {/each}
        </div>
      {:else}<p class="empty card">No skills yet. Add one from this computer, from a folder or zip, or write it here.</p>{/if}
    </section>

    {#each sections as section (section)}
      <section id={slug(section)}>
        <div class="bar"><h2>{section}</h2><button type="button" class="button quiet" onclick={() => edit("notes", { section })}>{section === PRINCIPLES ? "Add principle" : "Add note"}</button></div>
        {#each data.notes.filter((note) => note.section === section) as note (note.id)}
          <article class="card">
            <div class="bar">
              <h3>{note.name}</h3>
              <button type="button" class="edit" aria-label="Edit {note.name}" onclick={() => edit("notes", note)}>Edit</button>
            </div>
            <Note text={note.text}/>
          </article>
        {:else}<p class="empty card">No principles yet. Write down how a screen, popup or button should look and behave.</p>{/each}
      </section>
    {/each}
  </div>
</div>

{#if kind}<EntryForm {kind} bind:entry {sections} {categories} onclose={() => (kind = null)}/>{/if}
{#if addingSkill}<SkillForm installed={data.installed} onclose={() => (addingSkill = false)}/>{/if}

<style>
  .scroll { flex: 1; overflow-y: auto; scroll-behavior: smooth; }
  .top, .bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  h1 { font-size: 22px; }
  .lead { max-width: 70ch; margin: 8px 0 18px; font-size: 13.5px; line-height: 1.55; color: #475569; }
  .jump { display: flex; flex-wrap: wrap; gap: 8px; }
  .jump a { padding: 5px 12px; border-radius: 999px; background: #e2e8f0; font-size: 12.5px; color: #334155; text-decoration: none; }
  .jump a:hover { background: #cbd5e1; color: #0f172a; }
  section { padding-top: 34px; }
  section > .bar { margin-bottom: 12px; }
  h2 { font-size: 16px; }
  h3 { min-width: 0; margin: 0; font-size: 15px; font-weight: 600; overflow-wrap: anywhere; color: #1e293b; }
  h4 { margin: 16px 0 8px; font-size: 13px; font-weight: 600; color: #475569; }
  article { position: relative; padding: 16px 18px 18px; }
  section > article + article { margin-top: 14px; }
  article p { margin: 4px 0 0; font-size: 12.5px; line-height: 1.5; color: #64748b; }
  article p a, .host { color: #1d4ed8; }
  article :global(.note) { margin-top: 8px; }
  .edit { position: relative; z-index: 1; flex: none; padding: 2px 6px; border: none; border-radius: 5px; background: none; font-size: 12px; font-weight: 600; color: #64748b; cursor: pointer; }
  .edit:hover { background: #f1f5f9; color: #1d4ed8; }
  .swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; margin-top: 14px; }
  .swatch { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 0 0 10px; overflow: hidden; border: 1px solid #e2e8f0; border-radius: 8px; background: #ffffff; text-align: left; color: inherit; cursor: pointer; }
  .swatch:hover { border-color: #93c5fd; }
  .swatch > :not(.paint) { padding: 0 12px; }
  .swatch b { font-size: 13px; font-weight: 600; color: #1e293b; }
  .swatch code { font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12px; color: #475569; }
  .paint { width: 100%; height: 60px; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
  .usage { margin-top: 3px; font-size: 12px; line-height: 1.35; color: #64748b; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  .grid article { display: flex; flex-direction: column; }
  .grid article:hover { border-color: #93c5fd; }
  .cover { color: inherit; text-decoration: none; }
  .cover::after { content: ""; position: absolute; inset: 0; border-radius: 8px; }
  .clamp { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 4; line-clamp: 4; }
  .host { margin-top: auto; padding-top: 10px; font-size: 12px; }
  @media (prefers-reduced-motion: reduce) { .scroll { scroll-behavior: auto; } }
</style>
