// The converter's words. English is the message itself; each other language is a table of its own (l10n/<language>.json),
// loaded when it is chosen — a chunk beside the module — and nothing is drawn until the first is there, so English does
// not flash before the page's language. The page that holds the converter says which language; the converter has no
// choice of its own.

import type { Language } from "$presentation";

type Table = Readonly<Record<string, string>>;

/** Each language but English, as a chunk of its own. */
const LOADERS: Readonly<Record<Exclude<Language, "en">, () => Promise<{ readonly default: Table }>>> = {
    ko: () => import("./l10n/ko.json"),
    ja: () => import("./l10n/ja.json"),
    vi: () => import("./l10n/vi.json"),
};

/** The words one converter shows: its language, and the table for it. */
export class Words {
    language: Language = $state("en");
    /** The first table is there: the converter can be drawn. */
    ready = $state(false);
    #table: Table = $state.raw({});
    #requested: Language | null = null;

    /** Shows the words in `language` — English if its table can't be loaded. */
    async show(language: Language): Promise<void> {
        this.#requested = language;
        if (this.ready && language === this.language) return;
        const loaded = await tableOf(language);
        // A newer choice may have come while this one loaded.
        if (this.#requested !== language) return;
        this.#table = loaded.table;
        this.language = loaded.language;
        this.ready = true;
    }

    /**
     * `message` in the current language, its placeholders filled in order: `%@` and `%lld`, or numbered — `%1$lld`,
     * `%2$@` — where a language puts them in another order.
     */
    t(message: string, ...values: (string | number)[]): string {
        return fill(this.#table[message] ?? message, values);
    }
}

async function tableOf(language: Language): Promise<{ readonly language: Language; readonly table: Table }> {
    if (language === "en") return { language, table: {} };
    try {
        return { language, table: (await LOADERS[language]()).default };
    } catch {
        // The chunk did not load (the network, a page that moved the files): English rather than nothing.
        return { language: "en", table: {} };
    }
}

/** `text` with its placeholders filled. */
export function fill(text: string, values: readonly (string | number)[]): string {
    let next = 0;
    return text.replace(/%(?:(\d+)\$)?(@|lld|d)/g, (_, position: string | undefined) => {
        const index = position ? Number(position) - 1 : next++;
        return String(values[index] ?? "");
    });
}
