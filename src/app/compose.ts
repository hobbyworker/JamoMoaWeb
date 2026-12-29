// The composition root — the one file that knows every layer. It only wires: the browser's side (data) behind the
// domain's ports and the presentation's — what was handed over, zip files, downloads, the page's language, the clock —
// handed to the use cases and the model, which the interface draws.

import { ExportUseCase, InspectUseCase } from "$domain";
import {
    BrowserDelivery,
    BrowserIntake,
    keepsName,
    keepsNames,
    observeLanguage,
    PageLanguage,
    showsColonsAsSlashes,
    ZipFormat,
} from "$data";
import { ConverterModel } from "$presentation";
import { showApp, type AppButtonRowItem, type AppFooter } from "$ui";
import { EVENT } from "./names";

/** The parts a build of its own adds. */
export interface Slots {
    readonly buttonRowItem: AppButtonRowItem | null;
    readonly footer: AppFooter | null;
}

/** The model over one zip format, told whether this system keeps names and how it shows them. */
const converter = (archives: ZipFormat, namesKept: boolean, colonsAsSlashes: boolean): ConverterModel =>
    new ConverterModel(
        new InspectUseCase(new BrowserIntake(), archives, (name) => keepsName(name, navigator)),
        new ExportUseCase(archives, new BrowserDelivery(document, navigator)),
        namesKept,
        colonsAsSlashes,
    );

/** Puts the converter together in `root` for the element `host`, and gives back what takes it apart. */
export const compose = (root: ShadowRoot, host: HTMLElement, slots: Slots): (() => void) =>
    showApp(root, {
        model: converter(new ZipFormat(() => new Date()), keepsNames(navigator), showsColonsAsSlashes(navigator)),
        page: new PageLanguage({
            host,
            root: document.documentElement,
            languages: navigator.languages,
            observe: observeLanguage,
        }),
        send: (detail) => host.dispatchEvent(new CustomEvent(EVENT, { detail, bubbles: true, composed: true })),
        ...slots,
    });
