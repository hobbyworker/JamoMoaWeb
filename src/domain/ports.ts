// What the domain asks of the browser, and the values that cross. The data layer implements each port; the domain
// never sees how — a file, a dropped folder or a zip's bytes are opaque to it.

import type { Entry } from "./plan";
import type { Result } from "./result";

/** Something the user handed over — a file, or a folder dropped whole. Only the data layer looks inside. */
export interface Picked {
    readonly name: string;
}

/** Bytes the browser holds — a picked file, or a zip made from them. Only the data layer looks inside. */
export interface Content {
    readonly size: number;
}

/** A file among what was handed over: its path inside it, folders joined by "/", and what it holds. */
export interface HandedFile {
    readonly path: string;
    readonly content: Content;
}

/** What was handed over, read. */
export interface Handover {
    readonly files: readonly HandedFile[];
    /** Every folder among them, by path — the ones that hold files and the empty ones alike. */
    readonly folders: readonly string[];
    /** Each path above that has a number because something else handed over had its name, and the path without it. */
    readonly numbered: ReadonlyMap<string, string>;
    /** The one folder handed over, when that is all there was; null for files, or several things. */
    readonly folder: string | null;
}

/** The browser wouldn't read something that was handed over. */
export type ReadFailure = "unreadable";

/** How far a long piece of work has come: `done` of `total` (bytes, or files when it is counting them as it goes — then
 * `total` is null). */
export type Progress = (done: number, total: number | null) => void;

/** Reads what the user handed over. */
export interface Intake {
    /** `progress` hears how many files it has found so far — a folder dropped whole can hold thousands. */
    read(picked: readonly Picked[], progress: Progress): Promise<Result<Handover, ReadFailure>>;
}

/** A zip, read: its entries in the order its directory lists them. Only the data layer looks inside. */
export interface Archive {
    readonly entries: readonly Entry[];
}

export type ArchiveFailure =
    /** Not a zip at all. */
    | "notAnArchive"
    /** A zip whose parts don't add up. */
    | "damaged"
    /** A zip of a kind this doesn't handle — split over several files, or its directory encrypted. */
    | "unsupported";

/** A file as it goes into a new zip: where, and what. */
export interface PackedFile {
    readonly path: string;
    readonly content: Content;
}

/** Zip files: reads one, writes one again with other names, packs files into one. */
export interface ArchiveFormat {
    /** The filename extension its files take, without the dot. */
    readonly extension: string;
    open(content: Content): Promise<Result<Archive, ArchiveFailure | ReadFailure>>;
    /**
     * The zip again, entry by entry, each under the path `paths` gives at its index — or left out where it gives null —
     * everything else as it was: the compressed data, the times, the comments, encryption.
     */
    rewrite(
        archive: Archive,
        paths: readonly (string | null)[],
    ): Promise<Result<Content, ArchiveFailure | ReadFailure>>;
    /** A new zip of `files` and `folders`, by their paths. `progress` hears the bytes read so far, of all of them. */
    pack(
        files: readonly PackedFile[],
        folders: readonly string[],
        progress: Progress,
    ): Promise<Result<Content, ReadFailure>>;
}

/** Hands content to the user as a download. */
export interface Delivery {
    deliver(content: Content, name: string): void;
    /** The name a download handed over as `name` is saved under — what saves it may not take the name as it is. */
    savedAs(name: string): string;
}
