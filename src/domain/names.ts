// Names are compared code unit by code unit: `===` on two strings never treats a decomposed name as equal to its composed
// form, which is the one difference that matters here.

/**
 * Whether `character` — one code point — is one NFC never yields: composing it alone gives another character. These
 * are Unicode's full composition exclusions, which the standard forms replace for good: a compatibility ideograph
 * (U+FA19) with the unified one (U+795E), the ohm sign (U+2126) with the Greek omega. Nothing brings the original
 * back, and for an ideograph the shape a person reads can change.
 */
function isKept(character: string): boolean {
    // The first of them is U+0340.
    return character >= "\u0340" && character.normalize("NFC") !== character;
}

/**
 * `name` composed: NFC, the form Windows, the web and most other systems expect — but for the characters NFC would
 * replace for good: they stay exactly as they are, and each stretch between them is composed. So a name only ever has
 * characters put together — the macOS app's rule.
 */
export function composed(name: string): string {
    if (!/[\u0340-\uffff]/.test(name)) return name.normalize("NFC");
    let result = "";
    let stretch = "";
    // By code point: one beyond the first plane is two units of the string.
    for (const character of name) {
        if (isKept(character)) {
            result += stretch.normalize("NFC") + character;
            stretch = "";
        } else {
            stretch += character;
        }
    }
    return result + stretch.normalize("NFC");
}

/**
 * `path` composed — "/" never combines with its neighbours, so that is each name in it composed in turn — but for what
 * is inside an app, a folder whose name ends in `.app`: an app's signature covers the names in it, and with others it
 * wouldn't open. The app's own name is composed like any other.
 */
export function composedPath(path: string): string {
    const inside = insideAppAt(path);
    return composed(path.slice(0, inside)) + path.slice(inside);
}

/** Where in `path` what is inside an app starts — at its end when nothing is. */
function insideAppAt(path: string): number {
    const app = /^[^]*?\.app\//i.exec(path);
    return app === null ? path.length : app[0].length;
}

/** The app `path` is inside of, by the app's own path — null for a path in none, the app's own among them. */
export function appOf(path: string): string | null {
    const inside = insideAppAt(path);
    return inside === path.length ? null : path.slice(0, inside - 1);
}

/**
 * What Windows keeps for a device — the console, a printer, a serial port — in any case, whatever extension and spaces
 * come after it.
 */
const deviceName = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[1-9¹²³]) *(?=\.|$)/i;

/**
 * `name` composed, with an underscore — what Windows itself puts there — for each character Windows doesn't allow in a
 * name: the reserved ones, control characters, and a space or a full stop at the end. A device's name gets one after it:
 * `aux.txt` is `aux_.txt`. One such name in a zip is enough to stop Windows from unpacking the rest. The macOS app's rule
 * for the names in the zips it makes.
 */
export function windowsName(name: string): string {
    // Composed first: "≮" taken apart has a "<" in it.
    return composed(name)
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
        .replace(/[ .]$/, "_")
        .replace(deviceName, "$&_");
}

/** A path as Windows can have it. */
export interface WindowsPath {
    /** `composedPath` with each name in it as `windowsName` has it — but for what is inside an app. */
    readonly path: string;
    /** Each path in it, a folder's or its own, whose name has something Windows doesn't allow — composed. */
    readonly refused: readonly string[];
}

/** `path` for Windows. Where `backslashSplits`, a backslash is between two names and stays, like "/". */
export function windowsPath(path: string, backslashSplits: boolean): WindowsPath {
    const whole = composedPath(path);
    const inside = insideAppAt(whole);
    const refused: string[] = [];
    const names = backslashSplits ? /[^/\\]+/g : /[^/]+/g;
    const before = whole.slice(0, inside).replace(names, (name, at: number) => {
        // "." and ".." are no names: a zip may start its paths with the folder it was made in.
        if (name === "." || name === "..") return name;
        const fit = windowsName(name);
        if (fit !== name) refused.push(whole.slice(0, at + name.length));
        return fit;
    });
    return { path: before + whole.slice(inside), refused };
}

/** The last part of a path whose folders are joined by "/". */
export function leafOf(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
}

/** What a filename extension never has in it: a space, or a character that only turns the direction of the text. */
const notInExtension = /[ \u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/;

/**
 * Where the filename extension of a file's `name` starts — at its full stop — or the name's end when it has none:
 * what follows the last full stop is one unless nothing does, the name starts with that stop, or it has a space in it
 * ("Apple Inc. Report" has none). As macOS takes a name apart.
 */
function extensionAt(name: string): number {
    const dot = name.lastIndexOf(".");
    const extension = name.slice(dot + 1);
    return dot > 0 && extension !== "" && !notInExtension.test(extension) ? dot : name.length;
}

/**
 * `name`, or the first of "name 2.txt", "name 3.txt" … that isn't taken. The number goes before a file's extension; a
 * full stop in a folder's name is part of the name.
 */
export function freeName(name: string, isFolder: boolean, isTaken: (name: string) => boolean): string {
    if (!isTaken(name)) return name;
    const end = isFolder ? name.length : extensionAt(name);
    for (let number = 2; ; number += 1) {
        const numbered = `${name.slice(0, end)} ${number}${name.slice(end)}`;
        if (!isTaken(numbered)) return numbered;
    }
}

/**
 * The names things handed over from here and there have once they are beside each other, in their order. Those that
 * would be one name — in any case, in either spelling: on most systems that is one — can't all keep it: the first does,
 * and each after it gets the first number none of the names has, "a 2.txt". So a name that is nobody else's never gives
 * way, wherever it comes: of "a.txt", "a.txt" and "a 2.txt" the second is "a 3.txt". The macOS app's rule for the files
 * it packs.
 */
export function namesApart(items: readonly { readonly name: string; readonly isFolder: boolean }[]): string[] {
    const key = (name: string) => composed(name).toLowerCase();
    const taken = new Set<string>();
    const names: string[] = [];
    const twins: { readonly index: number; readonly isFolder: boolean }[] = [];
    for (const [index, { name, isFolder }] of items.entries()) {
        names.push(name);
        if (taken.has(key(name))) twins.push({ index, isFolder });
        else taken.add(key(name));
    }
    for (const { index, isFolder } of twins) {
        const name = freeName(names[index] ?? "", isFolder, (each) => taken.has(key(each)));
        taken.add(key(name));
        names[index] = name;
    }
    return names;
}

/**
 * Whether a path is one only a Mac has a use for: the `__MACOSX` folder Finder puts in a zip (each file's extended
 * attributes, as an AppleDouble `._` file) and an unpacked zip may have left in any folder, a stray `._` file outside it,
 * a folder's `.DS_Store` (how Finder showed it), or a folder's custom icon (`Icon` and a carriage return). Elsewhere they
 * are clutter. Nothing inside an app is: the app's signature covers what is in it.
 */
export function isMacOnly(path: string, isFolder: boolean): boolean {
    const inside = insideAppAt(path);
    const leaf = leafOf(path);
    if (path.slice(0, inside).split("/").slice(0, -1).includes("__MACOSX")) return true;
    if (inside < path.length) return false;
    return leaf === ".DS_Store" || leaf.startsWith("._") || leaf === "Icon\r" || (isFolder && leaf === "__MACOSX");
}

/** Whether `name` ends in the filename extension `extension` — how the browser and the system tell a file's kind too. */
export function hasExtension(name: string, extension: string): boolean {
    return name.toLowerCase().endsWith(`.${extension}`);
}
