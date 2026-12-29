import { resolveObjectURL } from "node:buffer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlobContent } from "../../src/data/content";
import { BrowserDelivery, keepsName, keepsNames } from "../../src/data/delivery";

describe("keepsNames", () => {
    it("doesn't trust a download's name on Apple's systems", () => {
        const safari =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15";
        const chromeOnMac =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
        const iPhone =
            "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
        for (const userAgent of [safari, chromeOnMac, iPhone]) expect(keepsNames({ userAgent })).toBe(false);
    });

    it("trusts it elsewhere", () => {
        const edge =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0";
        const linux = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
        for (const userAgent of [edge, linux]) expect(keepsNames({ userAgent })).toBe(true);
    });
});

describe("keepsName", () => {
    const linux = "Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0";
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0";

    it("doesn't trust any browser with a full stop at the start", () => {
        for (const name of [".설정", ".env.local", "..."]) expect(keepsName(name, { userAgent: linux })).toBe(false);
        for (const name of ["설정", "a.b", "메모."]) expect(keepsName(name, { userAgent: linux })).toBe(true);
    });

    it("trusts none on Apple's systems", () => {
        for (const name of [".설정", "설정"]) expect(keepsName(name, { userAgent: mac })).toBe(false);
    });
});

describe("BrowserDelivery", () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => {
        vi.runAllTimers();
        vi.useRealTimers();
    });

    const CHROME =
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36";
    const text = "회의록\n둘째 줄\n";

    /** What the browser is handed for `blob` under `name`: the link the page clicks, and what its address holds. */
    const handed = (blob: Blob, name: string) => {
        const clicked: { name: string; content: Blob | undefined }[] = [];
        const link = {
            href: "",
            download: "",
            hidden: false,
            click: () =>
                clicked.push({ name: link.download, content: resolveObjectURL(link.href) as Blob | undefined }),
            remove: () => undefined,
        };
        const page = { createElement: () => link, body: { append: () => undefined } } as unknown as Document;
        new BrowserDelivery(page, { userAgent: CHROME }).deliver(new BlobContent(blob), name);
        const [only] = clicked;
        if (clicked.length !== 1 || only?.content === undefined) throw new Error("Not one download");
        return { name: only.name, type: only.content.type, content: only.content };
    };

    it("gives a file without an extension a type that has none, so the browser adds none to its name", async () => {
        for (const type of ["", "text/plain", "image/png"]) {
            // The last has none once the browser has taken off the full stop at its end.
            for (const name of ["읽어 보기", "README", "메모."]) {
                const download = handed(new Blob([text], { type }), name);
                expect(download).toMatchObject({ name, type: "application/x-no-extension" });
                expect(await download.content.text()).toBe(text);
            }
        }
    });

    it("leaves the type of one with an extension as it is", async () => {
        const names = {
            "회의록.txt": "text/plain",
            "3. 회의 자료": "",
            "아카이브.zip": "application/zip",
        };
        for (const [name, type] of Object.entries(names)) {
            const download = handed(new Blob([text], { type }), name);
            expect(download).toMatchObject({ name, type });
            expect(await download.content.text()).toBe(text);
        }
    });
});
