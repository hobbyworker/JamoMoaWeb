// Little-endian numbers, the way a zip's records hold them.

/** Reads numbers out of bytes. A read past the end is a mistake of the caller's — check with has() first. */
export class ByteReader {
    readonly #bytes: Uint8Array;
    readonly #view: DataView;

    constructor(bytes: Uint8Array) {
        this.#bytes = bytes;
        this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    }

    get length(): number {
        return this.#bytes.length;
    }

    /** Whether `count` bytes from `at` are all there. */
    has(at: number, count: number): boolean {
        return at >= 0 && count >= 0 && at + count <= this.#bytes.length;
    }

    u16(at: number): number {
        return this.#view.getUint16(at, true);
    }

    u32(at: number): number {
        return this.#view.getUint32(at, true);
    }

    /** Exact up to 2^53 — far past any file a browser holds. */
    u64(at: number): number {
        return Number(this.#view.getBigUint64(at, true));
    }

    /** A copy of `count` bytes from `at`. */
    bytes(at: number, count: number): Uint8Array {
        return this.#bytes.slice(at, at + count);
    }
}

/** Builds bytes from numbers and byte runs, growing as it goes. */
export class ByteWriter {
    #buffer = new Uint8Array(256);
    #view = new DataView(this.#buffer.buffer);
    #length = 0;

    get length(): number {
        return this.#length;
    }

    u16(value: number): void {
        this.#reserve(2);
        this.#view.setUint16(this.#length, value, true);
        this.#length += 2;
    }

    u32(value: number): void {
        this.#reserve(4);
        this.#view.setUint32(this.#length, value, true);
        this.#length += 4;
    }

    u64(value: number): void {
        this.#reserve(8);
        this.#view.setBigUint64(this.#length, BigInt(value), true);
        this.#length += 8;
    }

    bytes(value: Uint8Array): void {
        this.#reserve(value.length);
        this.#buffer.set(value, this.#length);
        this.#length += value.length;
    }

    /** What was written, as bytes of their own. */
    finish(): Uint8Array<ArrayBuffer> {
        return this.#buffer.slice(0, this.#length);
    }

    #reserve(count: number): void {
        if (this.#length + count <= this.#buffer.length) return;
        let size = this.#buffer.length * 2;
        while (size < this.#length + count) size *= 2;
        const next = new Uint8Array(size);
        next.set(this.#buffer.subarray(0, this.#length));
        this.#buffer = next;
        this.#view = new DataView(next.buffer);
    }
}

/** `text` as UTF-8. */
export function utf8Bytes(text: string): Uint8Array<ArrayBuffer> {
    return new TextEncoder().encode(text);
}

/** `bytes` as UTF-8, or null when they aren't — no replacement characters, which would change a name. */
export function utf8Text(bytes: Uint8Array): string | null {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
        return null;
    }
}

/** `bytes` as UTF-8, what isn't shown as U+FFFD — a name that can't be read, as near as it can be shown. */
export function utf8Shown(bytes: Uint8Array): string {
    return new TextDecoder("utf-8").decode(bytes);
}

/**
 * The browser couldn't read a blob — a file removed or changed since it was picked. Browsers reject a read each in
 * their own way (Chromium's stream with a TypeError, a mistake's class), so every read here is made through `reading`,
 * and this is the one error that means it.
 */
export class UnreadableBlob extends Error {}

/** What `read`, one read of a blob, gives — its failure thrown as UnreadableBlob. */
export async function reading<Value>(read: () => Promise<Value>): Promise<Value> {
    try {
        return await read();
    } catch (cause) {
        throw new UnreadableBlob("The browser couldn't read the blob", { cause });
    }
}

/** The bytes of `blob` from `start` to `end`. */
export async function bytesOf(blob: Blob, start: number, end: number): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(await reading(() => blob.slice(start, end).arrayBuffer()));
}
