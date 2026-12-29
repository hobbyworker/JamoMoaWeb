import {
    leavesOut,
    outcomeOf,
    type Change,
    type Choices,
    type DownloadName,
    type ExportFailure,
    type ExportUseCase,
    type InspectFailure,
    type Inspection,
    type InspectUseCase,
    type Outcome,
    type Picked,
} from "$domain";
import { lookApart } from "./look";

/** Where the page is. */
export type Phase =
    /** Waiting for something to be handed over. */
    | "empty"
    | "reading"
    /** Read and planned — the download can be made. */
    | "ready"
    /** Making the download. */
    | "saving";

/** Why the page couldn't go on — the interface words it. */
export type Problem = InspectFailure | ExportFailure;

/** What was handed over: one file, one zip, or several things (a folder among them). */
export type Source = Inspection["kind"];

/** One name in the list. */
export interface Row {
    readonly from: string;
    /** `from` as it looks where decomposed names come apart. */
    readonly looksLike: string;
    /** The new path, as it looks there too: the names inside an app stay, and still come apart. */
    readonly to: string;
    readonly isFolder: boolean;
    readonly change: Change;
    /** A name in it stays taken apart, being inside an app — said beside `to` when the path above it is composed. */
    readonly keptInApp: boolean;
}

/** How far the work has come: files found so far while reading, or the share of the bytes read while saving. */
export type Progress =
    { readonly kind: "files"; readonly count: number } | { readonly kind: "bytes"; readonly share: number };

export interface ConverterView {
    readonly phase: Phase;
    /** Reading, or making the download — until it is done nothing new is taken in and no choice changes. */
    readonly busy: boolean;
    readonly source: Source | null;
    /**
     * One file was handed over — the page shows its name and what happens to it, not counts. When a
     * download wouldn't keep that name it comes back in a zip (`wrapped`), and is still one file.
     */
    readonly oneFile: boolean;
    /** Every name and what happens to it: the ones that change first, then the ones that stay, each kind in order. */
    readonly rows: readonly Row[];
    /** Names beyond the ones in `rows`. */
    readonly moreRows: number;
    readonly renamed: number;
    readonly unchanged: number;
    /** Names that stay, marked as Unicode so other systems read them. */
    readonly marked: number;
    readonly collisions: number;
    /** Names inside an app, kept so it still opens. */
    readonly inApp: number;
    /** Apps going into a zip made here, which can't keep what lets them open — told when there are any. */
    readonly apps: number;
    readonly unreadable: number;
    /** Entries only a Mac has a use for — the choice to leave them out is offered when there are any. */
    readonly macOnly: number;
    /** Whether they are left out of the download. */
    readonly leaveOutMacOnly: boolean;
    /** Names with something Windows doesn't allow — the choice to replace it is offered when there are any. */
    readonly refused: number;
    /** Whether it is replaced in the download. */
    readonly replaceRefused: boolean;
    readonly download: DownloadName | null;
    /** Whether the download puts a zip's own name right — told, the entries' names being all the list shows. */
    readonly ownName: boolean;
    /** Whether there is a download to make: one that changes something, and isn't left with nothing in it. */
    readonly canSave: boolean;
    readonly problem: Problem | null;
    /** The download has been handed to the browser. */
    readonly delivered: boolean;
    /** One file comes back in a zip, because a download of its own wouldn't keep its name. */
    readonly wrapped: boolean;
    /**
     * The download is a zip, on a system that takes names apart again as it unzips one — the page asks for it to be
     * sent as it is: unzipped elsewhere, the names come out right.
     */
    readonly sendAsIs: boolean;
    /** Whether the names are drawn with a `/` for each `:` in them, as Finder shows them (`pathParts`). */
    readonly colonsAsSlashes: boolean;
    /** How far reading or saving has come; null while there is nothing to tell. */
    readonly progress: Progress | null;
}

/** What happened, for a page that counts it — kinds and numbers, never a name. */
export type ConverterEvent =
    | {
          readonly action: "inspect";
          readonly source: Source;
          readonly renamed: number;
          readonly marked: number;
          readonly collisions: number;
          readonly unreadable: number;
          readonly macOnly: number;
      }
    | { readonly action: "download"; readonly source: Source; readonly wrapped: boolean; readonly leftOut: number }
    | { readonly action: "problem"; readonly problem: Problem };

/** The most rows drawn — a zip can hold thousands of names; the rest are counted. */
const ROW_LIMIT = 200;

/** The order of the rows: what changes, then what stays and why — a name kept back before one already right. */
const RANK: Record<Change, number> = {
    renamed: 0,
    marked: 1,
    collision: 2,
    inApp: 3,
    unreadable: 4,
    unchanged: 5,
};

/** Files found while reading are told in steps of this many — a folder of thousands would redraw for each. */
const FILE_STEP = 25;

const EMPTY: ConverterView = {
    phase: "empty",
    busy: false,
    source: null,
    oneFile: false,
    rows: [],
    moreRows: 0,
    renamed: 0,
    unchanged: 0,
    marked: 0,
    collisions: 0,
    inApp: 0,
    apps: 0,
    unreadable: 0,
    macOnly: 0,
    leaveOutMacOnly: true,
    refused: 0,
    replaceRefused: true,
    download: null,
    ownName: false,
    canSave: false,
    problem: null,
    delivered: false,
    wrapped: false,
    sendAsIs: false,
    colonsAsSlashes: false,
    progress: null,
};

type Listener = (view: ConverterView) => void;
type EventListener = (event: ConverterEvent) => void;

/** The page's state: what was handed over, its names, the user's choices, the download. */
export class ConverterModel {
    readonly #inspect: InspectUseCase;
    readonly #export: ExportUseCase;
    readonly #namesKept: boolean;
    readonly #colonsAsSlashes: boolean;
    readonly #listeners = new Set<Listener>();
    readonly #eventListeners = new Set<EventListener>();
    #view: ConverterView = EMPTY;
    #inspection: Inspection | null = null;
    #choices: Choices = { leaveOutMacOnly: EMPTY.leaveOutMacOnly, replaceRefused: EMPTY.replaceRefused };

    /**
     * `namesKept` — whether this system keeps names as it saves a download and unzips; where it doesn't, says so.
     * `colonsAsSlashes` — whether its files are shown with a `/` for a `:` in a name; there the page draws them so.
     */
    constructor(inspect: InspectUseCase, exporter: ExportUseCase, namesKept: boolean, colonsAsSlashes: boolean) {
        this.#inspect = inspect;
        this.#export = exporter;
        this.#namesKept = namesKept;
        this.#colonsAsSlashes = colonsAsSlashes;
    }

    get view(): ConverterView {
        return this.#view;
    }

    /**
     * The file name `view`'s download is saved under, to look for once it is there — `archiveName` is the page's word for
     * an archive — or null with nothing read.
     */
    downloadNameOf(view: ConverterView, archiveName: string): string | null {
        return view.download === null ? null : this.#export.savedAs(view.download, archiveName);
    }

    /** `run` now, and at every change until the returned function is called — the store contract Svelte reads. */
    subscribe(run: Listener): () => void {
        run(this.#view);
        this.#listeners.add(run);
        return () => {
            this.#listeners.delete(run);
        };
    }

    /** `listener` hears each thing that happens, until the returned function is called. */
    onEvent(listener: EventListener): () => void {
        this.#eventListeners.add(listener);
        return () => {
            this.#eventListeners.delete(listener);
        };
    }

    /** What the user handed over, read and planned — it takes the place of what was there. Not taken in while busy. */
    async hand(picked: readonly Picked[]): Promise<void> {
        if (picked.length === 0 || this.#view.busy) return;
        this.#inspection = null;
        this.#show({ ...EMPTY, ...this.#choices, phase: "reading", busy: true });
        const result = await this.#inspect.run(picked, (found) => {
            if (found % FILE_STEP === 0) {
                this.#show({ ...this.#view, progress: { kind: "files", count: found } });
            }
        });
        if (!result.ok) {
            this.#show({ ...EMPTY, ...this.#choices, problem: result.failure });
            this.#emit({ action: "problem", problem: result.failure });
            return;
        }
        const inspection = result.value;
        this.#inspection = inspection;
        const outcome = outcomeOf(inspection, this.#choices);
        this.#show(this.#viewOf(inspection, outcome));
        this.#emit({
            action: "inspect",
            source: inspection.kind,
            renamed: outcome.plan.renamed,
            marked: outcome.plan.marked,
            collisions: outcome.plan.collisions,
            unreadable: outcome.plan.unreadable,
            macOnly: outcome.macOnly,
        });
    }

    /** Whether to leave out what only a Mac has a use for — the choice stays for whatever is handed over next. */
    leaveOutMacOnly(on: boolean): void {
        this.#choose({ ...this.#choices, leaveOutMacOnly: on });
    }

    /** Whether to replace what Windows doesn't allow in a name — this choice stays, too. */
    replaceRefused(on: boolean): void {
        this.#choose({ ...this.#choices, replaceRefused: on });
    }

    /** The download, made and handed to the browser. `archiveName` is the page's word for an archive of several things. */
    async save(archiveName: string): Promise<void> {
        const inspection = this.#inspection;
        if (inspection === null || this.#view.phase !== "ready" || !this.#view.canSave) return;
        const choices = this.#choices;
        this.#show({ ...this.#view, phase: "saving", busy: true, problem: null, delivered: false, progress: null });
        const result = await this.#export.run(inspection, choices, archiveName, (done, total) => {
            if (total === null || total === 0) return;
            const share = Math.floor((done / total) * 100) / 100;
            const shown = this.#view.progress;
            if (shown?.kind === "bytes" && shown.share === share) return;
            this.#show({ ...this.#view, progress: { kind: "bytes", share } });
        });
        this.#show({
            ...this.#view,
            phase: "ready",
            busy: false,
            progress: null,
            delivered: result.ok,
            problem: result.ok ? null : result.failure,
        });
        if (!result.ok) {
            this.#emit({ action: "problem", problem: result.failure });
            return;
        }
        this.#emit({
            action: "download",
            source: inspection.kind,
            wrapped: inspection.kind === "files" && inspection.wrapped,
            leftOut: outcomeOf(inspection, choices).counts.left,
        });
    }

    #choose(choices: Choices): void {
        if (this.#view.busy) return;
        this.#choices = choices;
        const inspection = this.#inspection;
        this.#show(
            inspection === null
                ? { ...this.#view, ...choices }
                : this.#viewOf(inspection, outcomeOf(inspection, choices)),
        );
    }

    /** What the page shows of `inspection`, as `outcome` — what the user's choices make of it — has it. */
    #viewOf(inspection: Inspection, outcome: Outcome): ConverterView {
        const { plan, counts, refused, macOnly, apps, download, ownName, changesAnything } = outcome;
        const leaving = leavesOut(inspection, this.#choices);
        // Sorting keeps each kind in the order it came (a stable sort).
        const shown = plan.entries
            .filter((entry) => !(leaving && entry.macOnly))
            .sort((one, other) => RANK[one.change] - RANK[other.change]);
        const wrapped = inspection.kind === "files" && inspection.wrapped;
        return {
            ...EMPTY,
            ...this.#choices,
            phase: "ready",
            source: inspection.kind,
            oneFile: inspection.kind === "file" || wrapped,
            rows: shown.slice(0, ROW_LIMIT).map((entry) => ({
                from: entry.from,
                looksLike: lookApart(entry.from),
                to: lookApart(entry.to),
                isFolder: entry.isFolder,
                change: entry.change,
                keptInApp: entry.keptInApp,
            })),
            moreRows: Math.max(0, shown.length - ROW_LIMIT),
            renamed: counts.renamed,
            unchanged: counts.unchanged,
            marked: counts.marked,
            collisions: counts.collisions,
            inApp: counts.inApp,
            apps,
            unreadable: counts.unreadable,
            macOnly,
            refused,
            download,
            ownName,
            canSave: changesAnything,
            wrapped,
            sendAsIs: !this.#namesKept && inspection.kind !== "file",
            colonsAsSlashes: this.#colonsAsSlashes,
        };
    }

    #show(view: ConverterView): void {
        this.#view = view;
        for (const listener of this.#listeners) listener(view);
    }

    #emit(event: ConverterEvent): void {
        for (const listener of this.#eventListeners) listener(event);
    }
}
