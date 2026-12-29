// What the converter element gives the interface besides the model and the words: the parts a build of its own adds.

import type { Component } from "svelte";
import type { Language } from "$presentation";

/** What a build's part is given: the language the converter is showing. */
export interface PartProps {
    language: Language;
}

/**
 * A component drawn at the end of the drop zone's row of buttons — after Choose files and Choose a folder, there
 * whatever is shown below: a round button, say (the `icon-button` class), and what it opens.
 */
export type AppButtonRowItem = Component<PartProps>;

/** A component drawn at the bottom of the converter, in its colours (the `--jm-*` properties). */
export type AppFooter = Component<PartProps>;
