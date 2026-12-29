<script>
  import { page } from "$app/state";
</script>

<div class="page">
  <h1>Harmony can't show this</h1>
  <p class="lead">{page.error?.message}</p>
  <a class="button" href="/" data-sveltekit-reload>Try again</a>
</div>
