<script>
  import { page } from "$app/state";

  let { data, form } = $props();
  let reveal = $state(false);

  let back = $derived(page.url.searchParams.get("to"));
  let action = $derived(`?/${data.setup ? "setup" : "login"}${back ? `&to=${encodeURIComponent(back)}` : ""}`);
</script>

<svelte:head><title>{data.setup ? "Set up" : "Sign in"} · Harmony</title></svelte:head>

<main>
  <form class="card" method="POST" {action}>
    <div class="brand">
      <img src="/logo.svg" alt="">
      <div>
        <h1>Harmony</h1>
        <p>{data.setup ? "First visit: create the administrator" : "Sign in to the master project"}</p>
      </div>
    </div>

    {#if data.setup}<label>Full name<input class="field" name="name" autocomplete="name" value={form?.name ?? ""}></label>{/if}
    <!-- svelte-ignore a11y_autofocus -->
    <label>Username<input class="field" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" value={form?.username ?? ""} required autofocus></label>
    <label>Password
      <span class="password">
        <input class="field" name="password" type={reveal ? "text" : "password"} autocomplete={data.setup ? "new-password" : "current-password"} minlength={data.setup ? 8 : undefined} required>
        <button type="button" aria-pressed={reveal} onclick={() => (reveal = !reveal)}>{reveal ? "Hide" : "Show"}</button>
      </span>
      {#if data.setup}<small>At least 8 characters.</small>{/if}
    </label>
    {#if data.setup}<label>Repeat password<input class="field" name="repeat" type={reveal ? "text" : "password"} autocomplete="new-password" required></label>{/if}
    <label class="check"><input type="checkbox" name="remember" checked> Keep me signed in on this computer</label>

    {#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
    <button class="button primary">{data.setup ? "Create administrator" : "Sign in"}</button>
  </form>
</main>

<style>
  main { display: grid; place-items: center; min-height: 100dvh; padding: 24px 16px; }
  form { display: flex; flex-direction: column; gap: 16px; width: min(380px, 100%); padding: 28px; }
  .brand { display: flex; align-items: center; gap: 14px; margin-bottom: 4px; }
  .brand img { width: 52px; height: 52px; }
  h1 { font-size: 21px; }
  .brand p { margin: 3px 0 0; font-size: 13px; color: #475569; }
  label { font-size: 12.5px; font-weight: 600; color: #334155; }
  .field { height: 38px; margin-top: 5px; font-weight: 400; }
  .password { position: relative; display: block; }
  .password .field { padding-right: 58px; }
  .password button { position: absolute; right: 6px; bottom: 6px; height: 26px; padding: 0 8px; border: none; border-radius: 5px; background: none; font-size: 12px; font-weight: 600; color: #1d4ed8; cursor: pointer; }
  .password button:hover { background: #eff6ff; }
  small { display: block; margin-top: 5px; font-size: 12px; font-weight: 400; color: #64748b; }
  .check { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 400; cursor: pointer; }
  .button { height: 38px; font-size: 14px; }
</style>
