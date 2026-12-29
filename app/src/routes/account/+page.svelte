<script>
  import { fromAction } from "svelte/attachments";
  import { enhance } from "$app/forms";
  import DeleteButton from "$lib/components/DeleteButton.svelte";

  let { data, form } = $props();

  let resetting = $state(null); // the user who gets a new password
  const ROLES = [["user", "User"], ["admin", "Administrator"]];

  const send = () => async ({ result, update }) => {
    await update();
    if (result.type === "success") resetting = null;
  };
</script>

<svelte:head><title>Account · Harmony</title></svelte:head>

{#snippet answer(about)}
  {#if form?.about === about}
    {#if form.error}<p class="error" role="alert">{form.error}</p>{:else if form.done}<p class="done" role="status">{form.done}</p>{/if}
  {/if}
{/snippet}

<div class="scroll">
  <div class="page">
    <h1>{data.user.name}</h1>
    <p class="lead">{data.user.username} · {data.user.role === "admin" ? "Administrator" : "User"}. Your name is saved with every version you make.</p>

    <section class="card" id="password">
      <h2>Change password</h2>
      {@render answer("password")}
      <form class="line" method="POST" action="?/password" {@attach fromAction(enhance, () => send)}>
        <input type="hidden" name="username" autocomplete="username" value={data.user.username}>
        <label>Current password<input class="field" type="password" name="current" autocomplete="current-password" required></label>
        <label>New password<input class="field" type="password" name="next" autocomplete="new-password" minlength="8" required></label>
        <label>Repeat new password<input class="field" type="password" name="repeat" autocomplete="new-password" required></label>
        <button class="button primary">Change</button>
      </form>
    </section>

    {#if data.users}
      <section class="card" id="users">
        <h2>Users</h2>
        <p class="help">Everyone who signs in can see the master, save versions and edit the Toolkit. Administrators also manage users.</p>
        {@render answer("users")}
        <ul>
          {#each data.users as user (user.id)}
            <li>
              <span class="who"><b>{user.name}{user.id === data.user.id ? " (you)" : ""}</b><small>{user.username}</small></span>
              <form method="POST" action="?/role" {@attach fromAction(enhance, () => send)}>
                <input type="hidden" name="id" value={user.id}>
                <select name="role" aria-label="Role of {user.name}" value={user.role} disabled={user.id === data.user.id} onchange={(event) => event.currentTarget.form.requestSubmit()}>{#each ROLES as [id, name] (id)}<option value={id}>{name}</option>{/each}</select>
              </form>
              {#if user.id !== data.user.id}
                {#if resetting === user.id}
                  <form method="POST" action="?/reset" {@attach fromAction(enhance, () => send)}>
                    <input type="hidden" name="id" value={user.id}>
                    <input class="field" type="password" name="password" aria-label="New password for {user.name}" placeholder="New password" autocomplete="new-password" minlength="8" required>
                    <button class="button">Set</button>
                  </form>
                {:else}<button type="button" class="button quiet" onclick={() => (resetting = user.id)}>New password</button>{/if}
                <form method="POST" action="?/remove" {@attach fromAction(enhance, () => send)}><input type="hidden" name="id" value={user.id}><DeleteButton/></form>
              {/if}
            </li>
          {/each}
        </ul>

        <h3>Add user</h3>
        <form class="line" method="POST" action="?/create" autocomplete="off" {@attach fromAction(enhance, () => send)}>
          <label>Full name<input class="field" name="name"></label>
          <label>Username<input class="field" name="username" autocapitalize="none" spellcheck="false" required></label>
          <label>Password<input class="field" type="password" name="password" autocomplete="new-password" minlength="8" required></label>
          <label>Role<select name="role">{#each ROLES as [id, name] (id)}<option value={id}>{name}</option>{/each}</select></label>
          <button class="button primary">Add user</button>
        </form>
      </section>
    {/if}
  </div>
</div>

<style>
  .scroll { flex: 1; overflow-y: auto; }
  section { margin-bottom: 16px; padding: 18px 20px 20px; }
  h2 { font-size: 16px; }
  h3 { margin: 22px 0 10px; font-size: 13.5px; font-weight: 600; color: #1e293b; }
  .help { margin: 6px 0 0; font-size: 12.5px; line-height: 1.5; color: #64748b; }
  .error, .done { margin-top: 12px; }
  .done { margin-bottom: 0; padding: 9px 12px; border-radius: 6px; background: #dcfce7; font-size: 12.5px; color: #166534; }
  .line { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
  h2 + .line, .error + .line, .done + .line { margin-top: 14px; }
  .line label { flex: 1 1 150px; font-size: 12.5px; font-weight: 600; color: #334155; }
  .line .field, .line select { margin-top: 5px; font-weight: 400; }
  .line .button { height: 32px; }
  select { width: 100%; height: 32px; padding: 0 8px; border: 1px solid #cbd5e1; border-radius: 6px; background: #ffffff; font-size: 13px; color: #0f172a; }
  ul { margin: 10px 0 0; padding: 0; list-style: none; }
  li { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 11px 0; border-bottom: 1px solid #f1f5f9; }
  li select { width: 140px; }
  li form { display: flex; gap: 8px; }
  li .field { width: 170px; }
  .who { display: flex; flex: 1 1 180px; flex-direction: column; gap: 2px; min-width: 0; font-size: 13.5px; overflow-wrap: anywhere; }
  .who b { font-weight: 600; color: #1e293b; }
  small { font-size: 12px; color: #64748b; }
</style>
