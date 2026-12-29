import { appOf, composed, hasExtension, windowsName } from "./names";
import { countingNumbers, planNames, staysIn, tally, type Entry, type Plan, type Tally } from "./plan";
import type {
    Archive,
    ArchiveFailure,
    ArchiveFormat,
    Content,
    Delivery,
    HandedFile,
    Handover,
    Intake,
    Picked,
    Progress,
    ReadFailure,
} from "./ports";
import { failed, succeeded, type Result } from "./result";

/** The name a download gets: one of its own, or — for several things handed over at once — the page's word for an archive. */
export type DownloadName =
    { readonly kind: "named"; readonly name: string } | { readonly kind: "archive"; readonly extension: string };

/** The file name `download` is given — `archiveName` is the page's word for an archive. */
export function fileNameOf(download: DownloadName, archiveName: string): string {
    return download.kind === "named" ? download.name : `${archiveName}.${download.extension}`;
}

/** What was handed over, read: what is in it, whose names are to be planned (`planOf`), and how it comes back. */
export type Inspection =
    /** One file: the same file, under its new name. */
    | { readonly kind: "file"; readonly file: HandedFile; readonly entries: readonly Entry[] }
    /** One zip: the zip again under its entries' new names, and its own. */
    | {
          readonly kind: "archive";
          readonly name: string;
          readonly archive: Archive;
          readonly entries: readonly Entry[];
          /** Whether a download is saved under the name it is given — the zip's own, put together, is one. */
          readonly nameKept: boolean;
      }
    /** Several files, a folder — or one file whose name a download doesn't keep: a new zip under the new names. */
    | {
          readonly kind: "files";
          readonly handover: Handover;
          readonly entries: readonly Entry[];
          /** What the zip is named after — the folder, or the one file; null for several things. */
          readonly name: string | null;
          /** The filename extension the zip takes. */
          readonly extension: string;
          /** One file put in a zip because a download of its own wouldn't keep its name. */
          readonly wrapped: boolean;
      };

export type InspectFailure = ReadFailure | ArchiveFailure | "empty";

export type ExportFailure = ReadFailure | ArchiveFailure;

/** What the user chose for the download. */
export interface Choices {
    /** Leave out what only a Mac has a use for (`isMacOnly`). */
    readonly leaveOutMacOnly: boolean;
    /** Replace the characters Windows doesn't allow in a name (`windowsName`). */
    readonly replaceRefused: boolean;
}

/** Whether the Mac-only entries can go at all — never a file handed over by itself: the user picked that one. */
function mayLeaveOut(inspection: Inspection): boolean {
    return !(inspection.kind === "file" || (inspection.kind === "files" && inspection.wrapped));
}

/** Whether the Mac-only entries go. */
export function leavesOut(inspection: Inspection, choices: Choices): boolean {
    return mayLeaveOut(inspection) && choices.leaveOutMacOnly;
}

/** How many apps the entries that stay in are of — each app once, however much is in it. */
function appsIn(plan: Plan, leaveOutMacOnly: boolean): number {
    const apps = new Set<string>();
    for (const entry of plan.entries) {
        const app = leaveOutMacOnly && entry.macOnly ? null : appOf(entry.from);
        if (app !== null) apps.add(app);
    }
    return apps.size;
}

/** What the download would be, as the user has chosen. */
export interface Outcome {
    readonly plan: Plan;
    readonly counts: Tally;
    /** Names with something Windows doesn't allow, replaced or not — a zip's own among them. */
    readonly refused: number;
    /** Entries only a Mac has a use for that the user may leave out — none of a file handed over by itself. */
    readonly macOnly: number;
    /**
     * Apps that go into a zip made here, each counted once. A browser hands over a file's contents and nothing of
     * whether it may run or is a link, so the zip can't say: unpacked, such an app may not open. None in a zip that is
     * only written again — its entries keep what they had — and none where there is no download.
     */
    readonly apps: number;
    readonly download: DownloadName;
    /**
     * Whether a zip's own name is put right by the download. Where a download isn't saved under the name it is given
     * (`nameKept`), putting the name together changes nothing: only a character replaced in it does.
     */
    readonly ownName: boolean;
    /**
     * Whether there is a download to make: one that would differ from what was handed over — a name inside it, how one
     * is marked, what is left out, or its own name. With every entry left out there is none.
     */
    readonly changesAnything: boolean;
}

export function outcomeOf(inspection: Inspection, choices: Choices): Outcome {
    const leaveOut = leavesOut(inspection, choices);
    const names = planNames(inspection.entries, choices.replaceRefused);
    const found = tally(names, leaveOut);
    const changesInside = found.renamed > 0 || found.marked > 0 || found.left > 0;
    const plan = changesInside ? countingNumbers(names) : names;
    const counts = tally(plan, leaveOut);
    const macOnly = mayLeaveOut(inspection) ? plan.macOnly : 0;
    // With every entry left out the download would be of nothing: there is none. Leaving entries out is by itself a
    // change only where more stays than the folders that held them — a name put right is one wherever its entry stays.
    const anyStays = counts.left === 0 || plan.entries.length > counts.left;
    const changes = counts.renamed > 0 || counts.marked > 0 || (counts.left > 0 && staysIn(plan, leaveOut));
    const fit = (name: string) => (choices.replaceRefused ? windowsName(name) : composed(name));
    switch (inspection.kind) {
        case "file": {
            const download: DownloadName = { kind: "named", name: fit(inspection.file.path) };
            return {
                plan,
                counts,
                refused: counts.refused,
                macOnly,
                apps: 0,
                download,
                ownName: false,
                changesAnything: changesInside,
            };
        }
        case "archive": {
            const name = fit(inspection.name);
            const ownName = anyStays && name !== (inspection.nameKept ? inspection.name : composed(inspection.name));
            return {
                plan,
                counts,
                refused: counts.refused + (windowsName(inspection.name) === composed(inspection.name) ? 0 : 1),
                macOnly,
                apps: 0,
                download: { kind: "named", name },
                ownName,
                changesAnything: anyStays && (changes || ownName),
            };
        }
        case "files": {
            const { name, extension } = inspection;
            const download: DownloadName =
                name === null ? { kind: "archive", extension } : { kind: "named", name: `${fit(name)}.${extension}` };
            const changesAnything = anyStays && changes;
            const apps = changesAnything ? appsIn(plan, leaveOut) : 0;
            return { plan, counts, refused: counts.refused, macOnly, apps, download, ownName: false, changesAnything };
        }
    }
}

/** Reads what the user handed over — nothing is written yet. */
export class InspectUseCase {
    readonly #intake: Intake;
    readonly #archives: ArchiveFormat;
    readonly #downloadKeeps: (name: string) => boolean;

    /**
     * `downloadKeeps` says whether a download is saved under the name it is given. On a Mac it may not be — Safari
     * takes a composed name apart again as it writes the file — and a name that starts with a full stop loses it. One
     * file with such a name comes back in a zip, whose names the browser doesn't touch.
     */
    constructor(intake: Intake, archives: ArchiveFormat, downloadKeeps: (name: string) => boolean) {
        this.#intake = intake;
        this.#archives = archives;
        this.#downloadKeeps = downloadKeeps;
    }

    /**
     * One zip alone is opened, for its entries; anything else is the files and folders it is. `progress` hears how many
     * files have been found while a folder is read.
     */
    async run(picked: readonly Picked[], progress: Progress): Promise<Result<Inspection, InspectFailure>> {
        const extension = this.#archives.extension;
        const read = await this.#intake.read(picked, progress);
        if (!read.ok) return read;
        const handover = read.value;
        const [only] = handover.files;
        if (only === undefined && handover.folders.length === 0) return failed("empty");
        if (only !== undefined && handover.files.length === 1 && handover.folders.length === 0) {
            if (!hasExtension(only.path, extension)) {
                const entries = [handed(only.path, false)];
                if (this.#downloadKeeps(only.path)) return succeeded({ kind: "file", file: only, entries });
                // Finder's name for a zip of one item: the item's, with the zip's extension after it.
                return succeeded({ kind: "files", handover, entries, name: only.path, extension, wrapped: true });
            }
            const opened = await this.#archives.open(only.content);
            if (!opened.ok) return opened;
            const archive = opened.value;
            const nameKept = this.#downloadKeeps(only.path);
            return succeeded({ kind: "archive", name: only.path, archive, entries: archive.entries, nameKept });
        }
        const entries = [
            ...handover.folders.map((path) => handed(path, true, handover.numbered.get(path))),
            ...handover.files.map((file) => handed(file.path, false, handover.numbered.get(file.path))),
        ];
        return succeeded({ kind: "files", handover, entries, name: handover.folder, extension, wrapped: false });
    }
}

/** A file or folder handed over as itself: the browser gives its name as text, whatever is in it. */
function handed(path: string, isFolder: boolean, handedAs?: string): Entry {
    const entry = { path, isFolder, readable: true, portable: true, backslashSplits: false };
    return handedAs === undefined ? entry : { ...entry, handedAs };
}

/** Makes the download — the file under its new name, or the zip — and hands it to the user. */
export class ExportUseCase {
    readonly #archives: ArchiveFormat;
    readonly #delivery: Delivery;

    constructor(archives: ArchiveFormat, delivery: Delivery) {
        this.#archives = archives;
        this.#delivery = delivery;
    }

    /**
     * `archiveName` is the page's word for an archive — the name of a zip of several things that have no name of their
     * own together. `progress` hears the bytes read so far while files are packed into a new zip.
     */
    async run(
        inspection: Inspection,
        choices: Choices,
        archiveName: string,
        progress: Progress,
    ): Promise<Result<void, ExportFailure>> {
        const { plan, download } = outcomeOf(inspection, choices);
        const leaveOut = leavesOut(inspection, choices);
        // Each entry's new path — null for one left out.
        const targets = plan.entries.map((entry) => (leaveOut && entry.macOnly ? null : entry.to));
        const made = await this.#content(inspection, targets, progress);
        if (!made.ok) return made;
        this.#delivery.deliver(made.value, fileNameOf(download, archiveName));
        return succeeded(undefined);
    }

    /** The file name `download` is saved under. `archiveName` is the page's word for an archive, as in `run`. */
    savedAs(download: DownloadName, archiveName: string): string {
        return this.#delivery.savedAs(fileNameOf(download, archiveName));
    }

    async #content(
        inspection: Inspection,
        targets: readonly (string | null)[],
        progress: Progress,
    ): Promise<Result<Content, ExportFailure>> {
        switch (inspection.kind) {
            case "file":
                return succeeded(inspection.file.content);
            case "archive":
                return this.#archives.rewrite(inspection.archive, targets);
            case "files": {
                // The entries list the folders first, then the files, each in the order handed over.
                const count = inspection.handover.folders.length;
                const files = inspection.handover.files.flatMap((file, index) => {
                    const path = targets[count + index];
                    return path === null || path === undefined ? [] : [{ path, content: file.content }];
                });
                const folders = targets.slice(0, count).filter((path): path is string => path !== null);
                return this.#archives.pack(files, folders, progress);
            }
        }
    }
}
