import type { Content } from "$domain";

/** Content the browser holds: a picked file, or a zip made from parts of them. */
export class BlobContent implements Content {
    readonly blob: Blob;

    constructor(blob: Blob) {
        this.blob = blob;
    }

    get size(): number {
        return this.blob.size;
    }
}

/** The blob behind `content` — all content comes from this layer, so it is always a BlobContent. */
export function blobOf(content: Content): Blob {
    if (content instanceof BlobContent) return content.blob;
    throw new TypeError("Content this layer didn't make");
}
