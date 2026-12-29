import type { Content, Delivery } from "$domain";
import { blobOf } from "./content";
import { halvesOf, savedName } from "./saved-name";

/**
 * Whether this system keeps the names it is given — a download's, and those of the files it unzips. Apple's systems
 * don't: they store names taken apart, the way their file interfaces always have. Measured on macOS 27: Safari 27 takes
 * a download's composed name apart as it saves the file, and so does Finder as it unzips (as libarchive's `tar` does,
 * while `ditto` and `unzip` keep the names). Other browsers there aren't trusted with it until measured; elsewhere names
 * are kept.
 */
export function keepsNames(browser: { readonly userAgent: string }): boolean {
    return !/Macintosh|iPhone|iPad/.test(browser.userAgent);
}

/**
 * Whether a download called `name` is saved under it. One that starts with a full stop isn't, wherever it is: every
 * browser takes that off, a file with one being hidden on many systems.
 */
export function keepsName(name: string, browser: { readonly userAgent: string }): boolean {
    return keepsNames(browser) && !name.startsWith(".");
}

/**
 * `blob` as the browser is handed it, to be saved as `name`. To a name without an extension Chrome adds the one of the
 * content's type, and `.txt` when it has no type: `README` would be saved as `README.txt`. A type nobody uses has none —
 * not even on Windows, where Chrome looks in the registry first, and a program may have given any known type one there.
 */
function typedFor(blob: Blob, name: string): Blob {
    const [, extension] = halvesOf(name);
    return extension === "" ? blob.slice(0, blob.size, "application/x-no-extension") : blob;
}

/** Hands content to the user as a download, through a link the page clicks for them. */
export class BrowserDelivery implements Delivery {
    readonly #page: Document;
    readonly #browser: { readonly userAgent: string };

    constructor(page: Document, browser: { readonly userAgent: string }) {
        this.#page = page;
        this.#browser = browser;
    }

    savedAs(name: string): string {
        return savedName(name, this.#browser);
    }

    deliver(content: Content, name: string): void {
        const url = URL.createObjectURL(typedFor(blobOf(content), this.savedAs(name)));
        const link = this.#page.createElement("a");
        link.href = url;
        link.download = name;
        link.hidden = true;
        this.#page.body.append(link);
        link.click();
        link.remove();
        // The download holds the data once it has begun; the address only has to outlive the start.
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }
}
