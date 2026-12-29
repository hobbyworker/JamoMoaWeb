// Reading a zip (PKWARE APPNOTE 6.3): its end record — and Zip64's, past 4 GiB or 65,535 entries — then its central
// directory: every entry's name, sizes and where its data is. Only those are read; an entry's data stays where it is,
// for a copy to point at.

import {
    failed,
    readingsOf,
    succeeded,
    type Archive,
    type ArchiveFailure,
    type Entry,
    type NameReading,
    type Result,
    type StoredName,
} from "$domain";
import { ByteReader, ByteWriter, bytesOf, utf8Shown, utf8Text } from "./bytes";
import { crc32 } from "./crc32";

export const Signature = {
    LOCAL: 0x04034b50,
    CENTRAL: 0x02014b50,
    END: 0x06054b50,
    END64: 0x06064b50,
    LOCATOR: 0x07064b50,
    DESCRIPTOR: 0x08074b50,
} as const;

/** General-purpose flags. */
export const Flag = {
    /** A data descriptor follows the data, with its CRC and sizes. */
    DESCRIPTOR: 0x0008,
    /** The name (and comment) are UTF-8. */
    UTF8: 0x0800,
    /** The central directory is encrypted and the local headers masked. */
    MASKED_DIRECTORY: 0x2000,
} as const;

/** Extra fields this reads. */
export const Field = {
    /** Sizes and an offset too large for their 32-bit fields. */
    ZIP64: 0x0001,
    /** Info-ZIP's UTF-8 name, for a name stored in another encoding. */
    UNICODE_PATH: 0x7075,
} as const;

/** The systems an entry can say it was made on that are Windows: MS-DOS (what most of its tools say), NTFS, VFAT. */
const WINDOWS_HOSTS: readonly number[] = [0, 10, 14];

/** Those whose names are UTF-8 whether a zip says so or not: Unix — what a Mac's tools say too — and OS X. */
const UTF8_HOSTS: readonly number[] = [3, 19];

export const MAX16 = 0xffff;
export const MAX32 = 0xffffffff;

/** An entry as the central directory has it — what a copy of the entry needs besides its data. */
export interface ZipRecord {
    readonly versionMadeBy: number;
    readonly versionNeeded: number;
    readonly flags: number;
    readonly method: number;
    readonly time: number;
    readonly date: number;
    readonly crc: number;
    readonly compressedSize: number;
    readonly size: number;
    /** The name's bytes as stored. */
    readonly name: Uint8Array;
    /** The extra fields but Zip64's, as stored — a copy writes Zip64's afresh. */
    readonly extra: Uint8Array;
    readonly comment: Uint8Array;
    readonly internalAttributes: number;
    readonly externalAttributes: number;
    /** Where its local header starts, counted from the start of the zip itself. */
    readonly offset: number;
}

export interface ZipEntry extends Entry {
    readonly record: ZipRecord;
}

/** A zip, read. */
export class ZipListing implements Archive {
    readonly blob: Blob;
    /** Bytes before the zip itself — a self-extracting program's — by which every offset moves. */
    readonly prefix: number;
    readonly entries: readonly ZipEntry[];
    readonly comment: Uint8Array;

    constructor(blob: Blob, prefix: number, entries: readonly ZipEntry[], comment: Uint8Array) {
        this.blob = blob;
        this.prefix = prefix;
        this.entries = entries;
        this.comment = comment;
    }
}

export interface ExtraField {
    readonly id: number;
    readonly data: Uint8Array;
}

/** The extra fields in `bytes`, and whatever trails them that isn't one — kept, not understood. */
export function extraFields(bytes: Uint8Array): { readonly fields: readonly ExtraField[]; readonly rest: Uint8Array } {
    const reader = new ByteReader(bytes);
    const fields: ExtraField[] = [];
    let at = 0;
    while (reader.has(at, 4) && reader.has(at + 4, reader.u16(at + 2))) {
        const size = reader.u16(at + 2);
        fields.push({ id: reader.u16(at), data: reader.bytes(at + 4, size) });
        at += 4 + size;
    }
    return { fields, rest: bytes.slice(at) };
}

/** `bytes` without the extra fields `ids`: the others, and anything trailing them, as they were. */
export function withoutFields(bytes: Uint8Array, ids: readonly number[]): Uint8Array {
    const { fields, rest } = extraFields(bytes);
    const writer = new ByteWriter();
    for (const field of fields.filter((each) => !ids.includes(each.id))) {
        writer.u16(field.id);
        writer.u16(field.data.length);
        writer.bytes(field.data);
    }
    writer.bytes(rest);
    return writer.finish();
}

/** Whether `bytes` hold the extra field `id`. */
export function hasField(bytes: Uint8Array, id: number): boolean {
    return extraFields(bytes).fields.some((field) => field.id === id);
}

/** The zip in `blob`, or why not. A failure to read the blob itself is thrown — the caller's to turn into a value. */
export async function readZip(blob: Blob): Promise<Result<ZipListing, ArchiveFailure>> {
    if (blob.size < 22) return failed("notAnArchive");
    // The end record is the last 22 bytes and a comment of up to 65,535, with Zip64's locator just before it.
    const tailStart = Math.max(0, blob.size - (22 + MAX16 + 20));
    const tail = new ByteReader(await bytesOf(blob, tailStart, blob.size));
    const end = endRecordIn(tail);
    if (end < 0) return failed("notAnArchive");
    const comment = tail.bytes(end + 22, tail.u16(end + 20));
    let directorySize = tail.u32(end + 12);
    let directoryOffset = tail.u32(end + 16);
    let directoryEnd = tailStart + end;
    const locator = end - 20;
    if (locator >= 0 && tail.u32(locator) === Signature.LOCATOR) {
        if (tail.u32(locator + 16) > 1) return failed("unsupported");
        // Where the locator says, counted from the start of the zip itself — or, with bytes before the zip, right
        // before the locator, where the record is when it has no more than its fixed part.
        const found = await end64At(blob, [tail.u64(locator + 8), tailStart + locator - END64_SIZE]);
        if (found === null) return failed("damaged");
        const end64 = found.record;
        if (end64.u32(16) !== 0 || end64.u32(20) !== 0) return failed("unsupported");
        directorySize = end64.u64(40);
        directoryOffset = end64.u64(48);
        directoryEnd = found.at;
    } else if (tail.u16(end + 4) !== 0 || tail.u16(end + 6) !== 0) {
        return failed("unsupported");
    }
    // The directory ends where the end record starts; anything before the zip moves every offset by the same amount.
    const prefix = directoryEnd - (directoryOffset + directorySize);
    if (prefix < 0) return failed("damaged");
    const directory = new ByteReader(await bytesOf(blob, prefix + directoryOffset, directoryEnd));
    const records: ZipRecord[] = [];
    for (let at = 0; at < directory.length;) {
        const read = recordAt(directory, at);
        if (read === "damaged" || read === "unsupported") return failed(read);
        if (prefix + read.record.offset + 30 > blob.size) return failed("damaged");
        records.push(read.record);
        at = read.next;
    }
    // How a name is read is the whole zip's to tell, so the names come after every record is in.
    const stored = records.map(storedNameOf);
    const readings = readingsOf(stored.map((each) => each.name));
    const entries = records.map((record, index): ZipEntry => {
        const reading = readings[index] ?? { text: null, portable: false };
        return entryOf(record, reading, stored[index]?.copy ?? null);
    });
    return succeeded(new ZipListing(blob, prefix, entries, comment));
}

/** The fixed part of Zip64's end record — all of it, but for one that has more for an extension. */
const END64_SIZE = 56;

/** Zip64's end record at the first of `places` where one is, and where that was — or null when none has it. */
async function end64At(
    blob: Blob,
    places: readonly number[],
): Promise<{ readonly at: number; readonly record: ByteReader } | null> {
    for (const at of places) {
        if (at < 0) continue;
        const record = new ByteReader(await bytesOf(blob, at, at + END64_SIZE));
        if (record.has(0, END64_SIZE) && record.u32(0) === Signature.END64) return { at, record };
    }
    return null;
}

/** Where in `tail` the end record starts — the last whose comment ends the file, else the last that fits — or -1. */
function endRecordIn(tail: ByteReader): number {
    for (const exact of [true, false]) {
        for (let at = tail.length - 22; at >= 0; at -= 1) {
            if (tail.u32(at) !== Signature.END) continue;
            const ends = at + 22 + tail.u16(at + 20);
            if (exact ? ends === tail.length : ends <= tail.length) return at;
        }
    }
    return -1;
}

/** The central directory's record at `at`, and where the next one starts. */
function recordAt(
    directory: ByteReader,
    at: number,
): { readonly record: ZipRecord; readonly next: number } | "damaged" | "unsupported" {
    if (!directory.has(at, 46) || directory.u32(at) !== Signature.CENTRAL) return "damaged";
    const flags = directory.u16(at + 8);
    if (flags & Flag.MASKED_DIRECTORY) return "unsupported";
    const nameLength = directory.u16(at + 28);
    const extraLength = directory.u16(at + 30);
    const commentLength = directory.u16(at + 32);
    const next = at + 46 + nameLength + extraLength + commentLength;
    if (!directory.has(at, next - at)) return "damaged";
    const extra = directory.bytes(at + 46 + nameLength, extraLength);
    const sizes = widened(
        directory.u32(at + 24),
        directory.u32(at + 20),
        directory.u32(at + 42),
        extraFields(extra).fields.find((field) => field.id === Field.ZIP64)?.data,
    );
    if (sizes === null) return "damaged";
    const record: ZipRecord = {
        versionMadeBy: directory.u16(at + 4),
        versionNeeded: directory.u16(at + 6),
        flags,
        method: directory.u16(at + 10),
        time: directory.u16(at + 12),
        date: directory.u16(at + 14),
        crc: directory.u32(at + 16),
        compressedSize: sizes.compressedSize,
        size: sizes.size,
        name: directory.bytes(at + 46, nameLength),
        extra: withoutFields(extra, [Field.ZIP64]),
        comment: directory.bytes(at + 46 + nameLength + extraLength, commentLength),
        internalAttributes: directory.u16(at + 36),
        externalAttributes: directory.u32(at + 38),
        offset: sizes.offset,
    };
    return { record, next };
}

/** What `record` tells of its name, and the name's Unicode copy when it has one. */
function storedNameOf(record: ZipRecord): { readonly name: StoredName; readonly copy: string | null } {
    const copy = unicodeCopyOf(record);
    const name: StoredName = {
        flagged: (record.flags & Flag.UTF8) !== 0,
        copied: copy !== null,
        ascii: record.name.every((byte) => byte < 0x80),
        utf8: utf8Text(record.name) !== null,
        fromUnix: UTF8_HOSTS.includes(record.versionMadeBy >> 8),
    };
    return { name, copy };
}

/** Info-ZIP's UTF-8 copy of the name, when its check matches the stored name — else it is some other name's. */
function unicodeCopyOf(record: ZipRecord): string | null {
    const unicode = extraFields(record.extra).fields.find((field) => field.id === Field.UNICODE_PATH);
    if (!unicode || unicode.data.length < 5 || unicode.data[0] !== 1) return null;
    if (new ByteReader(unicode.data).u32(1) !== crc32(record.name)) return null;
    return utf8Text(unicode.data.subarray(5));
}

/** The entry `record` is, its name read as `reading` says. */
function entryOf(record: ZipRecord, reading: NameReading, copy: string | null): ZipEntry {
    const read = reading.text === "copy" ? copy : reading.text === "stored" ? utf8Text(record.name) : null;
    const isFolder = record.name[record.name.length - 1] === 0x2f;
    // A name that can't be read is shown as near as it can be — its header is never written again.
    const text = read ?? utf8Shown(record.name);
    const path = isFolder ? text.slice(0, -1) : text;
    // Where a name can't have a backslash, one is between two names.
    const backslashSplits = WINDOWS_HOSTS.includes(record.versionMadeBy >> 8);
    return { path, isFolder, readable: read !== null, portable: reading.portable, backslashSplits, record };
}

/**
 * The sizes and offset, those whose 32-bit field is full taken from the Zip64 field, in its order — or null when it
 * lacks one it should have.
 */
function widened(
    size: number,
    compressedSize: number,
    offset: number,
    zip64: Uint8Array | undefined,
): { readonly size: number; readonly compressedSize: number; readonly offset: number } | null {
    const reader = new ByteReader(zip64 ?? new Uint8Array());
    let at = 0;
    const values: number[] = [];
    for (const value of [size, compressedSize, offset]) {
        if (value !== MAX32) {
            values.push(value);
            continue;
        }
        if (!reader.has(at, 8)) return null;
        values.push(reader.u64(at));
        at += 8;
    }
    const [wideSize = size, wideCompressed = compressedSize, wideOffset = offset] = values;
    return { size: wideSize, compressedSize: wideCompressed, offset: wideOffset };
}
