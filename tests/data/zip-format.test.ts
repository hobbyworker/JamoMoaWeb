import { describe, expect, it } from "vitest";
import { failed } from "$domain";
import { BlobContent } from "../../src/data/content";
import { ZipFormat } from "../../src/data/zip-format";

const format = new ZipFormat(() => new Date(2026, 11, 11));
const nothing = () => {};

/** A blob gone since it was picked: every read is rejected with `refusal`. */
function gone(refusal: Error): Blob {
    const blob = new Blob(["gone since it was picked, twenty-two bytes and more"]);
    const refuse = () => Promise.reject(refusal);
    blob.arrayBuffer = refuse;
    blob.slice = () => gone(refusal);
    blob.stream = () => new ReadableStream({ pull: refuse });
    return blob;
}

describe("ZipFormat", () => {
    // Chromium rejects a stream's read with a TypeError, and a whole read with a DOMException.
    it.each([
        ["a TypeError", new TypeError("network error")],
        ["a DOMException", new DOMException("The file could not be read", "NotReadableError")],
    ])("says a file couldn't be read when the browser refuses it with %s", async (_name, refusal) => {
        const content = new BlobContent(gone(refusal));
        expect(await format.pack([{ path: "가.txt", content }], [], nothing)).toEqual(failed("unreadable"));
        expect(await format.open(content)).toEqual(failed("unreadable"));
    });

    it("doesn't take a mistake for a file that couldn't be read", async () => {
        const content = new BlobContent(new Blob(["1"]));
        const mistaken = () => {
            throw new TypeError("a mistake");
        };
        await expect(format.pack([{ path: "a.txt", content }], [], mistaken)).rejects.toThrow("a mistake");
    });
});
