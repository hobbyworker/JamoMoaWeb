// What the user handed over, read: files picked one by one or with a folder (File, its folder path in
// webkitRelativePath), and files and folders dropped (the drop's entries — a folder is walked to its last file).

import {
    failed,
    namesApart,
    succeeded,
    type HandedFile,
    type Handover,
    type Intake,
    type Picked,
    type Progress,
    type ReadFailure,
    type Result,
} from "$domain";
import { BlobContent } from "./content";

export class BrowserIntake implements Intake {
    async read(picked: readonly Picked[], progress: Progress): Promise<Result<Handover, ReadFailure>> {
        const files: HandedFile[] = [];
        const folders = new Set<string>();
        const numbered = new Map<string, string>();
        const found = (file: HandedFile) => {
            files.push(file);
            progress(files.length, null);
        };
        const tops = topsOf(picked);
        try {
            for (const [index, item] of picked.entries()) {
                await take(item, tops[index] ?? item.name, found, folders, numbered);
            }
        } catch (error) {
            if (error instanceof TypeError || error instanceof RangeError) throw error;
            return failed("unreadable");
        }
        return succeeded({ files, folders: [...folders], numbered, folder: onlyFolder(files, folders) });
    }
}

/**
 * What each item is called at the top of what was handed over. Items from here and there can have one name; which of
 * them gets a number is the domain's rule (`namesApart`). The files of one picked folder come one by one, each with the
 * folder in its path, and stay together.
 */
function topsOf(picked: readonly Picked[]): string[] {
    const folderOf = (item: Picked) =>
        item instanceof File && item.webkitRelativePath ? item.webkitRelativePath : null;
    const apart = namesApart(
        picked
            .filter((item) => folderOf(item) === null)
            .map((item) => ({ name: item.name, isFolder: isFolderEntry(item) })),
    );
    let next = 0;
    return picked.map((item) => {
        const path = folderOf(item);
        if (path !== null) return firstOf(path);
        const top = apart[next] ?? item.name;
        next += 1;
        return top;
    });
}

function firstOf(path: string): string {
    return path.split("/")[0] ?? path;
}

/** Takes `item`, or everything in it — under `top`, the name of what it was handed over in. */
async function take(
    item: Picked,
    top: string,
    found: (file: HandedFile) => void,
    folders: Set<string>,
    numbered: Map<string, string>,
): Promise<void> {
    if (item instanceof File) {
        const path = item.webkitRelativePath || top;
        if (path === top && top !== item.name) numbered.set(path, item.name);
        found({ path, content: new BlobContent(item) });
        addFoldersOf(path, folders);
    } else if (isFolderEntry(item)) {
        const path = pathOf(item, top);
        noteNumber(path, item, numbered);
        folders.add(path);
        for (const child of await childrenOf(item)) await take(child, top, found, folders, numbered);
    } else if (isFileEntry(item)) {
        const path = pathOf(item, top);
        noteNumber(path, item, numbered);
        found({ path, content: new BlobContent(await fileOf(item)) });
        addFoldersOf(path, folders);
    }
}

/** The one folder everything sits in, when there is one — the name a zip of it takes. */
function onlyFolder(files: readonly HandedFile[], folders: ReadonlySet<string>): string | null {
    const tops = new Set([...files.map((file) => file.path), ...folders].map(firstOf));
    const [top] = tops;
    return tops.size === 1 && top !== undefined && folders.has(top) ? top : null;
}

/** Every folder above `path`: "a/b/c.txt" adds "a" and "a/b". */
function addFoldersOf(path: string, folders: Set<string>): void {
    for (let end = path.indexOf("/"); end > 0; end = path.indexOf("/", end + 1)) folders.add(path.slice(0, end));
}

/** Notes the path a dropped entry has of its own, where `path` has a number in it. */
function noteNumber(path: string, entry: FileSystemEntry, numbered: Map<string, string>): void {
    const own = entry.fullPath.replace(/^\/+/, "");
    if (path !== own) numbered.set(path, own);
}

/** A dropped entry's path inside what was dropped, with `top` for the first name in it. */
function pathOf(entry: FileSystemEntry, top: string): string {
    return entry.fullPath.replace(/^\/*[^/]*/, () => top);
}

function isFolderEntry(item: Picked): item is FileSystemDirectoryEntry {
    return "isDirectory" in item && item.isDirectory === true && "createReader" in item;
}

function isFileEntry(item: Picked): item is FileSystemFileEntry {
    return "isFile" in item && item.isFile === true && "file" in item;
}

/** Everything in a dropped folder — the browser hands it over a batch at a time, until a batch comes back empty. */
function childrenOf(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
    const reader = folder.createReader();
    const children: FileSystemEntry[] = [];
    return new Promise((resolve, reject) => {
        const next = () =>
            reader.readEntries((batch) => {
                if (batch.length === 0) {
                    resolve(children);
                    return;
                }
                children.push(...batch);
                next();
            }, reject);
        next();
    });
}

function fileOf(entry: FileSystemFileEntry): Promise<File> {
    return new Promise((resolve, reject) => entry.file(resolve, reject));
}
