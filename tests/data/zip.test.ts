import { describe, expect, it } from "vitest";
import { crc32 } from "../../src/data/crc32";
import { Field, Flag, hasField, readZip, type ZipEntry, type ZipListing } from "../../src/data/zip-reading";
import { packZip, rewriteZip } from "../../src/data/zip-writing";
import {
    bytesOf,
    CP949_ZIP,
    FINDER_ZIP,
    INFOZIP_ZIP,
    rawZip,
    unicodePathField,
    ZIP64_ZIP,
    type RawEntry,
} from "../fixtures/zips";

const nfd = (text: string) => text.normalize("NFD");
const zipOf = (base64: string) => new Blob([bytesOf(base64)]);

/** Names as a Korean Windows writes them, in CP949. "표" there is two bytes that are valid UTF-8, for "ǥ". */
const cp949 = {
    table: Uint8Array.of(0xc7, 0xa5, 0x2e, 0x78, 0x6c, 0x73, 0x78),
    report: Uint8Array.of(0xba, 0xb8, 0xb0, 0xed, 0xbc, 0xad, 0x2e, 0x74, 0x78, 0x74),
};
const MS_DOS = 0;
const UNIX = 3;

/** The zip again with every name as it was read, as bytes. */
async function sameAgain(listing: ZipListing): Promise<Uint8Array<ArrayBuffer>> {
    const made = await rewriteZip(
        listing,
        listing.entries.map((entry) => entry.path),
    );
    if (!made.ok) throw new Error(`not written: ${made.failure}`);
    return new Uint8Array(await made.value.arrayBuffer());
}

async function listingOf(blob: Blob): Promise<ZipListing> {
    const read = await readZip(blob);
    if (!read.ok) throw new Error(`not read: ${read.failure}`);
    return read.value;
}

/** An entry's data as it was put in: inflated when it was deflated. */
async function dataOf(listing: ZipListing, entry: ZipEntry): Promise<Uint8Array> {
    const start = listing.prefix + entry.record.offset;
    const header = new DataView(await listing.blob.slice(start, start + 30).arrayBuffer());
    const dataStart = start + 30 + header.getUint16(26, true) + header.getUint16(28, true);
    const raw = listing.blob.slice(dataStart, dataStart + entry.record.compressedSize);
    if (entry.record.method === 0) return new Uint8Array(await raw.arrayBuffer());
    return new Uint8Array(
        await new Response(raw.stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer(),
    );
}

/** The zip again with every name composed, read back. */
async function composedAgain(listing: ZipListing): Promise<ZipListing> {
    const made = await rewriteZip(
        listing,
        listing.entries.map((entry) => entry.path.normalize("NFC")),
    );
    if (!made.ok) throw new Error(`not written: ${made.failure}`);
    return listingOf(made.value);
}

/** Every entry's data, checked against its CRC. */
async function checkedData(listing: ZipListing): Promise<string[]> {
    const texts: string[] = [];
    for (const entry of listing.entries) {
        const data = await dataOf(listing, entry);
        expect(crc32(data)).toBe(entry.record.crc);
        texts.push(new TextDecoder().decode(data));
    }
    return texts;
}

describe("reading", () => {
    it("reads Finder's zip — UTF-8 names without the flag — with its __MACOSX folder", async () => {
        const listing = await listingOf(zipOf(FINDER_ZIP));
        expect(listing.entries.map((entry) => [entry.path, entry.isFolder, entry.readable])).toEqual([
            [nfd("한글"), true, true],
            [nfd("한글/ế.txt"), false, true],
            [nfd("한글/자모.txt"), false, true],
            ["한글/한.txt".replace("한글", nfd("한글")), false, true],
            [nfd("한글") + "/readme.txt", false, true],
            ["__MACOSX", true, true],
            [`__MACOSX/${nfd("한글")}`, true, true],
            [`__MACOSX/${nfd("한글")}/._readme.txt`, false, true],
            [nfd("한글/が.txt"), false, true],
        ]);
        expect(listing.entries.every((entry) => (entry.record.flags & Flag.UTF8) === 0)).toBe(true);
    });

    it("reads Zip64's end records", async () => {
        const listing = await listingOf(zipOf(ZIP64_ZIP));
        expect(listing.entries).toHaveLength(6);
        expect(listing.entries[0]?.path).toBe("한글");
        expect(listing.entries[1]?.path).toBe(`한글/${nfd("ế.txt")}`);
    });

    it("leaves names in an old code page unread, and shows what it can of them", async () => {
        const listing = await listingOf(zipOf(CP949_ZIP));
        expect(listing.entries.map((entry) => entry.readable)).toEqual([false, false]);
        expect(listing.entries[1]?.isFolder).toBe(false);
        // Shown as near as they can be: what isn't UTF-8 as U+FFFD, the rest — "/" and the extension — as it is.
        expect(listing.entries[0]?.path).toMatch(/^\uFFFD+\.txt$/);
        expect(listing.entries[1]?.path).toMatch(/^\uFFFD+\/\uFFFD+\.jpg$/);
    });

    it("takes a name that reads as UTF-8 by chance for what the names beside it are", async () => {
        const told = async (...entries: RawEntry[]) =>
            (await listingOf(new Blob([rawZip(entries)]))).entries.map((entry) => [entry.path, entry.readable]);
        // Alone it can only be read as it stands; beside a name that isn't UTF-8, neither is read.
        expect(await told({ name: cp949.table })).toEqual([["ǥ.xlsx", true]]);
        expect(await told({ name: cp949.table }, { name: cp949.report })).toEqual([
            ["ǥ.xlsx", false],
            [expect.stringMatching(/^\uFFFD+\.txt$/), false],
        ]);
        // What the zip marks, and plain ASCII, are read whatever the others are.
        const marked = new TextEncoder().encode(nfd("한글.txt"));
        const ascii = new TextEncoder().encode("readme.txt");
        expect(await told({ name: cp949.report }, { name: marked, flags: Flag.UTF8 }, { name: ascii })).toEqual([
            [expect.stringMatching(/^\uFFFD+\.txt$/), false],
            [nfd("한글.txt"), true],
            ["readme.txt", true],
        ]);
        // And a name marked UTF-8 that isn't is not read, without a word on the others.
        expect(await told({ name: cp949.report, flags: Flag.UTF8 }, { name: marked })).toEqual([
            [expect.stringMatching(/^\uFFFD+\.txt$/), false],
            [nfd("한글.txt"), true],
        ]);
    });

    it("reads Info-ZIP's Unicode copy of a name when it is that name's", async () => {
        const copy = unicodePathField(cp949.report, nfd("보고서.txt"));
        const other = unicodePathField(cp949.table, "표.xlsx");
        const listing = await listingOf(
            new Blob([rawZip([{ name: cp949.report, extra: copy }, { name: cp949.table }])]),
        );
        // The copy is read, and says nothing of the name beside it — which reads as UTF-8 here.
        expect(listing.entries.map((entry) => [entry.path, entry.readable, entry.portable])).toEqual([
            [nfd("보고서.txt"), true, false],
            ["ǥ.xlsx", true, false],
        ]);
        // A copy with another name's check is some other name's.
        const mismatched = await listingOf(new Blob([rawZip([{ name: cp949.report, extra: other }])]));
        expect(mismatched.entries[0]?.readable).toBe(false);
    });

    it("finds Zip64's end record behind bytes that aren't the zip's", async () => {
        const plain = await listingOf(zipOf(ZIP64_ZIP));
        const behind = await listingOf(new Blob([new Uint8Array(1234).fill(0x4d), bytesOf(ZIP64_ZIP)]));
        expect([plain.prefix, behind.prefix]).toEqual([0, 1234]);
        expect(behind.entries.map((entry) => entry.path)).toEqual(plain.entries.map((entry) => entry.path));
        expect(await checkedData(behind)).toEqual(await checkedData(plain));
        expect(await checkedData(await composedAgain(behind))).toEqual(await checkedData(plain));
    });

    it("knows a backslash between names only in an entry made on Windows", async () => {
        const splits = async (base64: string, host: number) => {
            const bytes = bytesOf(base64);
            const listing = await listingOf(new Blob([bytes]));
            const end = bytes.length - 22 - listing.comment.length;
            const directory = new DataView(bytes.buffer).getUint32(end + 16, true);
            // The first entry's "made by": the version, then the system.
            bytes[directory + 5] = host;
            return (await listingOf(new Blob([bytes]))).entries.map((entry) => entry.backslashSplits).slice(0, 2);
        };
        expect(await splits(FINDER_ZIP, 3)).toEqual([false, false]);
        expect(await splits(FINDER_ZIP, 0)).toEqual([true, false]);
        expect(await splits(FINDER_ZIP, 10)).toEqual([true, false]);
    });

    it("tells what isn't a zip, and a zip cut short", async () => {
        expect(await readZip(new Blob(["not a zip at all, just some words"]))).toEqual({
            ok: false,
            failure: "notAnArchive",
        });
        const bytes = bytesOf(FINDER_ZIP);
        const cut = new Blob([bytes.slice(0, 200), bytes.slice(bytes.length - 22)]);
        expect((await readZip(cut)).ok).toBe(false);
    });
});

describe("rewriting", () => {
    it("composes every name in Finder's zip and keeps every byte of data", async () => {
        const before = await listingOf(zipOf(FINDER_ZIP));
        const after = await composedAgain(before);
        expect(after.entries.map((entry) => entry.path)).toEqual(
            before.entries.map((entry) => entry.path.normalize("NFC")),
        );
        expect(await checkedData(after)).toEqual(await checkedData(before));
    });

    it("marks a composed name UTF-8 and leaves the others' bytes and flags", async () => {
        const before = await listingOf(zipOf(FINDER_ZIP));
        const after = await composedAgain(before);
        for (const [index, entry] of after.entries.entries()) {
            const original = before.entries[index];
            if (!original) throw new Error("an entry went missing");
            if (original.path === entry.path && original.portable) {
                expect(entry.record.name).toEqual(original.record.name);
                expect(entry.record.flags).toBe(original.record.flags);
            } else {
                expect(entry.record.flags).toBe(original.record.flags | Flag.UTF8);
            }
            expect([entry.record.crc, entry.record.time, entry.record.date, entry.record.externalAttributes]).toEqual([
                original.record.crc,
                original.record.time,
                original.record.date,
                original.record.externalAttributes,
            ]);
        }
    });

    it("marks a composed name UTF-8 when the zip didn't — the same name, read right elsewhere", async () => {
        const before = await listingOf(zipOf(ZIP64_ZIP));
        expect([before.entries[0]?.path, before.entries[0]?.portable]).toEqual(["한글", false]);
        const after = await composedAgain(before);
        expect(after.entries[0]?.path).toBe("한글");
        expect(after.entries.every((entry) => entry.portable)).toBe(true);
    });

    it("rewrites the stored zip and the Zip64 one", async () => {
        for (const fixture of [INFOZIP_ZIP, ZIP64_ZIP]) {
            const before = await listingOf(zipOf(fixture));
            const after = await composedAgain(before);
            expect(after.entries.map((entry) => entry.path)).toEqual(
                before.entries.map((entry) => entry.path.normalize("NFC")),
            );
            expect(await checkedData(after)).toEqual(await checkedData(before));
        }
    });

    it("gives a zip with nothing it can read back byte for byte", async () => {
        const before = await listingOf(zipOf(CP949_ZIP));
        const made = await rewriteZip(
            before,
            before.entries.map((entry) => entry.path),
        );
        if (!made.ok) throw new Error("not written");
        expect(new Uint8Array(await made.value.arrayBuffer())).toEqual(bytesOf(CP949_ZIP));
    });

    it("marks a name it didn't change only where names are UTF-8 — elsewhere the bytes stay as they are", async () => {
        // Made on a Mac or Linux, an unmarked name that reads as UTF-8 is UTF-8: marked, other systems read it too.
        const onUnix = await listingOf(new Blob([rawZip([{ name: cp949.table, host: UNIX, data: "x" }])]));
        expect(onUnix.entries.map((entry) => entry.portable)).toEqual([false]);
        const marked = await listingOf(new Blob([await sameAgain(onUnix)]));
        expect(marked.entries.map((entry) => [entry.path, entry.record.flags & Flag.UTF8])).toEqual([
            ["ǥ.xlsx", Flag.UTF8],
        ]);
        // Made on Windows it may be a code page's name after all: the zip comes back byte for byte.
        const bytes = rawZip([{ name: cp949.table, host: MS_DOS, data: "x" }]);
        const onWindows = await listingOf(new Blob([bytes]));
        expect(onWindows.entries.map((entry) => [entry.readable, entry.portable])).toEqual([[true, true]]);
        expect(await sameAgain(onWindows)).toEqual(bytes);
        // Beside a name that isn't UTF-8 none is read, so none is written again — wherever it was made.
        const mixed = rawZip([
            { name: cp949.table, host: UNIX, data: "x" },
            { name: cp949.report, host: UNIX, data: "y" },
        ]);
        expect(await sameAgain(await listingOf(new Blob([mixed])))).toEqual(mixed);
    });

    it("writes a name read from its Unicode copy as UTF-8, marked, without the copy", async () => {
        const copy = unicodePathField(cp949.report, nfd("보고서.txt"));
        const before = await listingOf(new Blob([rawZip([{ name: cp949.report, extra: copy, data: "report\n" }])]));
        const after = await composedAgain(before);
        expect(after.entries.map((entry) => [entry.path, entry.portable])).toEqual([["보고서.txt", true]]);
        expect(after.entries[0]?.record.name).toEqual(new TextEncoder().encode("보고서.txt"));
        expect(hasField(after.entries[0]?.record.extra ?? copy, Field.UNICODE_PATH)).toBe(false);
        expect(await checkedData(after)).toEqual(["report\n"]);
    });

    it("leaves out the entries it is told to, and the rest read as before", async () => {
        const before = await listingOf(zipOf(FINDER_ZIP));
        const leftOut = (path: string) => path.startsWith("__MACOSX");
        expect(before.entries.some((entry) => leftOut(entry.path))).toBe(true);
        const paths = before.entries.map((entry) => (leftOut(entry.path) ? null : entry.path.normalize("NFC")));
        const made = await rewriteZip(before, paths);
        if (!made.ok) throw new Error("not written");
        const after = await listingOf(made.value);
        expect(after.entries.map((entry) => entry.path)).toEqual(paths.filter((path) => path !== null));
        const kept = before.entries.filter((entry) => !leftOut(entry.path));
        expect(await checkedData(after)).toEqual(await checkedData({ ...before, entries: kept }));
    });
});

describe("packing", () => {
    it("packs files and folders under UTF-8 names, the data stored as it is", async () => {
        const modified = new Date(2026, 11, 11, 9, 30, 42);
        const blob = await packZip(
            [
                { path: "사진/가족.txt", blob: new Blob(["family\n"]), modified },
                { path: "readme.txt", blob: new Blob(["read me\n"]), modified },
            ],
            ["사진", "사진/빈 폴더"],
            modified,
        );
        const listing = await listingOf(blob);
        expect(listing.entries.map((entry) => [entry.path, entry.isFolder])).toEqual([
            ["사진", true],
            ["사진/빈 폴더", true],
            ["사진/가족.txt", false],
            ["readme.txt", false],
        ]);
        expect(listing.entries.every((entry) => (entry.record.flags & Flag.UTF8) !== 0)).toBe(true);
        expect((await checkedData(listing)).slice(2)).toEqual(["family\n", "read me\n"]);
        expect(listing.entries[2]?.record.date).toBe(((2026 - 1980) << 9) | (12 << 5) | 11);
        expect(listing.entries[2]?.record.time).toBe((9 << 11) | (30 << 5) | 21);
    });

    it("writes Zip64's end records for more entries than the classic one counts, and reads them back", async () => {
        const modified = new Date(2026, 11, 11);
        const folders = Array.from({ length: 0xffff }, (_, index) => `f${String(index).padStart(5, "0")}`);
        const blob = await packZip([{ path: "가.txt", blob: new Blob(["last\n"]), modified }], folders, modified);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const end = new DataView(bytes.buffer, bytes.length - 22);
        // The classic end record says to look in Zip64's, whose locator is right before it.
        expect([end.getUint16(8, true), end.getUint16(10, true), end.getUint32(16, true)]).toEqual([
            0xffff, 0xffff, 0xffffffff,
        ]);
        expect(new DataView(bytes.buffer, bytes.length - 42).getUint32(0, true)).toBe(0x07064b50);
        const listing = await listingOf(blob);
        expect(listing.entries).toHaveLength(0x10000);
        expect([listing.entries[0]?.path, listing.entries[0xfffe]?.path, listing.entries[0xffff]?.path]).toEqual([
            "f00000",
            "f65534",
            "가.txt",
        ]);
        expect(await checkedData({ ...listing, entries: listing.entries.slice(-1) })).toEqual(["last\n"]);
    });

    it("tells how many of all the files' bytes it has read", async () => {
        const modified = new Date(2026, 11, 11);
        const heard: [number, number][] = [];
        await packZip(
            [
                { path: "a.txt", blob: new Blob(["12345"]), modified },
                { path: "b.txt", blob: new Blob(["678"]), modified },
            ],
            [],
            modified,
            (done, total) => heard.push([done, total]),
        );
        expect(heard.at(-1)).toEqual([8, 8]);
        expect(heard.every(([done], index) => done >= (heard[index - 1]?.[0] ?? 0))).toBe(true);
    });
});

describe("crc32", () => {
    it("gives the check value of the standard test string", () => {
        expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    });

    it("continues across parts", () => {
        const whole = crc32(new TextEncoder().encode("123456789"));
        expect(crc32(new TextEncoder().encode("6789"), crc32(new TextEncoder().encode("12345")))).toBe(whole);
    });
});
