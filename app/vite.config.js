import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("./package.json", "utf8"));

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(`v${version}`) },
  // Harmony reads local project files, so it only listens on this machine.
  server: { host: "127.0.0.1" },
  plugins: [sveltekit({ compilerOptions: { runes: ({ filename }) => filename.split(/[/\\]/).includes("node_modules") ? undefined : true }, adapter: adapter() })]
});
