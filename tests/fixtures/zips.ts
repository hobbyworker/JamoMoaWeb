import { ByteWriter } from "../../src/data/bytes";
import { crc32 } from "../../src/data/crc32";

// Zips made the way people make them, kept here as base64 so the tests read no files. The folder in each holds, with
// decomposed (NFD) names unless said: 한글/ — 자모.txt, が.txt (か + U+3099), ế.txt (e + U+0302 + U+0301), readme.txt
// (plain ASCII, with an extended attribute) and 한.txt (composed already).

/** Finder's way — ditto -c -k --sequesterRsrc --keepParent: names UTF-8 without the UTF-8 flag, data deflated with
 * data descriptors, and __MACOSX/ holding the AppleDouble file for readme.txt's attribute. */
export const FINDER_ZIP =
    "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" +
    "AAAJAAkA/QIAAGMDAAAAAA==";

/** Info-ZIP's zip -r: names UTF-8 without the flag, data stored, no descriptors. */
export const INFOZIP_ZIP =
    "UEsDBAoAAAAAAJORi10AAAAAAAAAAAAAAAATABwA4YSS4YWh4Yar4YSA4YWz4YavL1VUCQADhb4ba4W+G2t1eAsAAQT1AQAABAAAAABQ" +
    "SwMECgAAAAAAk5GLXdwGBBMFAAAABQAAABwAHADhhJLhhaHhhqvhhIDhhbPhhq8vZcyCzIEudHh0VVQJAAOFvhtrhb4ba3V4CwABBPUB" +
    "AAAEAAAAAHZpZXQKUEsDBAoAAAAAAJORi12bYMkdBwAAAAcAAAAjABwA4YSS4YWh4Yar4YSA4YWz4YavL+GEjOGFoeGEhuGFqS50eHRV" +
    "VAkAA4W+G2uFvhtrdXgLAAEE9QEAAAQAAAAAaGFuZ3VsClBLAwQKAAAAAACTkYtdpJrfpgkAAAAJAAAAGgAcAOGEkuGFoeGGq+GEgOGF" +
    "s+GGry/tlZwudHh0VVQJAAOFvhtrhb4ba3V4CwABBPUBAAAEAAAAAGNvbXBvc2VkClBLAwQKAAAAAACTkYtd0PkVOQYAAAAGAAAAHQAc" +
    "AOGEkuGFoeGGq+GEgOGFs+GGry9yZWFkbWUudHh0VVQJAAOFvhtrhb4ba3V4CwABBPUBAAAEAAAAAHBsYWluClBLAwQKAAAAAACTkYtd" +
    "9XQgdQUAAAAFAAAAHQAcAOGEkuGFoeGGq+GEgOGFs+GGry/jgYvjgpkudHh0VVQJAAOFvhtrhb4ba3V4CwABBPUBAAAEAAAAAGthbmEK" +
    "UEsBAh4DCgAAAAAAk5GLXQAAAAAAAAAAAAAAABMAGAAAAAAAAAAQAO1BAAAAAOGEkuGFoeGGq+GEgOGFs+GGry9VVAUAA4W+G2t1eAsA" +
    "AQT1AQAABAAAAABQSwECHgMKAAAAAACTkYtd3AYEEwUAAAAFAAAAHAAYAAAAAAABAAAApIFNAAAA4YSS4YWh4Yar4YSA4YWz4YavL2XM" +
    "gsyBLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAFBLAQIeAwoAAAAAAJORi12bYMkdBwAAAAcAAAAjABgAAAAAAAEAAACkgagAAADh" +
    "hJLhhaHhhqvhhIDhhbPhhq8v4YSM4YWh4YSG4YWpLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAFBLAQIeAwoAAAAAAJORi12kmt+m" +
    "CQAAAAkAAAAaABgAAAAAAAEAAACkgQwBAADhhJLhhaHhhqvhhIDhhbPhhq8v7ZWcLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAFBL" +
    "AQIeAwoAAAAAAJORi13Q+RU5BgAAAAYAAAAdABgAAAAAAAEAAACkgWkBAADhhJLhhaHhhqvhhIDhhbPhhq8vcmVhZG1lLnR4dFVUBQAD" +
    "hb4ba3V4CwABBPUBAAAEAAAAAFBLAQIeAwoAAAAAAJORi131dCB1BQAAAAUAAAAdABgAAAAAAAEAAACkgcYBAADhhJLhhaHhhqvhhIDh" +
    "hbPhhq8v44GL44KZLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAFBLBQYAAAAABgAGAEoCAAAiAgAAAAA=";

/** zip -fz -r: Zip64 records forced, though nothing is large; the folder's name given composed on the command line,
 * the files' as the disk has them. */
export const ZIP64_ZIP =
    "UEsDBC0AAAAAAJORi10AAAAA//////////8HADAA7ZWc6riAL1VUCQADhb4ba4W+G2t1eAsAAQT1AQAABAAAAAABABAAAAAAAAAAAAAA" +
    "AAAAAAAAAFBLAwQtAAAAAACTkYtd3AYEE///////////EAAwAO2VnOq4gC9lzILMgS50eHRVVAkAA4W+G2uFvhtrdXgLAAEE9QEAAAQA" +
    "AAAAAQAQAAUAAAAAAAAABQAAAAAAAAB2aWV0ClBLAwQtAAAAAACTkYtdm2DJHf//////////FwAwAO2VnOq4gC/hhIzhhaHhhIbhhaku" +
    "dHh0VVQJAAOFvhtrhb4ba3V4CwABBPUBAAAEAAAAAAEAEAAHAAAAAAAAAAcAAAAAAAAAaGFuZ3VsClBLAwQtAAAAAACTkYtdpJrfpv//" +
    "////////DgAwAO2VnOq4gC/tlZwudHh0VVQJAAOFvhtrhb4ba3V4CwABBPUBAAAEAAAAAAEAEAAJAAAAAAAAAAkAAAAAAAAAY29tcG9z" +
    "ZWQKUEsDBC0AAAAAAJORi13Q+RU5//////////8RADAA7ZWc6riAL3JlYWRtZS50eHRVVAkAA4W+G2uFvhtrdXgLAAEE9QEAAAQAAAAA" +
    "AQAQAAYAAAAAAAAABgAAAAAAAABwbGFpbgpQSwMELQAAAAAAk5GLXfV0IHX//////////xEAMADtlZzquIAv44GL44KZLnR4dFVUCQAD" +
    "hb4ba4W+G2t1eAsAAQT1AQAABAAAAAABABAABQAAAAAAAAAFAAAAAAAAAGthbmEKUEsBAh4DCgAAAAAAk5GLXQAAAAAAAAAA/////wcA" +
    "JAAAAAAAAAAQAO1BAAAAAO2VnOq4gC9VVAUAA4W+G2t1eAsAAQT1AQAABAAAAAABAAgAAAAAAAAAAABQSwECHgMtAAAAAACTkYtd3AYE" +
    "EwUAAAD/////EAAkAAAAAAABAAAApIFVAAAA7ZWc6riAL2XMgsyBLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAAEACAAFAAAAAAAA" +
    "AFBLAQIeAy0AAAAAAJORi12bYMkdBwAAAP////8XACQAAAAAAAEAAACkgbgAAADtlZzquIAv4YSM4YWh4YSG4YWpLnR4dFVUBQADhb4b" +
    "a3V4CwABBPUBAAAEAAAAAAEACAAHAAAAAAAAAFBLAQIeAy0AAAAAAJORi12kmt+mCQAAAP////8OACQAAAAAAAEAAACkgSQBAADtlZzq" +
    "uIAv7ZWcLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAAEACAAJAAAAAAAAAFBLAQIeAy0AAAAAAJORi13Q+RU5BgAAAP////8RACQA" +
    "AAAAAAEAAACkgYkBAADtlZzquIAvcmVhZG1lLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAAEACAAGAAAAAAAAAFBLAQIeAy0AAAAA" +
    "AJORi131dCB1BQAAAP////8RACQAAAAAAAEAAACkge4BAADtlZzquIAv44GL44KZLnR4dFVUBQADhb4ba3V4CwABBPUBAAAEAAAAAAEA" +
    "CAAFAAAAAAAAAFBLBgYsAAAAAAAAAB4DLQAAAAAAAAAAAAYAAAAAAAAABgAAAAAAAABKAgAAAAAAAFICAAAAAAAAUEsGBwAAAACcBAAA" +
    "AAAAAAEAAABQSwUGAAAAAAYABgBKAgAA/////wAA";

/** As a Korean Windows wrote them: CP949 names without the UTF-8 flag — 보고서.txt and 사진/가족.jpg. */
export const CP949_ZIP =
    "UEsDBBQAAAAAAAAAIQDdbsbYBwAAAAcAAAAKAAAAuriw7bytLnR4dHJlcG9ydApQSwMEFAAAAAAAAAAhANgl6voFAAAABQAAAA0AAAC7" +
    "58H4L7ChwbcuanBnanBlZwpQSwECFAMUAAAAAAAAACEA3W7G2AcAAAAHAAAACgAAAAAAAAAAAAAAgAEAAAAAuriw7bytLnR4dFBLAQIU" +
    "AxQAAAAAAAAAIQDYJer6BQAAAAUAAAANAAAAAAAAAAAAAACAAS8AAAC758H4L7ChwbcuanBnUEsFBgAAAAACAAIAcwAAAF8AAAAAAA==";

/** The bytes of a fixture. */
export function bytesOf(base64: string): Uint8Array<ArrayBuffer> {
    return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

/** One entry of a zip put together for a test. */
export interface RawEntry {
    /** The name's bytes, as they are stored. */
    readonly name: Uint8Array;
    /** The general-purpose flags — none unless given. */
    readonly flags?: number;
    /** The system it says it was made on — 3, Unix, unless given; 0 is MS-DOS. */
    readonly host?: number;
    /** Extra fields, in the central directory and the local header alike. */
    readonly extra?: Uint8Array;
    readonly data?: string;
}

/**
 * A zip of `entries`, stored — one no tool here makes: names in another encoding, from another system, with an extra
 * field.
 */
export function rawZip(entries: readonly RawEntry[]): Uint8Array<ArrayBuffer> {
    const zip = new ByteWriter();
    const directory = new ByteWriter();
    for (const entry of entries) {
        const data = new TextEncoder().encode(entry.data ?? "");
        const extra = entry.extra ?? new Uint8Array();
        const offset = zip.length;
        // What the local header and the directory's record share: from the version needed to the lengths.
        const shared = new ByteWriter();
        shared.u16(20);
        shared.u16(entry.flags ?? 0);
        shared.u16(0);
        shared.u16(0);
        shared.u16(0x21);
        shared.u32(crc32(data));
        shared.u32(data.length);
        shared.u32(data.length);
        shared.u16(entry.name.length);
        shared.u16(extra.length);
        zip.u32(0x04034b50);
        zip.bytes(shared.finish());
        zip.bytes(entry.name);
        zip.bytes(extra);
        zip.bytes(data);
        directory.u32(0x02014b50);
        directory.u16(((entry.host ?? 3) << 8) | 20);
        directory.bytes(shared.finish());
        directory.u16(0);
        directory.u16(0);
        directory.u16(0);
        directory.u32(0);
        directory.u32(offset);
        directory.bytes(entry.name);
        directory.bytes(extra);
    }
    const directoryOffset = zip.length;
    zip.bytes(directory.finish());
    zip.u32(0x06054b50);
    zip.u16(0);
    zip.u16(0);
    zip.u16(entries.length);
    zip.u16(entries.length);
    zip.u32(directory.length);
    zip.u32(directoryOffset);
    zip.u16(0);
    return zip.finish();
}

/** Info-ZIP's Unicode path field for the stored name `name`: `text` in UTF-8, with the check that ties it to `name`. */
export function unicodePathField(name: Uint8Array, text: string): Uint8Array<ArrayBuffer> {
    const copy = new TextEncoder().encode(text);
    const field = new ByteWriter();
    field.u16(0x7075);
    field.u16(5 + copy.length);
    field.bytes(Uint8Array.of(1));
    field.u32(crc32(name));
    field.bytes(copy);
    return field.finish();
}
