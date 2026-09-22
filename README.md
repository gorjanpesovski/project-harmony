# Harmony

The entry point to the atvise engineering tools. Harmony itself holds no tool
logic — it names the system, and hands you off to the tool you want.

## What is here now

- A header with the project name, version and logo, and an empty actions area on
  the right for the settings and other shell-level controls that come later.
- One card per tool, driven by the manifest in `src/lib/tools.js`.

Adding a tool later is one entry in that manifest. Tool repos are never touched.

## Tools

| Tool | Repo | Deployed to |
|---|---|---|
| Auto AHU | `auto-ahu` | `/auto-ahu/` |
| Auto Settings | `auto-settings` | `/auto-settings/` |

Every tool is deployed on its own and served from the same origin
(`gorjanpesovski.github.io`), so the cards link to root-absolute paths. Those
paths only resolve on the deployed site — in `npm run dev` the cards point at
`localhost:5173/auto-ahu/`, which is not served.

## Develop

```
npm install
npm run dev
```

## Build

```
npm run build
```

Static output in `build/`, deployed to GitHub Pages by
`.github/workflows/deploy.yml` on every push to `main`. The workflow sets
`BASE_PATH` to the repo name; local builds serve from the root.

The version shown in the header is `v<major>.<minor>.<commit count>` — major and
minor are hand-managed in `package.json`, the patch number comes from git at
build time. Hovering it shows the commit.
