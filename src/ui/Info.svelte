<!--
    An ⓘ beside something, and what there is to say about it — out of the way until it is asked for: shown while the
    pointer rests on the ⓘ, or by a press, until the next press, one elsewhere, or Escape. It opens in the top layer, so
    nothing on the page cuts it. What it explains can name its `id` in `aria-describedby`: that is read without opening it.
-->
<script lang="ts">
    import { place } from "./Popover.svelte";

    let {
        id,
        label,
        text,
    }: {
        id: string;
        /** The button's name for assistive tools. */
        label: string;
        text: string;
    } = $props();

    let button: HTMLButtonElement | undefined = $state();
    let tip: HTMLDivElement | undefined = $state();
    let hovered = $state(false);
    let pressed = $state(false);
    const open = $derived(hovered || pressed);

    // The pointer passing over opens nothing, and has the time to go from the button into the text.
    const HOVER_OPEN_MS = 120;
    const HOVER_CLOSE_MS = 150;
    let timer: ReturnType<typeof setTimeout> | undefined;

    /** The pointer came or went. A touch has none to rest — it presses. */
    function hover(event: PointerEvent, on: boolean): void {
        if (event.pointerType === "touch") return;
        clearTimeout(timer);
        timer = setTimeout(() => (hovered = on), on ? HOVER_OPEN_MS : HOVER_CLOSE_MS);
    }

    function close(): void {
        clearTimeout(timer);
        hovered = false;
        pressed = false;
    }

    function press(): void {
        if (pressed) close();
        else pressed = true;
    }

    $effect(() => {
        if (!open || !button || !tip) return;
        const trigger = button;
        const panel = tip;
        const reposition = () => place(panel, trigger, "below-start");
        const keyed = (event: KeyboardEvent) => {
            if (event.key === "Escape") close();
        };
        const pointed = (event: PointerEvent) => {
            const path = event.composedPath();
            if (!path.includes(trigger) && !path.includes(panel)) close();
        };
        panel.showPopover();
        // Shown, it has a size of its own.
        reposition();
        window.addEventListener("scroll", reposition, { capture: true, passive: true });
        window.addEventListener("resize", reposition, { passive: true });
        document.addEventListener("keydown", keyed, { capture: true });
        document.addEventListener("pointerdown", pointed, { capture: true });
        return () => {
            window.removeEventListener("scroll", reposition, { capture: true });
            window.removeEventListener("resize", reposition);
            document.removeEventListener("keydown", keyed, { capture: true });
            document.removeEventListener("pointerdown", pointed, { capture: true });
            if (panel.matches(":popover-open")) panel.hidePopover();
        };
    });

    $effect(() => () => clearTimeout(timer));
</script>

<button
    bind:this={button}
    type="button"
    class="info"
    aria-label={label}
    aria-expanded={open}
    aria-controls={id}
    onclick={press}
    onpointerenter={(event) => hover(event, true)}
    onpointerleave={(event) => hover(event, false)}
>
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8" />
        <path d="M12 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <circle cx="12" cy="7.4" r="1.3" fill="currentColor" />
    </svg>
</button>
<div
    bind:this={tip}
    {id}
    popover="manual"
    class="tip"
    role="tooltip"
    onpointerenter={(event) => hover(event, true)}
    onpointerleave={(event) => hover(event, false)}
>
    <p>{text}</p>
</div>

<style>
    /* As tall as a line of the text it follows, so it sits on it. */
    .info {
        flex: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 1.6em;
        padding: 0;
        border: 0;
        border-radius: 6px;
        background: none;
        color: var(--jm-dim);
        font: inherit;
        cursor: pointer;
    }

    .info:hover,
    .info[aria-expanded="true"] {
        color: var(--jm-accent-text);
    }

    .tip {
        margin: 0;
        padding: 10px 14px;
        overflow: auto;
        box-sizing: border-box;
        border: 1px solid var(--jm-line);
        border-radius: 10px;
        background: var(--jm-raised);
        color: var(--jm-fg);
        box-shadow: var(--jm-shadow-raised);
        font-size: 0.9em;
        text-align: start;
    }

    .tip p {
        margin: 0;
        max-width: 300px;
    }
</style>
