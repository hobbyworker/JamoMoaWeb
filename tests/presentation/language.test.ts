import { describe, expect, it } from "vitest";
import { followPage, languageOf, pickLanguage, type Language, type PageReading } from "$presentation";

describe("languageOf", () => {
    it("finds the language of a code as pages and browsers write it", () => {
        const codes = ["ko", "ko-KR", "KO_kr", " ja-JP ", "vi", "vi-VN", "en-GB"];
        expect(codes.map(languageOf)).toEqual(["ko", "ko", "ko", "ja", "vi", "vi", "en"]);
    });

    it("finds none for a language it doesn't speak", () => {
        expect(["fr", "zh-TW", "pt-br", "ar", "xx", "", "  "].map(languageOf)).toEqual(Array(7).fill(null));
    });
});

describe("pickLanguage", () => {
    it("speaks the page's language, whatever the browser's", () => {
        expect(pickLanguage({ declared: "ja-JP", browser: ["ko"] })).toBe("ja");
    });

    it("speaks English on a page in a language it doesn't speak", () => {
        expect(pickLanguage({ declared: "fr", browser: ["ko"] })).toBe("en");
    });

    it("speaks the browser's first language it knows when no element says one, else English", () => {
        expect(pickLanguage({ declared: null, browser: ["fr", "vi-VN", "ko"] })).toBe("vi");
        expect(pickLanguage({ declared: null, browser: ["fr"] })).toBe("en");
        expect(pickLanguage({ declared: null, browser: [] })).toBe("en");
    });
});

describe("followPage", () => {
    it("shows the page's language now and at each change, until it is stopped", () => {
        let run: ((reading: PageReading) => void) | null = null;
        const shown: Language[] = [];
        const stop = followPage(
            {
                read: () => ({ declared: "ko", browser: [] }),
                watch: (heard) => {
                    run = heard;
                    return () => (run = null);
                },
            },
            (language) => shown.push(language),
        );
        const change = (declared: string) => run?.({ declared, browser: [] });
        change("ja");
        stop();
        change("vi");
        expect(shown).toEqual(["ko", "ja"]);
    });
});
