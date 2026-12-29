import { mount, unmount } from "svelte";
import { followPage, type ConverterEvent, type ConverterModel, type LanguageSource } from "$presentation";
import App from "./App.svelte";
import type { AppButtonRowItem, AppFooter } from "./props";
import { Words } from "./words.svelte";

/** What the interface is given to draw. */
export interface AppParts {
    readonly model: ConverterModel;
    readonly page: LanguageSource;
    /** Hears each thing that happened — the element sends it to the page. */
    readonly send: (event: ConverterEvent) => void;
    readonly buttonRowItem: AppButtonRowItem | null;
    readonly footer: AppFooter | null;
}

/** Draws the converter in `target`, in the page's language, and gives back what takes it all away. */
export function showApp(target: ShadowRoot, parts: AppParts): () => void {
    const words = new Words();
    const stopFollowing = followPage(parts.page, (language) => void words.show(language));
    const stopSending = parts.model.onEvent(parts.send);
    const app = mount(App, {
        target,
        props: { model: parts.model, words, buttonRowItem: parts.buttonRowItem, footer: parts.footer },
    });
    return () => {
        stopFollowing();
        stopSending();
        void unmount(app);
    };
}
