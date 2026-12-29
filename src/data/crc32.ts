// CRC-32 (ISO 3309, polynomial 0xEDB88320) — the check a zip keeps for each file's data and for a name in the Unicode
// path field.

import { reading } from "./bytes";

const TABLE: readonly number[] = Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    return value >>> 0;
});

/** The CRC-32 of `bytes`, continuing from `previous` — the CRC of what came before them — or from nothing. */
export function crc32(bytes: Uint8Array, previous = 0): number {
    let crc = ~previous >>> 0;
    for (const byte of bytes) crc = (TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8);
    return ~crc >>> 0;
}

/**
 * The CRC-32 of everything in `blob`, read a part at a time — a file of any size, never whole in memory. `read` hears
 * how many bytes each part held. A read that fails is thrown as UnreadableBlob.
 */
export async function crc32Of(blob: Blob, read: (bytes: number) => void = () => {}): Promise<number> {
    let crc = 0;
    const reader = blob.stream().getReader();
    for (;;) {
        const { done, value } = await reading(() => reader.read());
        if (done) return crc;
        crc = crc32(value, crc);
        read(value.length);
    }
}
