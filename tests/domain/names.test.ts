import { describe, expect, it } from "vitest";
import {
    appOf,
    composed,
    composedPath,
    freeName,
    hasExtension,
    isMacOnly,
    leafOf,
    namesApart,
    windowsName,
    windowsPath,
} from "$domain";

const nfd = (text: string) => text.normalize("NFD");

describe("composed", () => {
    it("composes to NFC and leaves the rest", () => {
        expect(composed(nfd("사진/한글 문서.hwp"))).toBe("사진/한글 문서.hwp");
        expect(composed(nfd("が"))).toBe("が");
        expect(composed(nfd("ế.txt"))).toBe("ế.txt");
        // A name with only a part taken apart, one composed already, and one with nothing to compose.
        expect(composed(`한${nfd("글")}`)).toBe("한글");
        expect(["한글.txt", "readme.txt", ""].map(composed)).toEqual(["한글.txt", "readme.txt", ""]);
    });

    it("leaves a character NFC would replace for good as it is, and composes the name around it", () => {
        expect(composed(`\uFA19${nfd("ガイド 한글")}.txt`)).toBe("\uFA19ガイド 한글.txt");
        for (const one of ["\uFA19", "\uF90A", "\u2126", "\u212A", "\u212B", "\u{2F800}"]) {
            expect(composed(`${nfd("한")}${one}${nfd("글")}`)).toBe(`한${one}글`);
            // The standard form replaces it, which is what is kept from happening.
            expect(one.normalize("NFC")).not.toBe(one);
        }
        expect(composedPath(`\uFA19社/${nfd("가족")}.jpg`)).toBe("\uFA19社/가족.jpg");
        expect(windowsName(`\uFA19${nfd("한")}?.txt`)).toBe("\uFA19한_.txt");
        // 神 as a compatibility ideograph (U+FA19), the ohm sign, an ideograph beyond the first plane: nothing to compose.
        for (const name of ["\uFA19.txt", "\u2126 \u{2F800}.txt", "\uFA19한.txt"]) expect(composed(name)).toBe(name);
    });
});

describe("freeName", () => {
    const beside =
        (...taken: string[]) =>
        (name: string) =>
            taken.includes(name);

    it("gives the name itself while it is free, then the first number that is", () => {
        expect(freeName("a.txt", false, beside())).toBe("a.txt");
        expect(freeName("a.txt", false, beside("a.txt"))).toBe("a 2.txt");
        expect(freeName("a.txt", false, beside("a.txt", "a 2.txt"))).toBe("a 3.txt");
    });

    it("puts the number before a file's extension — what follows the last full stop, unless that is no extension", () => {
        const numbered = (name: string) => freeName(name, false, beside(name));
        expect(["a.tar.gz", "가.한글", "a..b", ".a.b", "v1.0"].map(numbered)).toEqual([
            "a.tar 2.gz",
            "가 2.한글",
            "a. 2.b",
            ".a 2.b",
            "v1 2.0",
        ]);
        // Nothing after the stop, the stop first, or a space after it.
        expect(["Apple Inc.", ".env", "Apple Inc. Report", "a.txt ", "1.2.3 final"].map(numbered)).toEqual([
            "Apple Inc. 2",
            ".env 2",
            "Apple Inc. Report 2",
            "a.txt  2",
            "1.2.3 final 2",
        ]);
    });

    it("takes a full stop in a folder's name for part of the name", () => {
        expect(freeName("v1.0", true, beside("v1.0"))).toBe("v1.0 2");
    });
});

describe("namesApart", () => {
    const files = (...names: string[]) => namesApart(names.map((name) => ({ name, isFolder: false })));
    const folders = (...names: string[]) => namesApart(names.map((name) => ({ name, isFolder: true })));

    it("leaves names that are all different as they are", () => {
        expect(files("a.txt", "b.txt", nfd("가.txt"))).toEqual(["a.txt", "b.txt", nfd("가.txt")]);
    });

    it("numbers each after the first of one name — in any case, in either spelling", () => {
        expect(files("a.txt", "a.txt", "A.txt", ".env")).toEqual(["a.txt", "a 2.txt", "A 3.txt", ".env"]);
        expect(files("READ.txt", "Read.txt")).toEqual(["READ.txt", "Read 2.txt"]);
        expect(files("보고서.txt", nfd("보고서.txt"))).toEqual(["보고서.txt", nfd("보고서 2.txt")]);
        expect(folders("v1.0", "v1.0")).toEqual(["v1.0", "v1.0 2"]);
        expect(folders("Apple Inc.", "Apple Inc.")).toEqual(["Apple Inc.", "Apple Inc. 2"]);
    });

    it("never has a name that is nobody else's give way, wherever it comes", () => {
        expect(files("a.txt", "a.txt", "a 2.txt")).toEqual(["a.txt", "a 3.txt", "a 2.txt"]);
        expect(files("a.txt", "a.txt", "a.txt", "A 3.TXT")).toEqual(["a.txt", "a 2.txt", "a 4.txt", "A 3.TXT"]);
    });

    it("tells a file from a folder only by where the number goes", () => {
        expect(
            namesApart([
                { name: "v1.0", isFolder: true },
                { name: "v1.0", isFolder: false },
                { name: "v1.0", isFolder: true },
            ]),
        ).toEqual(["v1.0", "v1 2.0", "v1.0 2"]);
    });
});

describe("composedPath", () => {
    const nfd = (text: string) => text.normalize("NFD");

    it("composes every name in a path, and an app's own name, but not what is inside the app", () => {
        expect(composedPath(nfd("사진/가족.jpg"))).toBe("사진/가족.jpg");
        expect(composedPath(nfd("도구/메모장.app"))).toBe("도구/메모장.app");
        expect(composedPath(nfd("도구/메모장.app/Contents/도움말.txt"))).toBe(
            `도구/메모장.app/${nfd("Contents/도움말.txt")}`,
        );
        expect(composedPath(nfd("메모장.APP/속.app/도움말"))).toBe(`메모장.APP/${nfd("속.app/도움말")}`);
        // A folder that only has the letters in its name is no app.
        expect(composedPath(nfd("가.application/나"))).toBe("가.application/나");
    });
});

describe("windowsName", () => {
    it("puts an underscore for each character Windows doesn't allow, and for a space or full stop at the end", () => {
        expect(windowsName('a\\b/c:d*e?f"g<h>i|j')).toBe("a_b_c_d_e_f_g_h_i_j");
        expect(["Icon\r", "끝 ", "끝.", "끝..", ".gitignore", "a b.c"].map(windowsName)).toEqual([
            "Icon_",
            "끝_",
            "끝_",
            "끝._",
            ".gitignore",
            "a b.c",
        ]);
    });

    it("puts one after a name Windows keeps for a device, whatever its case and extension", () => {
        expect(["CON", "aux.txt", "nul.tar.gz", "Com1", "lpt¹.txt", "con .txt", "CONIN$"].map(windowsName)).toEqual([
            "CON_",
            "aux_.txt",
            "nul_.tar.gz",
            "Com1_",
            "lpt¹_.txt",
            "con _.txt",
            "CONIN$_",
        ]);
        const others = ["console.txt", "com0", "com10", "com", "a.con", "_aux", "auxiliary", ".nul"];
        expect(others.map(windowsName)).toEqual(others);
    });

    it("composes first — a letter may have one of them in it, taken apart", () => {
        expect(windowsName("≮".normalize("NFD"))).toBe("≮");
        expect(windowsName("질문?".normalize("NFD"))).toBe("질문_");
    });
});

describe("windowsPath", () => {
    it("fits every name in a path but those inside an app, and tells which weren't allowed", () => {
        expect(windowsPath("a?/b/c*.txt", false)).toEqual({ path: "a_/b/c_.txt", refused: ["a?", "a?/b/c*.txt"] });
        expect(windowsPath("도구?.app/a?.txt", false)).toEqual({ path: "도구_.app/a?.txt", refused: ["도구?.app"] });
        expect(windowsPath("./a/../b.txt", false)).toEqual({ path: "./a/../b.txt", refused: [] });
    });

    it("keeps a backslash that is between two names", () => {
        expect(windowsPath("a\\b?.txt", true)).toEqual({ path: "a\\b_.txt", refused: ["a\\b?.txt"] });
        expect(windowsPath("a\\b.txt", false)).toEqual({ path: "a_b.txt", refused: ["a\\b.txt"] });
    });
});

describe("leafOf and hasExtension", () => {
    it("takes the last part of a path", () => {
        expect(leafOf("a/b/c.txt")).toBe("c.txt");
        expect(leafOf("c.txt")).toBe("c.txt");
    });

    it("knows a zip by its name, whatever the case", () => {
        expect(hasExtension("사진.zip", "zip")).toBe(true);
        expect(hasExtension("PHOTOS.ZIP", "zip")).toBe(true);
        expect(hasExtension("zip.txt", "zip")).toBe(false);
    });
});

describe("appOf", () => {
    it("names the app a path is inside of — the first one, in any case — and none for the app itself", () => {
        expect(appOf("메모장.app/Contents/MacOS/메모장")).toBe("메모장.app");
        expect(appOf("tools/Old.APP/Contents/Info.plist")).toBe("tools/Old.APP");
        expect(appOf("A.app/Contents/Helpers/B.app/x")).toBe("A.app");
        expect(["메모장.app", "tools/readme.txt", "not.application/x", "a.apple/x"].map(appOf)).toEqual([
            null,
            null,
            null,
            null,
        ]);
    });
});

describe("isMacOnly", () => {
    it("knows what only a Mac has a use for, wherever it is", () => {
        const paths = [
            "__MACOSX/사진/._가.jpg",
            "사진/__MACOSX/사진/가",
            "__MACOSX/도구.app/Contents/._가",
            ".DS_Store",
            "사진/.DS_Store",
            "사진/._가.jpg",
            "Icon\r",
            "사진/Icon\r",
        ];
        expect(paths.filter((path) => !isMacOnly(path, false))).toEqual([]);
        expect(["__MACOSX", "사진/__MACOSX"].map((path) => isMacOnly(path, true))).toEqual([true, true]);
    });

    it("leaves names that only look like it", () => {
        const paths = [
            "__MACOSX",
            "__MACOSX.txt",
            "a__MACOSX/b.txt",
            "DS_Store",
            "_a.txt",
            ".gitignore",
            "Icon",
            "Icon.png",
            "사진/a._b",
        ];
        expect(paths.filter((path) => isMacOnly(path, false))).toEqual([]);
    });

    it("leaves everything inside an app — its signature covers it", () => {
        const paths = ["도구.app/.DS_Store", "모음/도구.app/Contents/._가", "도구.app/__MACOSX/a", "도구.app/Icon\r"];
        expect(paths.filter((path) => isMacOnly(path, false))).toEqual([]);
    });
});
