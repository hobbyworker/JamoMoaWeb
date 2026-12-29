/**
 * The name this browser saves a download under when a page asks for `name`. A page can't find out: the browser takes the
 * name it is given and changes what it won't put in a file's name, each by rules of its own. These are those rules, as
 * measured in Chrome 159, Firefox 162 and Safari 27.3 — for the page to say what will be there to look for; the name the
 * browser is given isn't touched.
 *
 * Not in it, being beyond a page: the number added when the folder has a file of that name, and how much of a long name
 * Chrome keeps on Windows, which goes by how long the folder's own path is.
 */
export function savedName(name: string, browser: { readonly userAgent: string }): string {
    const { userAgent } = browser;
    if (/Firefox\//.test(userAgent)) return savedByFirefox(name);
    if (/Chrome\//.test(userAgent)) return savedByChromium(name, /Windows/.test(userAgent));
    // Safari — and every browser on an iPhone or iPad, being Safari's engine under another name.
    return savedBySafari(name);
}

/** Chrome, Edge and the others built on Chromium. */
function savedByChromium(name: string, onWindows: boolean): string {
    const saved = name
        .replace(/^\.+|\.+$/g, "")
        .replace(/["*/:<>?\\|\p{Cc}\p{Cf}\p{Noncharacter_Code_Point}]/gu, "_")
        .replace(/^[\p{White_Space}.~]|[\p{White_Space}.~]$/gu, "_");
    if (!onWindows) {
        const [stem, extension] = halvesOf(saved);
        return fitting(stem, 244 - bytesOf(extension), bytesOf) + extension;
    }
    // `ABCDEF~1.TXT` is how Windows calls a file with a longer name: nothing that could be one is let through.
    const short = /^[^\s"\\/:+|<>=;?,*.]{1,8}(?:\.[^\s"\\/:+|<>=;?,*.]{0,3})?$/.test(saved);
    return (short ? saved.replaceAll("~", "_") : saved).replace(/\.(?:lnk|local|scf|url)$/i, ".download");
}

function savedByFirefox(name: string): string {
    const [stem, extension] = halvesOf(
        name
            .replace(/[\p{Zl}\p{Zp}]/gu, "")
            .replace(/[\\/:*?"<>|%\p{Cc}]|(?![\u180e\ufeff])\p{Cf}/gu, "_")
            .replace(/[\p{Zs}\ufeff]+/gu, (spaces) => (spaces.startsWith("\u3000") ? "\u3000" : " "))
            .replace(/^[ \u3000.\u180e]+|[ \u3000.\u180e]+$/g, ""),
    );
    const kind = extension.replaceAll(" ", "");
    const saved = fitting(stem, 250 - bytesOf(kind), bytesOf) + kind;
    // A shortcut, or another file a system acts on by its name alone.
    return /^\.(?:desktop|lnk|local|scf|url)$/i.test(kind) ? `${saved}.download` : saved;
}

function savedBySafari(name: string): string {
    // It goes through a header on the way, where a backslash only marks the character after it.
    const quoted = name.replace(/[:/]/g, "_").replace(/\\+/g, (marks, at: number) => (at === 0 ? marks : ""));
    const saved = unescaped(unescaped(quoted))
        .replaceAll("\0", "")
        .replace(/[:/\u202e]/g, "-")
        .replace(/^\.+/, "");
    // Counted as it is stored, taken apart: a Korean syllable is six bytes or nine.
    const stored = (text: string) => bytesOf(text.normalize("NFD"));
    if (stored(saved) <= 254) return saved;
    const [stem, extension] = halvesOf(saved);
    const end = `…${extension}`;
    const letters = Array.from(new Intl.Segmenter().segment(stem), ({ segment }) => segment);
    return fitting(letters, 254 - stored(end), stored) + end;
}

/** `name` with each `%EA%B0%80` in it as the character it stands for — or as it is, when one stands for none. */
function unescaped(name: string): string {
    try {
        return decodeURIComponent(name);
    } catch {
        return name;
    }
}

const bytesOf = (text: string): number => new TextEncoder().encode(text).length;

/** What is before a name's extension, and the extension with its full stop. */
export function halvesOf(name: string): [stem: string, extension: string] {
    const dot = name.lastIndexOf(".");
    const end = dot > 0 ? dot : name.length;
    return [name.slice(0, end), name.slice(end)];
}

/** As many of `characters`, from the first, as `room` has a place for. */
function fitting(characters: Iterable<string>, room: number, sizeOf: (text: string) => number): string {
    let left = room;
    let kept = "";
    for (const character of characters) {
        left -= sizeOf(character);
        if (left < 0) break;
        kept += character;
    }
    return kept;
}
