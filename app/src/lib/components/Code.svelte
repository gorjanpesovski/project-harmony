<script>
  import { highlight } from "$lib/highlight.js";

  let { text, language = "" } = $props();

  const FIRST = 3000;
  let all = $state(false);
  let copied = $state(false);
  let lines = $derived(highlight(text, language));
  let shown = $derived(all ? lines : lines.slice(0, FIRST));

  async function copy() {
    await navigator.clipboard.writeText(text);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<div class="code card">
  <div class="bar"><span>{lines.length.toLocaleString("en-GB")} {lines.length === 1 ? "line" : "lines"}</span><button type="button" onclick={copy}>{copied ? "Copied" : "Copy"}</button></div>
  <div class="lines">
    <table>
      <tbody>
        {#each shown as line, index (index)}
          <tr><td class="number">{index + 1}</td><td class="text">{#each line as [kind, piece], at (at)}<span class={kind}>{piece}</span>{/each}</td></tr>
        {/each}
      </tbody>
    </table>
    {#if lines.length > shown.length}<button type="button" class="more" onclick={() => (all = true)}>Show the other {(lines.length - shown.length).toLocaleString("en-GB")} lines</button>{/if}
  </div>
</div>

<style>
  .code { overflow: hidden; }
  .bar { display: flex; justify-content: space-between; padding: 7px 14px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; font-size: 12px; color: #64748b; }
  .bar button, .more { padding: 0; border: none; background: none; font-size: 12px; font-weight: 600; color: #1d4ed8; cursor: pointer; }
  .more { padding: 12px 14px; }
  .lines { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; line-height: 1.6; }
  td { padding: 0; vertical-align: top; }
  .number { width: 1%; min-width: 44px; padding: 0 12px 0 14px; text-align: right; color: #94a3b8; user-select: none; }
  .text { padding-right: 14px; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 2; color: #1e293b; }
  .comment { color: #64748b; }
  .string { color: #0f766e; }
  .keyword { color: #1d4ed8; }
  .number:is(span) { padding: 0; color: #b45309; user-select: auto; }
</style>
