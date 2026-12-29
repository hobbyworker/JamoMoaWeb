// The language the page around the element is in: the element's `lang`, or its nearest ancestor's — and only when nothing
// says one, the browser's languages. Which of its languages the converter then speaks is the presentation's choice
// (pickLanguage); this only reads, and hears the page change it.

/** What the page says of its language — the shape of the presentation's PageReading. */
export interface LanguageReading {
    /** The `lang` of the element or its nearest ancestor that says one, as written. Null: none does. */
    readonly declared: string | null;
    /** The browser's languages, most wanted first. */
    readonly browser: readonly string[];
}

/** An element as far as this reads it: the converter, an ancestor, or <html>. */
export interface PageElement {
    readonly parentElement: PageElement | null;
    getAttribute(name: string): string | null;
}

/** The parts of the page this reads. */
export interface LanguagePage<Host extends PageElement, Root extends PageElement> {
    readonly host: Host;
    /** The document's root: the last to say a language, for a converter inside another element's shadow root too. */
    readonly root: Root;
    readonly languages: readonly string[];
    /** Watches both for a changed `lang` — observeLanguage in a browser. */
    readonly observe: (host: Host, root: Root, changed: () => void) => { disconnect(): void };
}

/** Reads the page's language for the element `page.host`. */
export class PageLanguage<Host extends PageElement, Root extends PageElement> {
    readonly #page: LanguagePage<Host, Root>;

    constructor(page: LanguagePage<Host, Root>) {
        this.#page = page;
    }

    read(): LanguageReading {
        return { declared: this.#declared(), browser: [...this.#page.languages] };
    }

    /** Hears the page change a `lang`; gives back what stops it. */
    watch(run: (reading: LanguageReading) => void): () => void {
        const observer = this.#page.observe(this.#page.host, this.#page.root, () => run(this.read()));
        return () => observer.disconnect();
    }

    /** An empty `lang` says nothing here: the next element up is asked. */
    #declared(): string | null {
        for (let at: PageElement | null = this.#page.host; at !== null; at = at.parentElement) {
            const code = at.getAttribute("lang")?.trim();
            if (code) return code;
        }
        return this.#page.root.getAttribute("lang")?.trim() || null;
    }
}

/** Watches `root` and everything below it for a changed `lang`, and `host` where it is out of the root's sight. */
export function observeLanguage(host: Element, root: Element, changed: () => void): { disconnect(): void } {
    const observer = new MutationObserver(changed);
    observer.observe(root, { attributes: true, attributeFilter: ["lang"], subtree: true });
    if (!root.contains(host)) observer.observe(host, { attributes: true, attributeFilter: ["lang"] });
    return observer;
}
