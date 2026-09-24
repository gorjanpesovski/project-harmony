<script>
  import { base } from "$app/paths";
  import { PALETTES, /* GUIDELINES, */ linkGroups } from "$lib/resources.js";

  const groups = linkGroups();

  const nav = [
    { id: "palettes", name: "Colour palettes", show: PALETTES.length > 0 },
    { id: "links", name: "Links", show: groups.length > 0 },
    // { id: "guidelines", name: "Guidelines", show: GUIDELINES.length > 0 }
  ].filter((item) => item.show);

  let copied = $state(null);
  let copiedTimer;

  async function copy(hex) {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      return;
    }
    copied = hex;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied = null), 1400);
  }

  const host = (url) => {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return url;
    }
  };
</script>

<svelte:head>
  <title>Resources · Harmony</title>
  <meta name="description" content="Colour palettes, useful links and design guidelines for the atvise engineering tools." />
</svelte:head>

<div class="header">
  <a class="logo-section" href="{base}/">
    <img class="logo" src="{base}/logo.svg" alt="Harmony logo">
    <div class="title">
      <div class="title">Resources</div>
      <div class="subtitle">Palettes, links and guidelines</div>
    </div>
  </a>

  <div class="header-actions">
    <a class="header-link" href="{base}/">← Tools</a>
  </div>
</div>

<main class="page">
  {#if nav.length > 1}
    <nav class="jump" aria-label="Sections">
      {#each nav as item (item.id)}
        <a href="#{item.id}">{item.name}</a>
      {/each}
    </nav>
  {/if}

  {#if PALETTES.length}
    <section id="palettes" class="block">
      <h2 class="section-title">Colour palettes</h2>

      {#if PALETTES.length > 1}
        <nav class="jump sub" aria-label="Palettes">
          {#each PALETTES as palette (palette.id)}
            <a href="#palette-{palette.id}">{palette.name}</a>
          {/each}
        </nav>
      {/if}

      {#each PALETTES as palette (palette.id)}
        <div class="card palette" id="palette-{palette.id}">
          <div class="card-head">
            <h3 class="card-title">{palette.name}</h3>
            {#if palette.description}
              <p class="card-text">{palette.description}</p>
            {/if}
            {#if palette.reference}
              <p class="card-text">
                Reference point:
                <a class="reference-link" href={palette.reference.url} target="_blank" rel="noopener noreferrer">{palette.reference.name} ↗</a>
              </p>
            {/if}
          </div>

          {#if !palette.colors.length}
            <p class="empty">No colours yet.</p>
          {:else}
          <div class="swatches">
            {#each palette.colors as color (color.hex + color.name)}
              <button
                class="swatch"
                type="button"
                title="Copy {color.hex}"
                onclick={() => copy(color.hex)}
              >
                <span class="swatch-color" style="background: {color.hex}"></span>
                <span class="swatch-name">{color.name}</span>
                <span class="swatch-hex">
                  {copied === color.hex ? "Copied" : color.hex}
                </span>
                {#if color.usage}
                  <span class="swatch-usage">{color.usage}</span>
                {/if}
              </button>
            {/each}
          </div>
          {/if}
        </div>
      {/each}
    </section>
  {/if}

  {#if groups.length}
    <section id="links" class="block">
      <h2 class="section-title">Links</h2>

      {#each groups as group (group.name)}
        <h3 class="group-title">{group.name}</h3>
        <div class="link-grid">
          {#each group.links as link (link.url)}
            <a class="card link-card" href={link.url} target="_blank" rel="noopener noreferrer">
              <span class="card-title">{link.name}</span>
              {#if link.description}
                <span class="card-text">{link.description}</span>
              {/if}
              <span class="link-host">{host(link.url)} ↗</span>
            </a>
          {/each}
        </div>
      {/each}
    </section>
  {/if}

  <!--
  {#if GUIDELINES.length}
    <section id="guidelines" class="block">
      <h2 class="section-title">Guidelines</h2>

      <div class="guide-grid">
        {#each GUIDELINES as guide (guide.id)}
          <article class="card">
            <div class="card-head">
              <h3 class="card-title">{guide.title}</h3>
              {#if guide.summary}
                <p class="card-text">{guide.summary}</p>
              {/if}
            </div>
            {#if guide.rules?.length}
              <ul class="rules">
                {#each guide.rules as rule}
                  <li>{rule}</li>
                {/each}
              </ul>
            {/if}
          </article>
        {/each}
      </div>
    </section>
  {/if}
  -->
</main>

<style>
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 1100px;
    margin: 0 auto 28px auto;
  }

  .logo-section {
    display: flex;
    align-items: center;
    font-size: 20px;
    color: #1E293B;
    text-decoration: none;

    .subtitle {
      font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
      letter-spacing: 0;
      font-size: 12px;
      color: #475569;
      font-weight: 500;
    }
  }

  .title {
    font-family: 'Sora', 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  .logo {
    height: 50px;
    margin-right: 10px;
    view-transition-name: harmony-logo;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .header-link {
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 500;
    color: #1E293B;
    text-decoration: none;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .header-link:hover {
    border-color: #93c5fd;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
  }

  .page {
    max-width: 1100px;
    margin: 0 auto;
    padding-bottom: 48px;
    view-transition-name: resources-content;
  }

  .jump {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 28px;
  }

  .jump a {
    padding: 6px 12px;
    font-size: 13px;
    color: #475569;
    text-decoration: none;
    border-radius: 999px;
    background: #e2e8f0;
  }

  .jump a:hover {
    color: #1E293B;
    background: #cbd5e1;
  }

  .block {
    margin-bottom: 40px;
    scroll-margin-top: 24px;
  }

  .section-title {
    font-family: 'Sora', 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    margin: 0 0 12px 2px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #64748b;
  }

  .group-title {
    margin: 20px 0 10px 2px;
    font-size: 14px;
    font-weight: 600;
    color: #1E293B;
  }

  .group-title:first-of-type {
    margin-top: 0;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 22px;
    box-sizing: border-box;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
  }

  .card + .card {
    margin-top: 20px;
  }

  .card-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .card-title {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    color: #1E293B;
  }

  .card-text {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #64748b;
  }

  /* Palettes */

  .jump.sub {
    margin-bottom: 16px;
  }

  .jump.sub a {
    background: #ffffff;
    border: 1px solid #e2e8f0;
  }

  .jump.sub a:hover {
    background: #ffffff;
    border-color: #93c5fd;
  }

  .palette {
    scroll-margin-top: 24px;
  }

  .reference-link {
    color: #2563eb;
    text-decoration: none;
  }

  .reference-link:hover {
    text-decoration: underline;
  }

  .empty {
    margin: 0;
    font-size: 13px;
    font-style: italic;
    color: #94a3b8;
  }

  .swatches {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 14px;
  }

  .swatch {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 0 0 10px;
    font: inherit;
    text-align: left;
    color: inherit;
    background: none;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .swatch:hover,
  .swatch:focus-visible {
    outline: none;
    border-color: #93c5fd;
    box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
  }

  .swatch-color {
    width: 100%;
    height: 64px;
    margin-bottom: 8px;
    border-bottom: 1px solid #e2e8f0;
  }

  .swatch-name,
  .swatch-hex,
  .swatch-usage {
    padding: 0 12px;
  }

  .swatch-name {
    font-size: 13px;
    font-weight: 600;
    color: #1E293B;
  }

  .swatch-hex {
    font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
    font-size: 12px;
    color: #475569;
  }

  .swatch-usage {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.35;
    color: #64748b;
  }

  /* Links */

  .link-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 16px;
  }

  .link-card {
    gap: 6px;
    color: inherit;
    text-decoration: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
  }

  .link-card + .link-card {
    margin-top: 0;
  }

  .link-card:hover {
    border-color: #93c5fd;
    box-shadow: 0 10px 25px rgba(15, 23, 42, 0.12);
    transform: translateY(-2px);
  }

  .link-card:focus-visible {
    outline: none;
    border-color: #93c5fd;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
  }

  .link-host {
    margin-top: auto;
    padding-top: 6px;
    font-size: 12px;
    color: #2563eb;
  }

  /* Guidelines

  .guide-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 20px;
  }

  .guide-grid .card + .card {
    margin-top: 0;
  }

  .rules {
    margin: 0;
    padding-left: 18px;
    font-size: 14px;
    line-height: 1.55;
    color: #0f172a;
  }

  .rules li + li {
    margin-top: 4px;
  }

  @media (max-width: 720px) {
    .guide-grid {
      grid-template-columns: 1fr;
    }
  }
  */

  @media (prefers-reduced-motion: reduce) {
    .link-card:hover {
      transform: none;
    }
  }
</style>
