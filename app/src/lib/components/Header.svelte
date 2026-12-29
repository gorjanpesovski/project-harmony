<script>
  import { page } from "$app/state";
  import AccountMenu from "./AccountMenu.svelte";

  let { master, user, proposals } = $props();

  let links = $derived([["Parts", "/"], ["Changes", "/changes", master.changes, "Changes that are not saved as a version yet"], ["Proposals", "/proposals", proposals, "Proposals that wait for a decision"], ["History", "/history"], ["Toolkit", "/toolkit"]]);
  const active = (href) => page.url.pathname === href || (href !== "/" && page.url.pathname.startsWith(`${href}/`));
</script>

<header>
  <a class="logo" href="/" title="Harmony"><img src="/logo.svg" alt=""><span>Harmony</span></a>
  <nav aria-label="Views">
    {#each links as [label, href, number, about] (href)}
      <a {href} class={[active(href) && "active"]} aria-current={active(href) ? "page" : undefined}>{label}{#if number}<span class="count" title={about}>{number}</span>{/if}</a>
    {/each}
  </nav>
  <AccountMenu {user}/>
</header>

<style>
  header { position: relative; z-index: 2; display: flex; flex: none; align-items: center; height: 44px; padding: 0 12px; border-bottom: 1px solid #e2e8f0; background: #ffffff; }
  .logo { display: flex; flex: none; align-items: center; gap: 8px; margin-right: 18px; font-family: Sora, 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif; font-size: 15px; font-weight: 600; letter-spacing: -0.02em; color: #1e293b; text-decoration: none; }
  .logo img { width: 30px; height: 30px; }
  nav { display: flex; flex: 0 1 auto; gap: 2px; min-width: 0; overflow-x: auto; }
  nav a { display: inline-flex; flex: none; align-items: center; gap: 6px; height: 26px; padding: 0 8px; border-radius: 5px; font-size: 12px; font-weight: 600; color: #334155; text-decoration: none; }
  nav a:hover { background: #f1f5f9; color: #0f172a; }
  nav a.active { background: #e2eaf6; color: #1d4ed8; }
  .count { min-width: 17px; padding: 0 5px; border-radius: 999px; background: #c2500f; font-size: 10.5px; line-height: 16px; text-align: center; color: #ffffff; }
  @media (max-width: 560px) { .logo span { display: none; } .logo { margin-right: 8px; } }
</style>
