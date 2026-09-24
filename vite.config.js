import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { TOOLS } from './src/lib/tools.js';

// Reads git at build time. Falls back rather than throwing, so the build still
// works where git is unavailable (a source tarball, a container without git).
function git(args, fallback) {
	try {
		return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || fallback;
	} catch {
		return fallback;
	}
}

// The patch number counts the commits since package.json's version was last
// changed, so every commit bumps it and a hand-made major/minor bump resets it
// to 0. Major and minor stay hand-managed in package.json.
// Note: CI must check out with fetch-depth 0, or the count is wrong.
const [major, minor] = JSON.parse(readFileSync('./package.json', 'utf8')).version.split('.');
const versionCommit = git(['log', '-1', '--format=%H', '-G', '"version"', '--', 'package.json'], '');
const patch = versionCommit
	? git(['rev-list', '--count', `${versionCommit}..HEAD`], '0')
	: git(['rev-list', '--count', 'HEAD'], '0');
const APP_VERSION = `v${major}.${minor}.${patch}`;
const APP_COMMIT = git(['rev-parse', '--short', 'HEAD'], 'dev');

const TOOL_URLS = new Set(TOOLS.map((tool) => tool.url));

export default defineConfig({
	define: {
		__APP_VERSION__: JSON.stringify(APP_VERSION),
		__APP_COMMIT__: JSON.stringify(APP_COMMIT)
	},

	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Static output for GitHub Pages. See https://svelte.dev/docs/kit/adapter-static
			adapter: adapter({ fallback: '404.html' }),

			prerender: {
				handleHttpError: ({ path, message }) => {
					if (TOOL_URLS.has(path)) return;
					throw new Error(message);
				}
			},

			// GitHub Pages serves a project repo from /<repo>, so the app has to know
			// it lives in a subdirectory. The deploy workflow sets BASE_PATH; local
			// dev/build leaves it empty and serves from the root.
			paths: {
				base: process.env.BASE_PATH || ''
			}
		})
	]
});
