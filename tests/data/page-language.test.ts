import { describe, expect, it } from "vitest";
import { PageLanguage, type PageElement } from "../../src/data/page-language";

const element = (lang: string | null, parentElement: PageElement | null = null): PageElement => ({
    parentElement,
    getAttribute: (name) => (name === "lang" ? lang : null),
});

function page(host: PageElement, root: PageElement, languages: readonly string[] = []) {
    let changed: (() => void) | null = null;
    return {
        language: new PageLanguage({
            host,
            root,
            languages,
            observe: (_host, _root, run) => {
                changed = run;
                return { disconnect: () => (changed = null) };
            },
        }),
        change: () => changed?.(),
    };
}

describe("PageLanguage", () => {
    it("reads the element's own language before its ancestors'", () => {
        const root = element("ko");
        expect(page(element(" ja ", element("vi", root)), root).language.read().declared).toBe("ja");
        expect(page(element(null, element("vi", root)), root).language.read().declared).toBe("vi");
    });

    it("skips missing and empty ones, up to the document's", () => {
        const root = element("ko");
        expect(page(element("", element(null, root)), root).language.read().declared).toBe("ko");
        // Inside another element's shadow root, the ancestors end before <html>.
        expect(page(element(null), root).language.read().declared).toBe("ko");
    });

    it("says none when no element does, and gives the browser's languages as they are", () => {
        const reading = page(element(null), element(""), ["ko-KR", "en"]).language.read();
        expect(reading).toEqual({ declared: null, browser: ["ko-KR", "en"] });
    });

    it("hears the page change it until it is stopped", () => {
        let lang = "ko";
        const root: PageElement = { parentElement: null, getAttribute: () => lang };
        const { language, change } = page(element(null, root), root);
        const heard: (string | null)[] = [];
        const stop = language.watch((reading) => heard.push(reading.declared));
        lang = "ja";
        change();
        stop();
        lang = "vi";
        change();
        expect(heard).toEqual(["ja"]);
    });
});
