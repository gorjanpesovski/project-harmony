<script>
  import { blocks } from "$lib/markdown.js";

  let { text } = $props();
</script>

{#snippet inline(parts)}{#each parts as part, at (at)}{#if part.kind === "code"}<code>{part.text}</code>{:else if part.kind === "bold"}<b>{part.text}</b>{:else if part.kind === "link"}<a href={part.url} target="_blank" rel="noopener noreferrer">{part.text}</a>{:else}{part.text}{/if}{/each}{/snippet}

<div class="note">
  {#each blocks(text) as block, at (at)}
    {#if block.kind === "heading"}<h4>{@render inline(block.parts)}</h4>
    {:else if block.kind === "bullets"}<ul>{#each block.items as item, index (index)}<li>{@render inline(item)}</li>{/each}</ul>
    {:else if block.kind === "numbers"}<ol>{#each block.items as item, index (index)}<li>{@render inline(item)}</li>{/each}</ol>
    {:else if block.kind === "code"}<pre>{block.lines.join("\n")}</pre>
    {:else}<p>{#each block.lines as line, index (index)}{#if index}<br>{/if}{@render inline(line)}{/each}</p>{/if}
  {/each}
</div>

<style>
  .note { font-size: 13.5px; line-height: 1.55; overflow-wrap: anywhere; color: #334155; }
  .note > :first-child { margin-top: 0; }
  .note > :last-child { margin-bottom: 0; }
  p, ul, ol, pre { margin: 10px 0; }
  ul, ol { padding-left: 20px; }
  li + li { margin-top: 4px; }
  h4 { margin: 16px 0 6px; font-size: 13.5px; font-weight: 600; color: #1e293b; }
  a { color: #1d4ed8; }
  code, pre { border-radius: 5px; background: #f1f5f9; font-family: 'IBM Plex Mono', Consolas, monospace; font-size: 12.5px; }
  code { padding: 1px 5px; }
  pre { padding: 10px 12px; overflow-x: auto; }
</style>
