<!--
    A path as the page draws it. A name with a `/` of its own in it stands on a tint, in one piece: that `/` isn't the one
    between folders.
-->
<script lang="ts">
    import { pathParts } from "$presentation";

    let { path, colonsAsSlashes }: { path: string; colonsAsSlashes: boolean } = $props();
</script>

{#each pathParts(path, colonsAsSlashes) as part, index (index)}{#if part.oneName}<span class="one-name">
            {part.text}
        </span>{:else}{part.text}{/if}{/each}

<style>
    /* Drawn again on each line a long name wraps to. */
    .one-name {
        padding: 1px 4px;
        border-radius: 5px;
        background: var(--jm-name);
        /* A dim name as readable on the tint as it is beside it. */
        color: color-mix(in srgb, currentColor 80%, var(--jm-fg));
        box-decoration-break: clone;
        -webkit-box-decoration-break: clone;
    }
</style>
