<script>
	import { base } from '$app/paths';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href="{base}/favicon.svg" />
	<link rel="apple-touch-icon" href="{base}/logo-tile.svg" />
</svelte:head>

{@render children()}
