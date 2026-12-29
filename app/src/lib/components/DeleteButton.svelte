<script>
  // Asks once more before the form around it is sent.
  let { disabled = false, ...rest } = $props();
  let sure = $state(false);
</script>

{#if sure}<button class="button danger" formnovalidate {disabled} {...rest}>Yes, delete it</button>
{:else}<button type="button" class="button quiet" {disabled} onclick={(event) => { event.preventDefault(); sure = true; }}>Delete</button>{/if}

<style>
  .danger { border-color: #dc2626; background: #dc2626; color: #ffffff; }
  .danger:hover:not(:disabled) { background: #b91c1c; }
</style>
