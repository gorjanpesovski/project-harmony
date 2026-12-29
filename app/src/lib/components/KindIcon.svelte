<script module>
  // What a line in the tree is.
  export const KINDS = {
    type: "Object type",
    display: "Display",
    script: "Script",
    dynamic: "Quick dynamic",
    folder: "Folder"
  };

  export function kindOf(part, file = null) {
    if (file) return file.endsWith(".svg") ? "display" : "script";
    if (part.group === "object-types") return "type";
    if (part.name.startsWith("QUICKDYNAMICS.")) return "dynamic";
    return part.files.some((name) => name.endsWith(".svg")) ? "display" : "script";
  }
</script>

<script>
  let { kind, size = 15 } = $props();
</script>

<svg class={kind} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label={KINDS[kind]}>
  <title>{KINDS[kind]}</title>
  {#if kind === "type"}<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z"/><path d="M3.5 7 12 11.8 20.5 7M12 11.8v9.7"/>
  {:else if kind === "display"}<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>
  {:else if kind === "script"}<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15"/>
  {:else if kind === "dynamic"}<path d="M13 2.5 4.5 13.5H11l-1 8L19.5 10H13z"/>
  {:else}<path d="M2.5 6.5a2 2 0 0 1 2-2h4.3l2.4 2.7h8.3a2 2 0 0 1 2 2v8.3a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z"/>{/if}
</svg>

<style>
  svg { flex: none; }
  .type { color: #0c447c; }
  .display { color: #2563eb; }
  .script { color: #b45309; }
  .dynamic { color: #7c3aed; }
  .folder { color: #94a3b8; }
</style>
