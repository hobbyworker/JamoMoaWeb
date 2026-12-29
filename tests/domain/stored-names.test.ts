import { describe, expect, it } from "vitest";
import { readingsOf, type StoredName } from "$domain";

/** A name the zip says nothing of, more than ASCII, made on a Mac — and what differs from that. */
const name = (given: Partial<StoredName> = {}): StoredName => ({
    flagged: false,
    copied: false,
    ascii: false,
    utf8: true,
    fromUnix: true,
    ...given,
});
const ascii = name({ ascii: true });
const notUtf8 = name({ utf8: false });
const texts = (...names: StoredName[]) => readingsOf(names).map((reading) => reading.text);

describe("readingsOf", () => {
    it("reads the names a zip doesn't mark as UTF-8 when every one of them is", () => {
        expect(texts(name(), name(), ascii)).toEqual(["stored", "stored", "stored"]);
        expect(texts()).toEqual([]);
    });

    it("reads none of them when one isn't — a name can be valid UTF-8 by chance", () => {
        expect(texts(name(), notUtf8, name())).toEqual([null, null, null]);
        expect(texts(notUtf8)).toEqual([null]);
    });

    it("reads plain ASCII whatever the others are", () => {
        expect(texts(ascii, notUtf8)).toEqual(["stored", null]);
    });

    it("goes by the mark where there is one, and lets it say nothing of the others", () => {
        const flagged = name({ flagged: true });
        const copied = name({ copied: true, utf8: false });
        expect(texts(flagged, notUtf8, copied)).toEqual(["stored", null, "copy"]);
        // A name marked UTF-8 that isn't can't be read, and the unmarked ones are still all UTF-8.
        expect(texts(name({ flagged: true, utf8: false }), name())).toEqual([null, "stored"]);
        expect(texts(copied, name())).toEqual(["copy", "stored"]);
    });

    it("has a name written again with the mark only where it was made on a system whose names are UTF-8", () => {
        const portable = (...names: StoredName[]) => readingsOf(names).map((reading) => reading.portable);
        // Marked already, or plain ASCII: nothing to do. Unmarked from a Mac: the mark is what it lacks.
        expect(portable(name({ flagged: true }), ascii, name())).toEqual([true, true, false]);
        // From elsewhere the bytes may be a code page's after all, which the mark would garble.
        expect(portable(name({ fromUnix: false }))).toEqual([true]);
        // The stored name beside a Unicode copy is in another encoding, unless it is plain ASCII.
        expect(portable(name({ copied: true, utf8: false }), name({ copied: true, ascii: true }))).toEqual([
            false,
            true,
        ]);
        // A name that isn't read is never written again.
        expect(readingsOf([notUtf8, name()]).map((reading) => reading.text)).toEqual([null, null]);
    });
});
