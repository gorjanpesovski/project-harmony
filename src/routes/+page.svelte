<script>
  import { base } from "$app/paths";
  import { onMount } from "svelte";
  import { TOOLS, toolSections } from "$lib/tools.js";

  const sections = toolSections();

  const canPrerender = () =>
    typeof HTMLScriptElement !== "undefined" &&
    (HTMLScriptElement.supports?.("speculationrules") ?? false);

  const warmed = new Set();

  function warm(tool) {
    if (canPrerender() || !tool.openInPage || warmed.has(tool.url)) return;
    warmed.add(tool.url);

    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = tool.url;
    document.head.append(link);
  }

  const FADE_MS = 260;
  const SPIN_MS = 420;

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function handOver(event, tool) {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    if (reducedMotion()) return;

    event.preventDefault();
    document.documentElement.classList.add("spinning");
    setTimeout(() => {
      document.documentElement.classList.add("leaving");
    }, SPIN_MS);
    setTimeout(() => {
      location.href = tool.url;
    }, SPIN_MS + FADE_MS);
  }

  onMount(() => {
    let rules;
    const urls = TOOLS
      .filter((tool) => tool.openInPage)
      .map((tool) => new URL(tool.url, location.href))
      .filter((url) => url.origin === location.origin)
      .map((url) => url.href);

    if (urls.length && canPrerender()) {
      rules = document.createElement("script");
      rules.type = "speculationrules";
      rules.textContent = JSON.stringify({
        prerender: [{ urls, eagerness: "moderate" }]
      });
      document.head.append(rules);
    }

    const onPageShow = () => {
      document.documentElement.classList.remove("leaving");
      document.documentElement.classList.remove("spinning");
    };
    window.addEventListener("pageshow", onPageShow);

    return () => {
      rules?.remove();
      window.removeEventListener("pageshow", onPageShow);
    };
  });
</script>

<svelte:head>
  <title>Harmony</title>
  <meta name="description" content="Harmony — the entry point to the atvise engineering tools." />
</svelte:head>

<div class="header">
  <div class="logo-section">
    <img class="logo" src="{base}/logo.svg" alt="Harmony logo">
    <div class="title">
      <div class="title">Project Harmony</div>
      <div class="subtitle" title="commit {__APP_COMMIT__}">atvise Engineering Tools {__APP_VERSION__}</div>
    </div>
  </div>

  <div class="header-actions">
    <a class="header-link" href="{base}/resources">Resources</a>
  </div>
</div>

<main class="app-layout">
  <div class="sections">
    {#each sections as section (section.id)}
      <section class="tool-section">
        <h2 class="section-title">{section.name}</h2>

        <div class="tool-list">
          {#each section.tools as tool (tool.id)}
            <a
              class="tool-card"
              href={tool.url}
              target={tool.openInPage ? null : "_blank"}
              rel={tool.openInPage ? null : "noopener noreferrer"}
              onclick={tool.openInPage ? (event) => handOver(event, tool) : null}
              onpointerenter={() => warm(tool)}
              onfocus={() => warm(tool)}
              style="--delay: {tool.delay}s"
            >
              <span class="tool-icon" aria-hidden="true">
                <img src="{base}/{tool.icon}" alt="">
              </span>

              <span class="tool-text">
                <span class="tool-name">{tool.name}</span>
                <span class="tool-tagline">{tool.tagline}</span>
                {#if tool.description}
                  <span class="tool-description">{tool.description}</span>
                {/if}
              </span>
            </a>
          {/each}
        </div>
      </section>
    {/each}
  </div>
</main>

<style>
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(14px);
    }
  }

  .header{
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 1800px;
    margin: 0 auto 20px auto;
    animation: rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
    position: relative;
    z-index: 2;
  }

  .logo-section {
    display: flex;
    align-items: center;
    font-size: 20px;
    color: #1E293B;

    .subtitle{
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

  @keyframes spin-hold {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  @keyframes spin-off {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(540deg);
    }
  }

  .logo{
    height: 50px;
    margin-right: 10px;
    will-change: transform;
    animation: spin-hold 3.6s linear infinite paused;
    view-transition-name: harmony-logo;
  }

  .logo:hover {
    animation-play-state: running;
  }

  :global(html.spinning) .logo {
    animation: spin-off 680ms cubic-bezier(0.5, 0, 0.9, 0.55) both;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 38px;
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

  .header-link:focus-visible {
    outline: none;
    border-color: #93c5fd;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
  }

  .app-layout {
    display: flex;
    align-items: center;
    justify-content: center;
    max-width: 1800px;
    min-height: calc(100dvh - 48px - 70px);
    margin: 0 auto;
    view-transition-name: tools-content;
  }

  .sections {
    display: flex;
    align-items: flex-start;
    gap: 24px;
    padding: 8px 0 24px;
  }

  .tool-section {
    display: flex;
    flex-direction: column;
    width: 340px;
    flex-shrink: 0;
  }

  .section-title {
    font-family: 'Sora', 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
    margin: 0 0 12px 2px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #64748b;
    animation: rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  .tool-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .tool-card {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    padding: 22px;
    box-sizing: border-box;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    color: inherit;
    text-decoration: none;
    transition: background-color 0.15s ease, border-color 0.15s ease,
                box-shadow 0.15s ease, transform 0.15s ease;
    animation: rise 0.5s cubic-bezier(0.22, 1, 0.36, 1) var(--delay) both;
  }

  .tool-card:hover {
    border-color: #93c5fd;
    box-shadow: 0 10px 25px rgba(15, 23, 42, 0.12);
    transform: translateY(-2px);
  }

  .tool-card:focus-visible {
    outline: none;
    border-color: #93c5fd;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25);
  }

  .tool-icon {
    display: flex;
    width: 52px;
    height: 52px;
    flex-shrink: 0;
  }

  .tool-icon img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .tool-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
  }

  .tool-name {
    font-size: 17px;
    font-weight: 600;
    color: #1E293B;
  }

  .tool-tagline {
    margin-top: 2px;
    font-size: 12px;
    font-weight: 500;
    color: #475569;
  }

  .tool-description {
    margin-top: 10px;
    font-size: 13px;
    line-height: 1.45;
    color: #64748b;
  }

  @media (max-width: 720px) {
    .app-layout {
      min-height: 0;
      align-items: flex-start;
    }

    .sections {
      flex-direction: column;
      align-items: stretch;
      width: 100%;
    }

    .tool-section {
      width: 100%;
    }
  }

  :global(body) {
    transition: opacity 260ms ease;
  }

  :global(html.leaving body) {
    opacity: 0;
  }

  :global(html.returning) .header,
  :global(html.returning) .section-title,
  :global(html.returning) .tool-card {
    animation: none;
  }

  @media (prefers-reduced-motion: reduce) {
    .header,
    .section-title,
    .tool-card {
      animation: none;
    }

    :global(body) {
      transition: none;
    }

    .tool-card:hover {
      transform: none;
    }

    .logo,
    .logo:hover,
    :global(html.spinning) .logo {
      animation: none;
    }
  }
</style>
