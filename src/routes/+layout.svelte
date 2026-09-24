<script>
	import { base } from '$app/paths';
	import { onNavigate } from '$app/navigation';

	let { children } = $props();

	// Page-to-page transition (Tools ⇄ Resources) using the View Transitions API.
	// The logo morphs between headers, the page content slides in the direction
	// of travel. Browsers without the API simply swap pages as before.
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		if (!navigation.from || !navigation.to) return;
		if (navigation.from.route.id === navigation.to.route.id) return;

		const root = document.documentElement;
		root.dataset.nav = navigation.to.route.id === '/' ? 'back' : 'forward';
		// The home page skips its entrance animation on return; the transition covers it.
		root.classList.add('returning');

		return new Promise((resolve) => {
			const transition = document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
			transition.finished.finally(() => delete root.dataset.nav);
		});
	});
</script>

<svelte:head>
	<link rel="icon" href="{base}/favicon.svg" />
	<link rel="apple-touch-icon" href="{base}/logo-tile.svg" />
</svelte:head>

{@render children()}

<style>
	:global(body) {
		min-height: 100dvh;
		width: 100vw;
		font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;
		margin: 0;
		padding: 24px;
		background-color: #f1f5f9;
		color: #0f172a;
		box-sizing: border-box;
	}

	/* View transitions. Pages opt in by naming their parts: `harmony-logo` is
	   shared and morphs; each page's content has its own name (`tools-content`,
	   `resources-content`) so the two never pair up and stretch into each other. */

	:global(html) {
		--vt-dir: 1;
	}

	:global(html[data-nav='back']) {
		--vt-dir: -1;
	}

	:global(::view-transition-old(root)),
	:global(::view-transition-new(root)) {
		animation-duration: 320ms;
		animation-timing-function: ease;
	}

	:global(::view-transition-group(harmony-logo)) {
		animation-duration: 560ms;
		animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
	}

	:global(::view-transition-image-pair(harmony-logo)) {
		animation: vt-logo-turn 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	:global(::view-transition-old(tools-content)),
	:global(::view-transition-old(resources-content)) {
		animation: vt-slide-out 240ms cubic-bezier(0.4, 0, 1, 1) both;
	}

	:global(::view-transition-new(tools-content)),
	:global(::view-transition-new(resources-content)) {
		animation: vt-slide-in 480ms cubic-bezier(0.22, 1, 0.36, 1) 90ms both;
	}

	@keyframes -global-vt-logo-turn {
		from {
			transform: rotate(calc(var(--vt-dir) * -180deg));
		}
	}

	@keyframes -global-vt-slide-out {
		to {
			opacity: 0;
			transform: translateX(calc(var(--vt-dir) * -40px));
		}
	}

	@keyframes -global-vt-slide-in {
		from {
			opacity: 0;
			transform: translateX(calc(var(--vt-dir) * 56px));
		}
	}
</style>
