<script>
  let { title, onclose, children } = $props();
</script>

<dialog aria-label={title} {onclose} {@attach (node) => node.showModal()}>
  <header><h2>{title}</h2><button type="button" class="close" aria-label="Close" onclick={(event) => event.currentTarget.closest("dialog").close()}>✕</button></header>
  {@render children()}
</dialog>

<style>
  dialog { width: min(620px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); padding: 0; border: 1px solid #e2e8f0; border-radius: 10px; background: #ffffff; box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25); color: #0f172a; }
  dialog::backdrop { background: rgba(15, 23, 42, 0.35); }
  header { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; padding: 14px 20px; border-bottom: 1px solid #e2e8f0; background: #ffffff; }
  h2 { font-size: 16px; }
  .close { width: 28px; height: 28px; border: none; border-radius: 6px; background: none; font-size: 13px; color: #475569; cursor: pointer; }
  .close:hover { background: #f1f5f9; }
</style>
