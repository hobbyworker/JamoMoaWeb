import { composed, composedPath, freeName, isMacOnly, leafOf, windowsPath, type WindowsPath } from "./names";

/** One item of what was handed over, a file or a folder, by its path inside it: folders joined by "/". */
export interface Entry {
    /** For a name that can't be read (`readable` false), as near as it can be shown — that name is never written. */
    readonly path: string;
    /** The path it was handed over under, where `path` has a number because something else has that one. */
    readonly handedAs?: string;
    readonly isFolder: boolean;
    /** False when the name couldn't be read as Unicode — a zip's name in an old code page. It stays as it is. */
    readonly readable: boolean;
    /**
     * Whether the stored name stays as it is where nothing in it changes: plain ASCII, or marked as Unicode. False for
     * a name a zip made on a Mac holds — it marks none, so its other names come out garbled on Windows, composed or
     * not (`readingsOf` has the rule). Always true for a file.
     */
    readonly portable: boolean;
    /** Whether a backslash in the path is between two names, as some Windows tools write a zip — else it is in a name. */
    readonly backslashSplits: boolean;
}

/** What happens to one entry's name. */
export type Change =
    /** Composed — or rid of what Windows doesn't allow, when the user has that replaced: the name changes. */
    | "renamed"
    /** Nothing to compose: the name stays. */
    | "unchanged"
    /** Nothing to compose, but the name isn't portable: it stays, written marked as Unicode so other systems read it. */
    | "marked"
    /** Composed, it would be at another file's path, or a file at a folder's: the name stays, so neither covers the other. */
    | "collision"
    /** Inside an app, whose signature covers the names in it: the name stays, though composing would change it. */
    | "inApp"
    /** The name couldn't be read as Unicode: it stays as it is. */
    | "unreadable";

export interface PlannedEntry {
    /** As it was handed over. */
    readonly from: string;
    /** Differs from `from` in an entry that is otherwise left alone when it has a number (`countingNumbers`). */
    readonly to: string;
    readonly isFolder: boolean;
    readonly change: Change;
    /** A name in its path stays taken apart, being inside an app — also when a folder above the app is composed. */
    readonly keptInApp: boolean;
    /** Only a Mac has a use for it (`isMacOnly`) — the user may leave it out. */
    readonly macOnly: boolean;
    /** Each path in it, a folder's or its own, whose name has something Windows doesn't allow — replaced or not. */
    readonly refused: readonly string[];
}

export interface Plan {
    /** In the order the entries came. */
    readonly entries: readonly PlannedEntry[];
    readonly renamed: number;
    readonly unchanged: number;
    readonly collisions: number;
    /** Entries with a name kept inside an app (`keptInApp`) — one whose path is composed above it is in `renamed` too. */
    readonly inApp: number;
    readonly unreadable: number;
    readonly marked: number;
    readonly macOnly: number;
}

/** The plan's counts, with the Mac-only entries left out when the user leaves them out — those are `left`. */
export interface Tally {
    readonly renamed: number;
    readonly unchanged: number;
    readonly marked: number;
    readonly collisions: number;
    readonly inApp: number;
    readonly unreadable: number;
    readonly left: number;
    /** Names with something Windows doesn't allow, each folder's counted once however much is in it. */
    readonly refused: number;
}

export function tally(plan: Plan, leaveOutMacOnly: boolean): Tally {
    const kept = plan.entries.filter((entry) => !(leaveOutMacOnly && entry.macOnly));
    const count = (change: Change) => kept.filter((entry) => entry.change === change).length;
    return {
        renamed: count("renamed"),
        unchanged: count("unchanged"),
        marked: count("marked"),
        collisions: count("collision"),
        inApp: kept.filter((entry) => entry.keptInApp).length,
        unreadable: count("unreadable"),
        left: plan.entries.length - kept.length,
        refused: new Set(kept.flatMap((entry) => entry.refused)).size,
    };
}

/**
 * Whether more is left once the Mac-only entries go than the folders that held them: a file, or a folder that held
 * nothing to begin with. Where it isn't, leaving them out is no change worth a download — it would be of the same
 * folders, empty. True where nothing goes.
 */
export function staysIn(plan: Plan, leaveOutMacOnly: boolean): boolean {
    if (!leaveOutMacOnly || !plan.entries.some((entry) => entry.macOnly)) return true;
    const kept = plan.entries.filter((entry) => !entry.macOnly);
    if (kept.some((entry) => !entry.isFolder)) return true;
    return kept.some((folder) => !plan.entries.some((entry) => entry.to.startsWith(`${folder.to}/`)));
}

/** Every folder above `path`: "a/b/c.txt" is in "a" and "a/b" — and "/a/b", as some zips have it, in "/a". */
function foldersAbove(path: string): string[] {
    const folders: string[] = [];
    for (let end = path.indexOf("/", 1); end > 0; end = path.indexOf("/", end + 1)) folders.push(path.slice(0, end));
    return folders;
}

/** The folder the item at `path` is in — empty at the top. */
function folderOf(path: string): string {
    return path.slice(0, Math.max(path.lastIndexOf("/"), 0));
}

/** The first name in `path` — all of it, for a name alone. */
function topOf(path: string): string {
    const end = path.indexOf("/");
    return end < 0 ? path : path.slice(0, end);
}

/** How many names `path` has in it. */
function depthOf(path: string): number {
    return path.split("/").length;
}

/** The paths already spoken for — a folder's by the folder itself, or by anything in it. */
class TakenPaths {
    readonly #files = new Set<string>();
    readonly #folders = new Set<string>();
    /** All of them, for Windows: there two names that differ only in case are one. */
    readonly #inAnyCase = new Set<string>();

    /** Whether an entry can be at `path`: a file where nothing is, a folder where no file is, both in folders alone. */
    allows(path: string, isFolder: boolean): boolean {
        if (this.#files.has(path) || (!isFolder && this.#folders.has(path))) return false;
        return !foldersAbove(path).some((folder) => this.#files.has(folder));
    }

    /**
     * Where a file goes whose name had something replaced: at `path`, or the first of "name 2.txt", "name 3.txt" … that
     * is free; null where a number can't help, a file being where a folder above it would be.
     */
    place(path: string): string | null {
        if (foldersAbove(path).some((folder) => this.#files.has(folder))) return null;
        const leaf = leafOf(path);
        const folder = path.slice(0, path.length - leaf.length);
        return folder + freeName(leaf, false, (name) => this.#inAnyCase.has((folder + name).toLowerCase()));
    }

    take(path: string, isFolder: boolean): void {
        (isFolder ? this.#folders : this.#files).add(path);
        this.#inAnyCase.add(path.toLowerCase());
        for (const folder of foldersAbove(path)) {
            this.#folders.add(folder);
            this.#inAnyCase.add(folder.toLowerCase());
        }
    }
}

/** Where an entry would go, were nothing else there. */
interface Wish {
    readonly entry: Entry;
    readonly to: string;
    /** Something Windows doesn't allow was replaced in it. */
    readonly replaced: boolean;
    readonly refused: readonly string[];
}

/**
 * `entry`'s path for Windows. One handed over under a name another thing had has a number in its path (`handedAs`). Where
 * the name it came under has something Windows doesn't allow, that name is the one replaced, and the number it needs
 * then comes with the other names that had to change (`foldersForWindows`, `TakenPaths.place`): two folders "Apple Inc."
 * are "Apple Inc_" and "Apple Inc_ 2". `refused` keeps to the path as it is here — two things of one name are two.
 */
function windowsPathOf(entry: Entry): WindowsPath {
    const own = windowsPath(entry.path, entry.backslashSplits);
    if (entry.handedAs === undefined) return own;
    const handed = windowsPath(entry.handedAs, entry.backslashSplits);
    const cameUnder = topOf(composedPath(entry.handedAs));
    if (!handed.refused.includes(cameUnder)) return own;
    const top = topOf(composedPath(entry.path));
    return { path: handed.path, refused: handed.refused.map((path) => top + path.slice(cameUnder.length)) };
}

function wishFor(entry: Entry, folders: ReadonlyMap<string, string> | null): Wish {
    if (!entry.readable) return { entry, to: entry.path, replaced: false, refused: [] };
    const whole = composedPath(entry.path);
    const { path, refused } = windowsPathOf(entry);
    if (folders === null || refused.length === 0) return { entry, to: whole, replaced: false, refused };
    const folder = folders.get(folderOf(whole));
    const inFolder = folder === undefined ? path : `${folder}/${leafOf(path)}`;
    return { entry, to: (entry.isFolder ? folders.get(whole) : undefined) ?? inFolder, replaced: true, refused };
}

/**
 * Where each folder goes once what Windows doesn't allow is replaced, by its composed path. Two folders stay two: one
 * whose new name something beside it has already — in any case — gets a number, "name 2".
 */
function foldersForWindows(entries: readonly Entry[]): ReadonlyMap<string, string> {
    // Each item, a folder first being one by having something in it, and the name it can have on Windows.
    const items = new Map<string, { readonly fit: string; isFolder: boolean }>();
    for (const entry of entries) {
        if (!entry.readable) continue;
        const whole = composedPath(entry.path);
        const { path } = windowsPathOf(entry);
        // The same names in the same places, and nothing before a slash at the start.
        const fits = path.split("/").slice(path.startsWith("/") ? 1 : 0);
        [...foldersAbove(whole), whole].forEach((item, depth) => {
            const isFolder = item !== whole || entry.isFolder;
            const known = items.get(item);
            if (known === undefined) items.set(item, { fit: fits[depth] ?? leafOf(item), isFolder });
            else known.isFolder ||= isFolder;
        });
    }
    // The names each folder holds for good, then those of the folders whose own had to change.
    const taken = new Map<string, Set<string>>();
    const namesIn = (folder: string) => {
        const names = taken.get(folder) ?? new Set<string>();
        taken.set(folder, names);
        return names;
    };
    for (const [item, { fit }] of items) if (fit === leafOf(item)) namesIn(folderOf(item)).add(fit.toLowerCase());
    const places = new Map<string, string>();
    for (const [item, { fit, isFolder }] of items) {
        if (!isFolder) continue;
        let name = fit;
        if (fit !== leafOf(item)) {
            const names = namesIn(folderOf(item));
            name = freeName(fit, true, (each) => names.has(each.toLowerCase()));
            names.add(name.toLowerCase());
        }
        const above = places.get(folderOf(item));
        places.set(
            item,
            above === undefined ? item.slice(0, -leafOf(item).length || undefined) + name : `${above}/${name}`,
        );
    }
    return places;
}

/**
 * What happens to each name — each folder's in the path and the file's, but for the names inside an app: composed
 * (`composedPath`) and, with `replaceRefused`, rid of what Windows doesn't allow (`windowsPath`).
 *
 * Two files must not end up at one path, nor a file at a folder's, or one would cover the other when unpacked: an entry
 * whose path is already right keeps it, then the first to compose to a path takes it, and any other that can't be
 * there with it keeps its own name — for a folder, with everything in it. Two spellings of a folder's name are one folder,
 * and what they hold comes together. Those with something replaced come last, and get a number where the name is taken
 * (`foldersForWindows` has the folders'): under their own names, Windows would stop at them. Among them a folder comes
 * before a file, and what is deeper before what is higher — a folder has its place by then, so the number goes to the
 * file beside it, in whatever order a zip lists the two.
 */
export function planNames(entries: readonly Entry[], replaceRefused: boolean): Plan {
    const taken = new TakenPaths();
    const folders = replaceRefused ? foldersForWindows(entries) : null;
    const wishes = entries.map((entry) => wishFor(entry, folders));
    for (const { entry, to } of wishes) if (entry.readable && to === entry.path) taken.take(to, entry.isFolder);
    // Where each entry whose name changes goes — none for one that can't be there.
    const targets = new Map<Wish, string>();
    const changing = wishes.filter((wish) => wish.to !== wish.entry.path);
    const replaced = changing.filter((each) => each.replaced);
    const replacedFiles = replaced.filter((each) => !each.entry.isFolder);
    // A stable sort: those of one depth stay in the order they came.
    replacedFiles.sort((one, other) => depthOf(other.to) - depthOf(one.to));
    const inTurn = [
        ...changing.filter((each) => !each.replaced),
        ...replaced.filter((each) => each.entry.isFolder),
        ...replacedFiles,
    ];
    for (const wish of inTurn) {
        const isFolder = wish.entry.isFolder;
        const isFree = () => (taken.allows(wish.to, isFolder) ? wish.to : null);
        const to = wish.replaced && !isFolder ? taken.place(wish.to) : isFree();
        if (to === null) continue;
        taken.take(to, isFolder);
        targets.set(wish, to);
    }
    const planned = wishes.map((wish): PlannedEntry => {
        const entry = wish.entry;
        const base = {
            from: entry.handedAs ?? entry.path,
            isFolder: entry.isFolder,
            keptInApp: false,
            macOnly: entry.readable && isMacOnly(entry.path, entry.isFolder),
            refused: wish.refused,
        };
        if (!entry.readable) return { ...base, to: entry.path, change: "unreadable" };
        const keptInApp = composed(wish.to) !== wish.to;
        if (wish.to === entry.path) {
            if (keptInApp) return { ...base, to: entry.path, change: "inApp", keptInApp };
            return { ...base, to: entry.path, change: entry.portable ? "unchanged" : "marked" };
        }
        const to = targets.get(wish);
        if (to === undefined) return { ...base, to: entry.path, change: "collision" };
        return { ...base, to, change: "renamed", keptInApp };
    });
    return planOf(planned);
}

/**
 * The plan with the entries that only have a number among the renamed ones. The number keeps two things of one name apart
 * in the zip they go into; when no zip is to be made, their names are as right as they were.
 */
export function countingNumbers(plan: Plan): Plan {
    return planOf(plan.entries.map((entry) => (entry.to === entry.from ? entry : { ...entry, change: "renamed" })));
}

function planOf(entries: readonly PlannedEntry[]): Plan {
    const count = (change: Change) => entries.filter((entry) => entry.change === change).length;
    return {
        entries,
        renamed: count("renamed"),
        unchanged: count("unchanged"),
        collisions: count("collision"),
        inApp: entries.filter((entry) => entry.keptInApp).length,
        unreadable: count("unreadable"),
        marked: count("marked"),
        macOnly: entries.filter((entry) => entry.macOnly).length,
    };
}
