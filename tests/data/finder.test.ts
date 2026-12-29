import { describe, expect, it } from "vitest";
import { showsColonsAsSlashes } from "../../src/data/finder";

const SAFARI =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15";

describe("showsColonsAsSlashes", () => {
    it("is so in every browser on a Mac", () => {
        const chrome =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
        const firefox = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0";
        for (const userAgent of [SAFARI, chrome, firefox]) {
            expect(showsColonsAsSlashes({ userAgent, maxTouchPoints: 0 })).toBe(true);
        }
    });

    it("isn't on an iPhone, nor on an iPad — whose browser says it is a Mac's", () => {
        const iPhone =
            "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1";
        expect(showsColonsAsSlashes({ userAgent: iPhone, maxTouchPoints: 5 })).toBe(false);
        expect(showsColonsAsSlashes({ userAgent: SAFARI, maxTouchPoints: 5 })).toBe(false);
    });

    it("isn't on other systems", () => {
        const edge =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0";
        const linux = "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0";
        for (const userAgent of [edge, linux]) {
            expect(showsColonsAsSlashes({ userAgent, maxTouchPoints: 0 })).toBe(false);
        }
    });
});
