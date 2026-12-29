<script>
  let { user } = $props();

  let open = $state(false);
  let root;

  let role = $derived(user.role === "admin" ? "Administrator" : "User");
  let initials = $derived(user.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase());
</script>

<svelte:window onclick={(event) => { if (open && !root.contains(event.target)) open = false; }} onkeydown={(event) => { if (event.key === "Escape") open = false; }}/>

<div class="account" bind:this={root}>
  <button type="button" class={["toggle", open && "open"]} aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" title="{user.name} · {role}" onclick={() => (open = !open)}>
    <span class={["avatar", user.role === "admin" && "admin"]}>{initials}</span>
    <span class="name">{user.name}</span>
  </button>
  {#if open}
    <div class="menu" role="menu">
      <div class="head"><strong>{user.name}</strong><span>{user.username} · {role}</span></div>
      {#if user.role === "admin"}<a role="menuitem" href="/account#users" onclick={() => (open = false)}>Manage users</a>{/if}
      <a role="menuitem" href="/account#password" onclick={() => (open = false)}>Change password</a>
      <form method="POST" action="/account?/logout"><button role="menuitem">Sign out</button></form>
    </div>
  {/if}
</div>

<style>
  .account { position: relative; flex: none; margin-left: auto; }
  .toggle { display: flex; align-items: center; gap: 8px; height: 32px; padding: 0 12px 0 3px; border: 1px solid #cbd5e1; border-radius: 999px; background: #ffffff; font-size: 12.5px; font-weight: 500; color: #334155; cursor: pointer; }
  .toggle:hover, .toggle.open { border-color: #93c5fd; background: #eff6ff; }
  .toggle:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.25); }
  .avatar { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: #e2e8f0; font-size: 10px; font-weight: 700; color: #475569; }
  .avatar.admin { background: #0c447c; color: #ffffff; }
  .name { max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .menu { position: absolute; top: calc(100% + 8px); right: 0; z-index: 30; width: 230px; padding: 6px; border: 1px solid #e2e8f0; border-radius: 8px; background: #ffffff; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14); }
  .head { display: flex; flex-direction: column; gap: 2px; margin-bottom: 4px; padding: 8px 10px 10px; border-bottom: 1px solid #e2e8f0; font-size: 12px; overflow-wrap: anywhere; color: #64748b; }
  .head strong { font-size: 13px; color: #1e293b; }
  .menu a, .menu button { display: block; width: 100%; padding: 8px 10px; border: none; border-radius: 6px; background: none; font-size: 13px; text-align: left; color: #334155; text-decoration: none; cursor: pointer; }
  .menu a:hover, .menu button:hover, .menu a:focus-visible, .menu button:focus-visible { outline: none; background: #eff6ff; color: #1d4ed8; }
  @media (max-width: 760px) { .name { display: none; } .toggle { padding: 0 3px; } }
</style>
