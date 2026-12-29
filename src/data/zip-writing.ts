// Writing a zip. Two ways in: the same zip again with other names, and new files packed into one. Either way the
// result is a Blob of parts — headers made here, and slices of the files and the zip handed over — so no file is read
// whole into memory and a copy's data is the original's, byte for byte. Zip64 records are added when a size, an offset
// or the number of entries outgrows its field.

import { failed, succeeded, type Result } from "$domain";
import { ByteReader, ByteWriter, bytesOf, utf8Bytes } from "./bytes";
import { crc32Of } from "./crc32";
import { dosDateTime } from "./dos-time";
import {
    Field,
    Flag,
    hasField,
    MAX16,
    MAX32,
    Signature,
    withoutFields,
    type ZipListing,
    type ZipRecord,
} from "./zip-reading";

/** Version 4.5 — the one Zip64 needs; a copy keeps an entry's own unless it needs Zip64. */
const ZIP64_VERSION = 45;
/** Version 2.0: folders, stored data. */
const BASE_VERSION = 20;
/** Made on Unix, by version 4.5 — so an unpacker on a Unix-like system takes the permissions below. */
const MADE_ON_UNIX = (3 << 8) | ZIP64_VERSION;
/** rw-r--r--, a regular file, as Unix permissions in the upper half of the external attributes. */
const FILE_ATTRIBUTES = 0o100644 * 0x10000;
/** rwxr-xr-x, a directory — and MS-DOS's directory bit, for unpackers that look at that. */
const FOLDER_ATTRIBUTES = 0o40755 * 0x10000 + 0x10;

/** A file to pack: where, what, and when it was last changed. */
export interface FileToPack {
    readonly path: string;
    readonly blob: Blob;
    readonly modified: Date;
}

/**
 * `listing` again with each entry under `paths[index]`. An entry whose name changes, or is one to mark as Unicode
 * (`portable` false — every name with more than ASCII in a zip made on a Mac), gets its local and central headers
 * written afresh: the name in UTF-8 with the flag that says so, without an Info-ZIP UTF-8 copy of the old name.
 * Everything else is kept — the compressed data as it was, encryption included — and an entry whose name wasn't read,
 * or stays as it is, keeps its own bytes and flags. A failure to read the blob is thrown — the caller's to turn into a
 * value.
 */
export async function rewriteZip(
    listing: ZipListing,
    paths: readonly (string | null)[],
): Promise<Result<Blob, "damaged">> {
    const parts: BlobPart[] = [];
    const directory = new ByteWriter();
    let position = 0;
    let written = 0;
    for (const [index, entry] of listing.entries.entries()) {
        const record = entry.record;
        const given = paths[index];
        // Left out: neither its header, nor its data, nor its line in the directory.
        if (given === null) continue;
        written += 1;
        const target = given ?? entry.path;
        const rewritten = entry.readable && (target !== entry.path || !entry.portable);
        const start = listing.prefix + record.offset;
        const fixed = new ByteReader(await bytesOf(listing.blob, start, start + 30));
        if (!fixed.has(0, 30) || fixed.u32(0) !== Signature.LOCAL) return failed("damaged");
        const localFlags = fixed.u16(6);
        const extraStart = start + 30 + fixed.u16(26);
        const dataStart = extraStart + fixed.u16(28);
        if (dataStart + record.compressedSize > listing.blob.size) return failed("damaged");
        const descriptor = (localFlags & Flag.DESCRIPTOR) !== 0;
        const localExtra =
            rewritten || descriptor ? await bytesOf(listing.blob, extraStart, dataStart) : new Uint8Array();
        const offset = position;
        const name = rewritten ? utf8Bytes(entry.isFolder ? `${target}/` : target) : record.name;
        if (rewritten) {
            const extra = withoutFields(localExtra, [Field.UNICODE_PATH]);
            const header = new ByteWriter();
            header.bytes(fixed.bytes(0, 6));
            header.u16(localFlags | Flag.UTF8);
            header.bytes(fixed.bytes(8, 18));
            header.u16(name.length);
            header.u16(extra.length);
            header.bytes(name);
            header.bytes(extra);
            parts.push(header.finish());
            position += header.length;
        } else {
            parts.push(listing.blob.slice(start, dataStart));
            position += dataStart - start;
        }
        parts.push(listing.blob.slice(dataStart, dataStart + record.compressedSize));
        position += record.compressedSize;
        if (descriptor) {
            const bytes = descriptorOf(record, hasField(localExtra, Field.ZIP64));
            parts.push(bytes);
            position += bytes.length;
        }
        writeCentral(directory, {
            ...record,
            name,
            flags: rewritten ? record.flags | Flag.UTF8 : record.flags,
            extra: rewritten ? withoutFields(record.extra, [Field.UNICODE_PATH]) : record.extra,
            offset,
        });
    }
    parts.push(directory.finish());
    parts.push(endRecords(written, position, directory.length, listing.comment));
    return succeeded(new Blob(parts, { type: "application/zip" }));
}

/**
 * A new zip of `files` and `folders`, by their paths, the data stored as it is — the files people send are mostly
 * compressed already, and storing keeps a big one fast. `folderTime` is the time the folders get; `progress` hears the
 * bytes read so far, of all of them. A failure to read a file is thrown — the caller's to turn into a value.
 */
export async function packZip(
    files: readonly FileToPack[],
    folders: readonly string[],
    folderTime: Date,
    progress: (done: number, total: number) => void = () => {},
): Promise<Blob> {
    const total = files.reduce((sum, file) => sum + file.blob.size, 0);
    let done = 0;
    const parts: BlobPart[] = [];
    const directory = new ByteWriter();
    let position = 0;
    const add = (record: ZipRecord, data: Blob | null) => {
        const big = record.size >= MAX32 || position >= MAX32;
        const header = new ByteWriter();
        header.u32(Signature.LOCAL);
        header.u16(big ? ZIP64_VERSION : record.versionNeeded);
        header.u16(record.flags);
        header.u16(record.method);
        header.u16(record.time);
        header.u16(record.date);
        header.u32(record.crc);
        header.u32(big ? MAX32 : record.compressedSize);
        header.u32(big ? MAX32 : record.size);
        const extra = big ? zip64Field([record.size, record.compressedSize]) : new Uint8Array();
        header.u16(record.name.length);
        header.u16(extra.length);
        header.bytes(record.name);
        header.bytes(extra);
        parts.push(header.finish());
        writeCentral(directory, { ...record, offset: position });
        position += header.length;
        if (data !== null) {
            parts.push(data);
            position += data.size;
        }
    };
    const stamp = dosDateTime(folderTime);
    for (const folder of [...new Set(folders)].sort()) {
        add(storedRecord(`${folder}/`, 0, 0, stamp, FOLDER_ATTRIBUTES), null);
    }
    for (const file of files) {
        const crc = await crc32Of(file.blob, (bytes) => {
            done += bytes;
            progress(done, total);
        });
        add(storedRecord(file.path, file.blob.size, crc, dosDateTime(file.modified), FILE_ATTRIBUTES), file.blob);
    }
    parts.push(directory.finish());
    parts.push(endRecords(files.length + new Set(folders).size, position, directory.length, new Uint8Array()));
    return new Blob(parts, { type: "application/zip" });
}

/** An entry of a new zip: stored, its name UTF-8. */
function storedRecord(
    name: string,
    size: number,
    crc: number,
    stamp: { readonly date: number; readonly time: number },
    externalAttributes: number,
): ZipRecord {
    return {
        versionMadeBy: MADE_ON_UNIX,
        versionNeeded: BASE_VERSION,
        flags: Flag.UTF8,
        method: 0,
        time: stamp.time,
        date: stamp.date,
        crc,
        compressedSize: size,
        size,
        name: utf8Bytes(name),
        extra: new Uint8Array(),
        comment: new Uint8Array(),
        internalAttributes: 0,
        externalAttributes,
        offset: 0,
    };
}

/** An entry's central directory header, with a Zip64 field for whatever outgrows its 32 bits. */
function writeCentral(directory: ByteWriter, record: ZipRecord): void {
    const wide = {
        size: record.size >= MAX32,
        compressed: record.compressedSize >= MAX32,
        offset: record.offset >= MAX32,
    };
    const zip64 = zip64Field([
        ...(wide.size ? [record.size] : []),
        ...(wide.compressed ? [record.compressedSize] : []),
        ...(wide.offset ? [record.offset] : []),
    ]);
    const extra = new Uint8Array(zip64.length + record.extra.length);
    extra.set(zip64);
    extra.set(record.extra, zip64.length);
    directory.u32(Signature.CENTRAL);
    directory.u16(record.versionMadeBy);
    directory.u16(zip64.length > 0 ? Math.max(record.versionNeeded, ZIP64_VERSION) : record.versionNeeded);
    directory.u16(record.flags);
    directory.u16(record.method);
    directory.u16(record.time);
    directory.u16(record.date);
    directory.u32(record.crc);
    directory.u32(wide.compressed ? MAX32 : record.compressedSize);
    directory.u32(wide.size ? MAX32 : record.size);
    directory.u16(record.name.length);
    directory.u16(extra.length);
    directory.u16(record.comment.length);
    directory.u16(0);
    directory.u16(record.internalAttributes);
    directory.u32(record.externalAttributes);
    directory.u32(wide.offset ? MAX32 : record.offset);
    directory.bytes(record.name);
    directory.bytes(extra);
    directory.bytes(record.comment);
}

/** A Zip64 extra field holding `values`, or nothing when there are none. */
function zip64Field(values: readonly number[]): Uint8Array<ArrayBuffer> {
    if (values.length === 0) return new Uint8Array();
    const field = new ByteWriter();
    field.u16(Field.ZIP64);
    field.u16(values.length * 8);
    for (const value of values) field.u64(value);
    return field.finish();
}

/** The data descriptor after an entry's data: its CRC and sizes, eight bytes each when the entry is Zip64. */
function descriptorOf(record: ZipRecord, zip64: boolean): Uint8Array<ArrayBuffer> {
    const descriptor = new ByteWriter();
    descriptor.u32(Signature.DESCRIPTOR);
    descriptor.u32(record.crc);
    if (zip64 || record.size >= MAX32 || record.compressedSize >= MAX32) {
        descriptor.u64(record.compressedSize);
        descriptor.u64(record.size);
    } else {
        descriptor.u32(record.compressedSize);
        descriptor.u32(record.size);
    }
    return descriptor.finish();
}

/** The end of the zip: Zip64's end record and locator when the zip needs them, then the end record and the comment. */
function endRecords(
    count: number,
    directoryOffset: number,
    directorySize: number,
    comment: Uint8Array,
): Uint8Array<ArrayBuffer> {
    const end = new ByteWriter();
    const zip64 = count >= MAX16 || directoryOffset >= MAX32 || directorySize >= MAX32;
    if (zip64) {
        end.u32(Signature.END64);
        end.u64(44);
        end.u16(MADE_ON_UNIX);
        end.u16(ZIP64_VERSION);
        end.u32(0);
        end.u32(0);
        end.u64(count);
        end.u64(count);
        end.u64(directorySize);
        end.u64(directoryOffset);
        end.u32(Signature.LOCATOR);
        end.u32(0);
        end.u64(directoryOffset + directorySize);
        end.u32(1);
    }
    end.u32(Signature.END);
    end.u16(0);
    end.u16(0);
    end.u16(zip64 ? MAX16 : count);
    end.u16(zip64 ? MAX16 : count);
    end.u32(zip64 ? MAX32 : directorySize);
    end.u32(zip64 ? MAX32 : directoryOffset);
    end.u16(comment.length);
    end.bytes(comment);
    return end.finish();
}
