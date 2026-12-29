import { describe, expect, it } from "vitest";
import { savedName } from "../../src/data/saved-name";

const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const webKit = "AppleWebKit/605.1.15 (KHTML, like Gecko)";
const blink = "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
const CHROME = `${mac} ${blink}`;
const EDGE = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${blink} Edg/159.0.0.0`;
const FIREFOX = "Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0";
const SAFARI = `${mac} ${webKit} Version/27.3 Safari/605.1.15`;
const every = [CHROME, EDGE, FIREFOX, SAFARI];

/** Each name on the left, and what `userAgent`'s browser was seen to save it under. */
const saves = (userAgent: string, names: Readonly<Record<string, string>>) => {
    const told = Object.keys(names).map((name) => [name, savedName(name, { userAgent })]);
    expect(Object.fromEntries(told)).toEqual(names);
};

describe("savedName", () => {
    it("is the name itself for one every browser takes", () => {
        for (const userAgent of every) {
            for (const name of ["회의록.txt.zip", "아카이브.zip", "사진 (최종) 2.zip", "質問_a-b.ZIP", "a.b.c.zip"]) {
                expect(savedName(name, { userAgent })).toBe(name);
            }
        }
    });

    it("has _ for a colon in every browser", () => {
        for (const userAgent of every) {
            expect(savedName("비율 16:9.txt.zip", { userAgent })).toBe("비율 16_9.txt.zip");
        }
    });

    it("has _ for what else Chrome doesn't put in a name", () => {
        saves(CHROME, {
            '질문? a*b"c<d>e|f\\g.zip': "질문_ a_b_c_d_e_f_g.zip",
            "a\tb\u200bc\u{1f468}\u200d\u{1f469}.zip": "a_b_c\u{1f468}_\u{1f469}.zip",
            "..a.zip": "a.zip",
            ". a.zip": "_a.zip",
            "~a~.zip": "_a~.zip",
            "100%  a%20b.zip": "100%  a%20b.zip",
        });
    });

    it("has _ for what else Firefox doesn't, and one space for several", () => {
        saves(FIREFOX, {
            '질문? a*b"c<d>e|f\\g.zip': "질문_ a_b_c_d_e_f_g.zip",
            "100%  a%20b.zip": "100_ a_20b.zip",
            " . a\u00a0b\u2028c.zip": "a bc.zip",
            "~a.zip": "~a.zip",
            "바로가기.url": "바로가기.url.download",
            "3. 회의 자료": "3.회의자료",
        });
    });

    it("keeps in Safari what a Mac's file can be called", () => {
        saves(SAFARI, {
            '질문? a*b"c<d>e|f.zip': '질문? a*b"c<d>e|f.zip',
            "a/b\\c.zip": "a_bc.zip",
            "\\a.zip": "\\a.zip",
            "..a.zip": "a.zip",
            "a\u202eb.zip": "a-b.zip",
        });
    });

    it("has in Safari the characters an address's escapes stand for", () => {
        saves(SAFARI, {
            "%EB%B3%B4%EA%B3%A0%EC%84%9C%20최종.zip": "보고서 최종.zip",
            "가%2F나.zip": "가-나.zip",
            "a%2520b.zip": "a b.zip",
            "100% a%20b.zip": "100% a%20b.zip",
        });
    });

    it("is cut short where the browser cuts it, before the extension", () => {
        saves(CHROME, {
            [`${"가".repeat(80)}.zip`]: `${"가".repeat(80)}.zip`,
            [`${"가".repeat(81)}.zip`]: `${"가".repeat(80)}.zip`,
        });
        saves(FIREFOX, {
            [`${"가".repeat(82)}.zip`]: `${"가".repeat(82)}.zip`,
            [`${"가".repeat(83)}.zip`]: `${"가".repeat(82)}.zip`,
        });
        saves(SAFARI, {
            [`${"가".repeat(41)}.zip`]: `${"가".repeat(41)}.zip`,
            [`${"가".repeat(42)}.zip`]: `${"가".repeat(41)}….zip`,
            [`${"각".repeat(28)}.zip`]: `${"각".repeat(27)}….zip`,
            [`${"\u{1f1f0}\u{1f1f7}".repeat(32)}.zip`]: `${"\u{1f1f0}\u{1f1f7}".repeat(30)}….zip`,
        });
    });

    it("has _ for a ~ in Chrome on Windows where the name could be a short one", () => {
        saves(EDGE, {
            "1~3장.txt": "1_3장.txt",
            "1~4[a].txt": "1_4[a].txt",
            "1~3장 정리.txt": "1~3장 정리.txt",
            "1~3장.jpeg": "1~3장.jpeg",
        });
        saves(CHROME, { "1~3장.txt": "1~3장.txt" });
    });

    it("has another extension for a shortcut in Chrome on Windows", () => {
        saves(EDGE, { "바로가기.url": "바로가기.download" });
        saves(CHROME, { "바로가기.url": "바로가기.url" });
    });

    it("goes by Safari's rules in every browser on an iPhone, all being Safari's engine", () => {
        const phone = `Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) ${webKit}`;
        for (const userAgent of [
            `${phone} CriOS/159.0 Mobile/15E148 Safari/604.1`,
            `${phone} FxiOS/162.0 Mobile/15E148`,
        ]) {
            expect(savedName("질문?.zip", { userAgent })).toBe("질문?.zip");
        }
    });
});
