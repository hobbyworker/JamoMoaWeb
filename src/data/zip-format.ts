import {
    failed,
    succeeded,
    type Archive,
    type ArchiveFailure,
    type ArchiveFormat,
    type Content,
    type PackedFile,
    type Progress,
    type ReadFailure,
    type Result,
} from "$domain";
import { UnreadableBlob } from "./bytes";
import { BlobContent, blobOf } from "./content";
import { readZip, ZipListing } from "./zip-reading";
import { packZip, rewriteZip } from "./zip-writing";

/** Zip files in the browser. */
export class ZipFormat implements ArchiveFormat {
    readonly extension = "zip";
    readonly #now: () => Date;

    /** `now` gives the time a new zip's folders get, and a file's when the browser knows none. */
    constructor(now: () => Date) {
        this.#now = now;
    }

    async open(content: Content): Promise<Result<Archive, ArchiveFailure | ReadFailure>> {
        return readable(() => readZip(blobOf(content)));
    }

    async rewrite(
        archive: Archive,
        paths: readonly (string | null)[],
    ): Promise<Result<Content, ArchiveFailure | ReadFailure>> {
        if (!(archive instanceof ZipListing)) throw new TypeError("An archive this layer didn't read");
        const made = await readable(() => rewriteZip(archive, paths));
        return made.ok ? succeeded(new BlobContent(made.value)) : made;
    }

    async pack(
        files: readonly PackedFile[],
        folders: readonly string[],
        progress: Progress,
    ): Promise<Result<Content, ReadFailure>> {
        const now = this.#now();
        const made = await readable(async () =>
            succeeded(
                await packZip(
                    files.map((file) => {
                        const blob = blobOf(file.content);
                        return {
                            path: file.path,
                            blob,
                            modified: blob instanceof File ? new Date(blob.lastModified) : now,
                        };
                    }),
                    folders,
                    now,
                    progress,
                ),
            ),
        );
        return made.ok ? succeeded(new BlobContent(made.value)) : made;
    }
}

/** What `work` gives, or "unreadable" when the browser couldn't read a file — removed, say, since it was picked. */
async function readable<Value, Failure>(
    work: () => Promise<Result<Value, Failure>>,
): Promise<Result<Value, Failure | ReadFailure>> {
    try {
        return await work();
    } catch (error) {
        if (error instanceof UnreadableBlob) return failed("unreadable");
        throw error;
    }
}
