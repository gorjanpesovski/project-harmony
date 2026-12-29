<script>
  import KindIcon from "./KindIcon.svelte";

  // items: [{ href, name, image, kind }], image is null for what has no picture
  let { items } = $props();
</script>

<div class="gallery">
  {#each items as item (item.href)}
    <a class="card" href={item.href}>
      <span class={["thumb", !item.image && "small"]}>{#if item.image}<img src={item.image} alt="" loading="lazy">{:else}<KindIcon kind={item.kind} size={26}/>{/if}</span>
      <span class="name">{item.name}</span>
    </a>
  {/each}
</div>

<style>
  .gallery { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 14px; }
  a { display: flex; flex-direction: column; overflow: hidden; font-size: 12.5px; font-weight: 500; color: #1e293b; text-decoration: none; }
  a:hover { border-color: #93c5fd; }
  .thumb { display: flex; flex: none; align-items: center; justify-content: center; height: 140px; padding: 12px; }
  .thumb.small { height: 72px; }
  img { max-width: 100%; max-height: 100%; }
  .name { padding: 9px 12px; border-top: 1px solid #f1f5f9; overflow-wrap: anywhere; }
</style>
