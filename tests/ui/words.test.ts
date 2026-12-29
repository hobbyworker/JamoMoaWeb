import { describe, expect, it } from "vitest";
import screen from "../../src/ui/App.svelte?raw";
import { LANGUAGES } from "$presentation";
import { fill, Words } from "../../src/ui/words.svelte";

const TABLES = import.meta.glob<Record<string, string>>("../../src/ui/l10n/*.json", {
    eager: true,
    import: "default",
});

const tableOf = (language: string) => TABLES[`../../src/ui/l10n/${language}.json`];

/** Every message the screen asks for — the literals it hands `t` and `counted`, and its word tables. */
function askedFor(source: string): Set<string> {
    const literal = String.raw`"((?:[^"\\]|\\.)*)"`;
    const asked = new Set<string>();
    for (const [, message] of source.matchAll(new RegExp(String.raw`\bt\(\s*${literal}`, "g"))) {
        if (message !== undefined) asked.add(message);
    }
    for (const [, one, many] of source.matchAll(
        new RegExp(String.raw`counted\(\s*[^,]+,\s*${literal},\s*${literal}`, "g"),
    )) {
        if (one !== undefined) asked.add(one);
        if (many !== undefined) asked.add(many);
    }
    // The screen's word tables — `const PROBLEMS: Record<Problem, string> = { … }` and the like.
    for (const [, table] of source.matchAll(/const [A-Z_]+: Record<\w+, string> = \{([^}]*)\}/g)) {
        for (const [, message] of (table ?? "").matchAll(new RegExp(String.raw`:\s*${literal}`, "g"))) {
            if (message !== undefined) asked.add(message);
        }
    }
    return asked;
}

/** What each value filled in is — by its place among the values, as `fill` reads it. */
function placeholders(text: string): string[] {
    const kinds: string[] = [];
    let next = 0;
    for (const [, position, kind] of text.matchAll(/%(?:(\d+)\$)?(@|lld|d)/g)) {
        kinds[position ? Number(position) - 1 : next++] = kind === "d" ? "lld" : (kind ?? "");
    }
    return kinds;
}

describe("fill", () => {
    it("fills placeholders in order, or by number where a language puts them in another", () => {
        expect(fill("%@ — %lld", ["a.zip", 3])).toBe("a.zip — 3");
        expect(fill("%2$lld × %1$@", ["a.zip", 3])).toBe("3 × a.zip");
    });

    it("leaves a missing value empty", () => {
        expect(fill("%@ and %@", ["one"])).toBe("one and ");
    });
});

describe("the word tables", () => {
    const asked = askedFor(screen);

    it("are found for what the screen asks", () => {
        expect(asked.size).toBeGreaterThan(30);
        expect(asked).toContain("Choose files");
        expect(asked).toContain("This zip is damaged and can't be read.");
        expect(asked).toContain("kept — can't be read");
    });

    it("exist for every language but English, the messages themselves", () => {
        const languages = Object.keys(TABLES).map((path) => /([^/]+)\.json$/.exec(path)?.[1]);
        expect(languages.sort()).toEqual(LANGUAGES.filter((language) => language !== "en").sort());
    });

    it.each(LANGUAGES.filter((language) => language !== "en"))(
        "%s words every message the screen asks for, and nothing else",
        (language) => {
            expect(Object.keys(tableOf(language) ?? {}).sort()).toEqual([...asked].sort());
        },
    );

    it.each(LANGUAGES.filter((language) => language !== "en"))("%s fills in what each message fills in", (language) => {
        for (const [message, words] of Object.entries(tableOf(language) ?? {})) {
            expect.soft(words.trim(), message).not.toBe("");
            expect.soft(placeholders(words), `${language}: ${message}`).toEqual(placeholders(message));
        }
    });
});

describe("Words", () => {
    it("shows a language's words once its table is loaded, and the message itself in English", async () => {
        const words = new Words();
        await words.show("ko");
        expect([words.language, words.t("Choose files")]).toEqual(["ko", "파일 선택"]);
        expect(words.t("Downloads as %@", "사진.zip")).toBe("내려받을 파일: 사진.zip");
        await words.show("en");
        expect([words.language, words.t("Choose files")]).toEqual(["en", "Choose files"]);
    });

    it("is ready to be drawn only once the first language's words are there", async () => {
        const words = new Words();
        const shown = words.show("ko");
        expect(words.ready).toBe(false);
        await shown;
        expect([words.ready, words.language]).toEqual([true, "ko"]);
    });

    it("keeps the latest choice when an earlier one loads after it", async () => {
        const words = new Words();
        await Promise.all([words.show("ko"), words.show("ja")]);
        expect(words.language).toBe("ja");

        const back = new Words();
        await Promise.all([back.show("ko"), back.show("en")]);
        expect(back.language).toBe("en");
    });

    it("keeps the language shown when it is chosen again while another loads", async () => {
        const words = new Words();
        await words.show("ko");
        await Promise.all([words.show("ja"), words.show("ko")]);
        expect([words.language, words.t("Choose files")]).toEqual(["ko", "파일 선택"]);
    });
});
