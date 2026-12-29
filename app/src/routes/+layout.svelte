<script>
  import "../app.css";
  import { invalidateAll } from "$app/navigation";
  import Header from "$lib/components/Header.svelte";

  let { data, children } = $props();
</script>

<!-- Coming back from atvise shows its changes. -->
<svelte:window onfocus={() => invalidateAll()}/>

<svelte:head><title>Harmony</title></svelte:head>

{#if data.master}
  <div class="app">
    <Header master={data.master} user={data.user} proposals={data.proposals}/>
    {@render children()}
  </div>
{:else}
  {@render children()}
{/if}

<style>
  .app { display: flex; flex-direction: column; height: 100dvh; }
</style>
