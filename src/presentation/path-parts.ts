/** A stretch of a path as the page draws it. */
export interface PathPart {
    readonly text: string;
    /**
     * One name with a `/` of its own in it, to be drawn as one piece: beside the `/` between folders it would read as a
     * folder and what is in it.
     */
    readonly oneName: boolean;
}

/**
 * `path` as the page draws it. Where Finder shows a `:` in a name as a `/` (`colonsAsSlashes`), each name with one is a
 * part of its own; everything around such names, and everything elsewhere, stays as it is.
 */
export function pathParts(path: string, colonsAsSlashes: boolean): readonly PathPart[] {
    if (!colonsAsSlashes || !path.includes(":")) return [{ text: path, oneName: false }];
    const parts: PathPart[] = [];
    let plain = "";
    path.split("/").forEach((name, index) => {
        if (index > 0) plain += "/";
        if (!name.includes(":")) {
            plain += name;
            return;
        }
        if (plain !== "") parts.push({ text: plain, oneName: false });
        parts.push({ text: name.replaceAll(":", "/"), oneName: true });
        plain = "";
    });
    if (plain !== "") parts.push({ text: plain, oneName: false });
    return parts;
}
