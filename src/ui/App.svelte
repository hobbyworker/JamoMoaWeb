<!--
    The converter: a place to drop, pick or paste files, folders or a zip, each name and what happens to it, and the
    download. It draws what the model holds and tells the model what the user did; its words are the language's
    (words.svelte.ts).
    Nothing is drawn until the words of the first language are there.
    A build of its own adds a part at the end of the drop zone's row of buttons (`buttonRowItem`) and at the bottom
    (`footer`), drawn in the same colours.
-->
<script lang="ts">
    import type { ConverterModel, Picked, Problem, Row } from "$presentation";
    import Info from "./Info.svelte";
    import Path from "./Path.svelte";
    import type { Words } from "./words.svelte";
    import type { AppButtonRowItem, AppFooter } from "./props";

    let {
        model,
        words,
        buttonRowItem: ButtonRowItem = null,
        footer: Footer = null,
    }: {
        model: ConverterModel;
        words: Words;
        buttonRowItem?: AppButtonRowItem | null;
        footer?: AppFooter | null;
    } = $props();

    // The model is a store: $model is what it holds now.
    const view = $derived($model);
    const t = (message: string, ...values: (string | number)[]) => words.t(message, ...values);
    const language = $derived(words.language);
    let dragging = $state(false);
    let filesInput: HTMLInputElement | undefined = $state();
    let folderInput: HTMLInputElement | undefined = $state();

    const downloadName = $derived(model.downloadNameOf(view, t("Archive")));

    /** A count's sentence: English has one form for one and another for the rest; each language says both its way. */
    const counted = (count: number, one: string, many: string) => (count === 1 ? t(one) : t(many, count));

    /** What a name that doesn't change shows beside it — why it stays, or what is done to it instead. */
    type Kept = Exclude<Row["change"], "renamed">;
    const KEPT: Record<Kept, string> = {
        unchanged: "nothing to fix",
        marked: "fixed for other systems",
        collision: "kept — same name",
        inApp: "kept — part of an app",
        unreadable: "kept — can't be read",
    };

    const PROBLEMS: Record<Problem, string> = {
        unreadable: "The file couldn't be read. Choose it again.",
        notAnArchive: "This can't be read as a zip.",
        damaged: "This zip is damaged and can't be read.",
        unsupported: "This kind of zip can't be handled — one split into parts, for example.",
        empty: "There are no files in what you chose.",
    };

    /** What was dropped — a folder as its entry, so it can be walked; the entries last only as long as the drop. */
    function dropped(event: DragEvent): void {
        event.preventDefault();
        dragging = false;
        const picked: Picked[] = [];
        for (const item of event.dataTransfer?.items ?? []) {
            if (item.kind !== "file") continue;
            const entry = item.webkitGetAsEntry();
            const file = entry === null ? item.getAsFile() : null;
            if (entry !== null) picked.push(entry);
            else if (file !== null) picked.push(file);
        }
        void model.hand(picked);
    }

    function draggedOver(event: DragEvent): void {
        event.preventDefault();
        dragging = !view.busy;
    }

    function chosen(event: Event & { currentTarget: HTMLInputElement }): void {
        const input = event.currentTarget;
        void model.hand([...(input.files ?? [])]);
        input.value = "";
    }

    /** Files pasted anywhere on the page — but not into a field the user is typing in. */
    function pasted(event: ClipboardEvent): void {
        const target = event.target;
        if (
            view.busy ||
            !words.ready ||
            (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea")))
        ) {
            return;
        }
        const files = [...(event.clipboardData?.files ?? [])];
        if (files.length === 0) return;
        event.preventDefault();
        void model.hand(files);
    }
</script>

<svelte:window onpaste={pasted} />

{#snippet path(names: string, isFolder: boolean)}
    <Path path={names} colonsAsSlashes={view.colonsAsSlashes} />{isFolder ? "/" : ""}
{/snippet}

{#snippet cautionSign()}
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M12 3.5 2.5 20h19Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        <path d="M12 10v4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        <circle cx="12" cy="17.2" r="1.2" fill="currentColor" />
    </svg>
{/snippet}

{#if words.ready}
    <section
        class="converter"
        lang={language}
        dir="ltr"
        aria-label={t("Drop files, a folder or a zip here — or paste them")}
        aria-busy={view.busy}
        ondragover={draggedOver}
        ondragleave={() => (dragging = false)}
        ondrop={dropped}
    >
        <!-- Always there, above the result: whatever is dropped, chosen or pasted next is read in its place. -->
        <div class="drop" class:dragging>
            <p class="lead" aria-live="polite">
                {#if view.phase === "reading"}
                    {view.progress?.kind === "files"
                        ? t("Reading… %lld files so far", view.progress.count)
                        : t("Reading…")}
                {:else}
                    {t("Drop files, a folder or a zip here — or paste them")}
                {/if}
            </p>
            <div class="buttons">
                <button type="button" disabled={view.busy} onclick={() => filesInput?.click()}>
                    {t("Choose files")}
                </button>
                <button type="button" disabled={view.busy} onclick={() => folderInput?.click()}>
                    {t("Choose a folder")}
                </button>
                {#if ButtonRowItem}<ButtonRowItem {language} />{/if}
            </div>
            <input bind:this={filesInput} type="file" multiple hidden onchange={chosen} />
            <input bind:this={folderInput} type="file" webkitdirectory hidden onchange={chosen} />
        </div>
        {#if view.phase === "ready" || view.phase === "saving"}
            <div class="result">
                {#if !view.oneFile}
                    <ul class="summary">
                        {#if view.renamed > 0}
                            <li class="strong">
                                {counted(view.renamed, "1 name will be fixed", "%lld names will be fixed")}
                            </li>
                        {/if}
                        {#if view.marked > 0}
                            <li class="strong">
                                {counted(
                                    view.marked,
                                    "1 keeps its name, fixed so other systems read it right",
                                    "%lld keep their names, fixed so other systems read them right",
                                )}
                            </li>
                        {/if}
                        {#if view.ownName}
                            <li class="strong">{t("The zip's own name will be fixed")}</li>
                        {/if}
                        {#if view.unchanged > 0}
                            <li>{counted(view.unchanged, "1 has nothing to fix", "%lld have nothing to fix")}</li>
                        {/if}
                        {#if view.collisions > 0}
                            <li>
                                {counted(
                                    view.collisions,
                                    "1 stays as it is — fixed, it would have another file's name",
                                    "%lld stay as they are — fixed, they would have other files' names",
                                )}
                            </li>
                        {/if}
                        {#if view.inApp > 0}
                            <li>
                                {counted(
                                    view.inApp,
                                    "1 stays as it is — it's part of an app, which might not open with another name in it",
                                    "%lld stay as they are — they're part of an app, which might not open with other names in it",
                                )}
                            </li>
                        {/if}
                        {#if view.unreadable > 0}
                            <li>
                                {counted(
                                    view.unreadable,
                                    "1 stays as it is — its name can't be read",
                                    "%lld stay as they are — their names can't be read",
                                )}
                            </li>
                        {/if}
                    </ul>
                {/if}
                {#if view.rows.length > 0}
                    <ol class="rows">
                        {#each view.rows as row, index (index)}
                            <li class:same={row.change === "unchanged"}>
                                {#if row.change === "renamed"}
                                    <bdi class="from">{@render path(row.looksLike, row.isFolder)}</bdi>
                                    <span class="arrow" aria-hidden="true">→</span>
                                    <bdi class="to">{@render path(row.to, row.isFolder)}</bdi>
                                    {#if row.keptInApp}<span class="badge">{t(KEPT.inApp)}</span>{/if}
                                {:else}
                                    <bdi class="name">{@render path(row.looksLike, row.isFolder)}</bdi>
                                    <span class="badge">{t(KEPT[row.change])}</span>
                                {/if}
                            </li>
                        {/each}
                    </ol>
                    {#if view.moreRows > 0}<p class="note">{t("and %lld more", view.moreRows)}</p>{/if}
                {/if}
                {#if view.macOnly > 0}
                    <div class="choice">
                        <label>
                            <input
                                type="checkbox"
                                checked={view.leaveOutMacOnly}
                                disabled={view.busy}
                                aria-describedby="about-mac-only"
                                onchange={(event) => model.leaveOutMacOnly(event.currentTarget.checked)}
                            />
                            <span>
                                {counted(view.macOnly, "Leave out 1 Mac-only file", "Leave out %lld Mac-only files")}
                            </span>
                        </label>
                        <Info
                            id="about-mac-only"
                            label={t("More information")}
                            text={t(
                                "Files only a Mac uses, such as .DS_Store and what is in the __MACOSX folder. Other systems have no use for them.",
                            )}
                        />
                    </div>
                {/if}
                {#if view.refused > 0}
                    <div class="choice">
                        <label>
                            <input
                                type="checkbox"
                                checked={view.replaceRefused}
                                disabled={view.busy}
                                aria-describedby="about-refused"
                                onchange={(event) => model.replaceRefused(event.currentTarget.checked)}
                            />
                            <span>
                                {counted(
                                    view.refused,
                                    "Fix 1 name Windows doesn't allow",
                                    "Fix %lld names Windows doesn't allow",
                                )}
                            </span>
                        </label>
                        <Info
                            id="about-refused"
                            label={t("More information")}
                            text={t(
                                "Windows doesn't allow characters such as ? * : | in a name, or names such as CON and AUX. One of them can stop it partway through unzipping, so each is fixed with _.",
                            )}
                        />
                    </div>
                {/if}
                {#if view.canSave && downloadName !== null}
                    <p class="name">{t("Downloads as %@", downloadName)}</p>
                    {#if view.apps > 0}
                        <div class="caution">
                            {@render cautionSign()}
                            <p>
                                {counted(
                                    view.apps,
                                    "1 app might not open once unzipped — a zip made in a browser can't keep which files may run. Compress apps in Finder instead.",
                                    "%lld apps might not open once unzipped — a zip made in a browser can't keep which files may run. Compress apps in Finder instead.",
                                )}
                            </p>
                        </div>
                    {/if}
                    {#if view.sendAsIs}
                        <div class="caution">
                            {@render cautionSign()}
                            <p>
                                {view.wrapped
                                    ? t(
                                          "An Apple device takes the names of the files it downloads or unzips apart again, so even one file comes as a zip. Send it as it is — unzipped on another system, such as Windows, the names come out right.",
                                      )
                                    : t(
                                          "Unzipped on an Apple device, the names come apart again. Send the zip as it is — unzipped on another system, such as Windows, the names come out right.",
                                      )}
                            </p>
                        </div>
                    {/if}
                {:else}
                    <p class="name">{t("There are no names to fix.")}</p>
                {/if}
                {#if view.phase === "saving" && view.progress?.kind === "bytes"}
                    <progress max="1" value={view.progress.share}></progress>
                {/if}
                {#if view.canSave}
                    <div class="buttons start">
                        <button
                            type="button"
                            class="primary"
                            disabled={view.busy}
                            onclick={() => model.save(t("Archive"))}
                        >
                            {view.phase === "saving"
                                ? t("Making the download…")
                                : view.source === "file"
                                  ? t("Download the fixed file")
                                  : t("Download the fixed zip")}
                        </button>
                    </div>
                {/if}
                {#if view.delivered}<p class="done" role="status">{t("The download has started.")}</p>{/if}
            </div>
        {/if}
        {#if view.problem !== null}<p class="problem" role="alert">{t(PROBLEMS[view.problem])}</p>{/if}
        <p class="privacy">{t("Your files stay in this browser — nothing is sent anywhere.")}</p>
        {#if Footer}<Footer {language} />{/if}
    </section>
{/if}

<style>
    /* Light or dark is the CSS colour scheme the page gives the element — `jamomoa-converter { color-scheme: inherit; }`
       passes the page's on — and else the device's setting. */
    :global(:host) {
        display: block;
        color-scheme: light dark;
    }

    /* The colours, for the converter and the parts a build adds (they read the same properties). */
    .converter {
        --jm-fg: light-dark(#1d1d1f, #f5f5f7);
        --jm-dim: light-dark(#6e6e73, #a1a1a6);
        --jm-line: light-dark(#d2d2d7, #424245);
        --jm-tint: light-dark(#f5f5f7, #1c1c1e);
        --jm-raised: light-dark(#ffffff, #2c2c2e);
        --jm-field: light-dark(#ffffff, #1c1c1e);
        --jm-name: light-dark(rgb(0 0 0 / 0.08), rgb(255 255 255 / 0.14));
        --jm-accent: light-dark(#0071e3, #2997ff);
        --jm-accent-text: light-dark(#0066cc, #2997ff);
        --jm-problem: light-dark(#c42b1c, #ff6b5b);
        --jm-toast: light-dark(#1d1d1f, #3a3a3c);
        --jm-shadow-raised: 0 8px 28px light-dark(rgb(0 0 0 / 0.14), rgb(0 0 0 / 0.5));
        --jm-caution: light-dark(#b45309, #ffb340);
        --jm-caution-tint: light-dark(#fff4e0, rgb(255 159 10 / 0.14));
        display: grid;
        gap: 12px;
        color: var(--jm-fg);
        font: inherit;
        line-height: 1.6;
        /* Its own alignment, whatever the page around it aligns. */
        text-align: start;
    }

    /* A browser without light-dark(): the light colours. */
    @supports not (color: light-dark(#000, #fff)) {
        .converter {
            --jm-fg: #1d1d1f;
            --jm-dim: #6e6e73;
            --jm-line: #d2d2d7;
            --jm-tint: #f5f5f7;
            --jm-raised: #ffffff;
            --jm-field: #ffffff;
            --jm-name: rgb(0 0 0 / 0.08);
            --jm-accent: #0071e3;
            --jm-accent-text: #0066cc;
            --jm-problem: #c42b1c;
            --jm-toast: #1d1d1f;
            --jm-shadow-raised: 0 8px 28px rgb(0 0 0 / 0.14);
            --jm-caution: #b45309;
            --jm-caution-tint: #fff4e0;
        }
    }

    .converter:lang(ko) {
        word-break: keep-all;
    }

    .drop,
    .result {
        border: 1px solid var(--jm-line);
        border-radius: 14px;
        padding: 24px;
        transition: border-color 0.15s;
    }

    .drop {
        border: 2px dashed var(--jm-line);
        background: var(--jm-tint);
    }

    .dragging {
        border: 2px dashed var(--jm-accent);
    }

    .lead {
        margin: 0 0 16px;
        font-size: 1.05em;
        text-align: center;
    }

    /* A build's part (a round button) sits at the end of the row, centred on the others' line. */
    .buttons {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
        justify-content: center;
    }

    .buttons.start {
        justify-content: flex-start;
        margin-block-start: 4px;
    }

    button {
        font: inherit;
        padding: 7px 16px;
        border-radius: 8px;
        border: 1px solid var(--jm-line);
        background: var(--jm-field);
        color: var(--jm-fg);
        cursor: pointer;
    }

    button:disabled {
        opacity: 0.5;
        cursor: default;
    }

    button.primary {
        background: var(--jm-accent);
        border-color: var(--jm-accent);
        color: #fff;
    }

    /* A part's round button — the Popover a build's part uses draws its trigger with this class. */
    :global(.icon-button) {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        padding: 0;
        border: 1px solid var(--jm-line);
        border-radius: 50%;
        background: var(--jm-field);
        color: var(--jm-fg);
        cursor: pointer;
    }

    .summary {
        margin: 0 0 12px;
        padding: 0;
        list-style: none;
    }

    .strong {
        font-weight: 600;
    }

    .rows {
        margin: 0 0 8px;
        padding: 10px 12px;
        list-style: none;
        max-height: 320px;
        overflow: auto;
        background: var(--jm-tint);
        border-radius: 8px;
        font-size: 0.92em;
    }

    .rows li {
        overflow-wrap: anywhere;
        padding: 2px 0;
    }

    .from,
    .same .name {
        color: var(--jm-dim);
    }

    .arrow {
        margin-inline: 6px;
        color: var(--jm-dim);
    }

    /* In one piece: it goes under a long name whole, and wraps inside only where the line is narrower than it is. */
    .badge {
        display: inline-block;
        max-width: 100%;
        box-sizing: border-box;
        margin-inline-start: 8px;
        font-size: 0.85em;
        color: var(--jm-dim);
        border: 1px solid var(--jm-line);
        border-radius: 6px;
        padding: 0 6px;
    }

    .choice {
        display: flex;
        gap: 2px;
        align-items: flex-start;
        margin: 8px 0;
    }

    .choice label {
        display: flex;
        gap: 8px;
        align-items: baseline;
        cursor: pointer;
    }

    .name,
    .note,
    .done {
        margin: 8px 0;
    }

    /* The name as it is, each space in it too: it is there to be looked for. */
    p.name {
        white-space: pre-wrap;
    }

    .note,
    .privacy {
        color: var(--jm-dim);
        font-size: 0.9em;
    }

    progress {
        width: 100%;
        accent-color: var(--jm-accent);
    }

    /* What the user must know before opening the download: drawn apart from the quiet notes, in a caution's colour. */
    .caution {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        margin: 8px 0;
        padding: 10px 12px;
        border-radius: 8px;
        background: var(--jm-caution-tint);
        font-size: 0.95em;
    }

    .caution svg {
        flex: none;
        margin-block-start: 0.2em;
        color: var(--jm-caution);
    }

    .caution p {
        margin: 0;
    }

    .problem {
        color: var(--jm-problem);
        margin: 0;
    }

    .privacy {
        margin: 0;
    }
</style>
