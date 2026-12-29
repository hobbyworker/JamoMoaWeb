// Which language the converter speaks: one of its own for the language the page around it says it is in, and only when
// no element says one, the browser's; else English.

/** The languages the converter speaks — the macOS app's, all written left to right. */
export const LANGUAGES = ["en", "ko", "ja", "vi"] as const;
export type Language = (typeof LANGUAGES)[number];

/** What the page says of its language. */
export interface PageReading {
    /** The `lang` of the element or its nearest ancestor that says one, as written. Null: none does. */
    readonly declared: string | null;
    /** The browser's languages, most wanted first. */
    readonly browser: readonly string[];
}

/** Where the page's language is read, and heard changing. */
export interface LanguageSource {
    read(): PageReading;
    /** Hears each change; gives back what stops it. */
    watch(run: (reading: PageReading) => void): () => void;
}

/** One of the converter's languages for a code as pages and browsers write it — `ko`, `ko-KR`, `JA_jp` — or null. */
export function languageOf(code: string): Language | null {
    const base = code.trim().toLowerCase().replace("_", "-").split("-")[0];
    return LANGUAGES.find((language) => language === base) ?? null;
}

/** The language to speak on a page that reads so. A page in a language the converter doesn't speak gets English. */
export function pickLanguage(reading: PageReading): Language {
    if (reading.declared !== null) return languageOf(reading.declared) ?? "en";
    for (const code of reading.browser) {
        const language = languageOf(code);
        if (language !== null) return language;
    }
    return "en";
}

/** Calls `show` with the language to speak, now and each time the page changes it; gives back what stops it. */
export function followPage(page: LanguageSource, show: (language: Language) => void): () => void {
    show(pickLanguage(page.read()));
    return page.watch((reading) => show(pickLanguage(reading)));
}
