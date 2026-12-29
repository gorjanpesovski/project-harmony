<script>
  let { side, children } = $props();
</script>

<div class="split">
  <aside>{@render side()}</aside>
  <main>{@render children()}</main>
</div>

<style>
  .split { display: grid; grid-template-columns: 340px minmax(0, 1fr); flex: 1; min-height: 0; }
  aside { display: flex; flex-direction: column; min-height: 0; border-right: 1px solid #e2e8f0; background: #ffffff; }
  main { min-height: 0; overflow-y: auto; padding: 22px 26px 48px; }

  @media (max-width: 860px) {
    .split { display: block; overflow-y: auto; }
    aside { max-height: 55dvh; border-right: none; border-bottom: 1px solid #e2e8f0; }
    main { overflow: visible; padding: 18px 16px 40px; }
  }
</style>
