<script>
  import Code from "./Code.svelte";
  import Parameters from "./Parameters.svelte";

  // Everything in one file, one below the other. file comes from inspect.js, image(picture) is its address.
  let { file, image } = $props();

  const language = (name) => (/\.(svg|xml|html)$/.test(name) ? "xml" : /\.(js|json|css)$/.test(name) ? "js" : "");
</script>

{#if file.kind === "display"}
  <div class="picture card"><img src={image(true)} alt={file.name}></div>
  <p class="hint">Drawn with the default parameters and without running the script.</p>
{:else if /\.(png|gif|jpg)$/.test(file.name)}
  <div class="picture card"><img src={image(false)} alt={file.name}></div>
{/if}
{#if file.code}<h2>Code</h2><Code text={file.code} language="js"/>{/if}
{#if file.parameters.length}<h2>Parameters</h2><Parameters parameters={file.parameters} kind={file.kind}/>{/if}
{#if file.source}
  {#if file.kind === "text"}<Code text={file.source} language={language(file.name)}/>
  {:else}<details><summary>{file.kind === "display" ? "Whole SVG" : "Whole XML"}</summary><Code text={file.source} language="xml"/></details>{/if}
{/if}

<style>
  .picture { display: flex; align-items: center; justify-content: center; min-height: 220px; padding: 24px; }
  img { display: block; max-width: 100%; max-height: 60vh; }
  .hint { margin: 10px 0 0; font-size: 12.5px; color: #64748b; }
  h2 { margin: 24px 0 10px; font-size: 14.5px; }
  details { margin-top: 24px; }
  summary { margin-bottom: 10px; font-size: 13px; font-weight: 600; color: #1d4ed8; cursor: pointer; }
</style>
