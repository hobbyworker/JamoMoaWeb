// How the names in a zip are read. An entry says its name is Unicode — with a flag, or with a Unicode copy beside it — or
// says nothing; then only the zip as a whole tells, and where it doesn't, the name is left alone.

/** What an entry of a zip tells of its name, before anyone reads it. */
export interface StoredName {
    /** The entry says the name is UTF-8. */
    readonly flagged: boolean;
    /** A Unicode copy of the name is beside it, and is this name's. */
    readonly copied: boolean;
    /** Nothing but ASCII — the same bytes in every encoding. */
    readonly ascii: boolean;
    /** The stored bytes are valid UTF-8. */
    readonly utf8: boolean;
    /** Made on a system whose names are UTF-8 whether a zip says so or not — a Mac, Linux. */
    readonly fromUnix: boolean;
}

/** How one name is read. */
export interface NameReading {
    /** Where the name's text is: the stored bytes as UTF-8, the Unicode copy — or nowhere, a name that can't be read. */
    readonly text: "stored" | "copy" | null;
    /** What the entry's `portable` is: whether the stored name stays as it is where nothing in it changes. */
    readonly portable: boolean;
}

/**
 * How each name of one zip is read, in their order.
 *
 * One tool wrote every name the zip doesn't mark, in one encoding — so they are UTF-8 only when each of them reads as
 * UTF-8. A name in an old code page can be valid UTF-8 by chance (in CP949, "표" is the bytes of "ǥ"); beside one that
 * isn't, it is taken for what it is, and none of them is read.
 *
 * Read so, a name still isn't marked: on a system that doesn't take UTF-8 for granted it comes out garbled. It is
 * written again with the mark (`portable` false) where it was made on a system whose names are UTF-8 — a zip made on a
 * Mac marks no name. Made elsewhere, the bytes may be another encoding's after all, which the mark would garble for the
 * system that wrote them: there the name stays as it is unless it has to change.
 */
export function readingsOf(names: readonly StoredName[]): NameReading[] {
    const unmarkedAreUnicode = names.every((name) => name.flagged || name.copied || name.utf8);
    return names.map((name): NameReading => {
        if (name.flagged) return { text: name.utf8 ? "stored" : null, portable: true };
        // The stored name beside a copy is in some other encoding, unless it is plain ASCII.
        if (name.copied) return { text: "copy", portable: name.ascii };
        if (name.ascii) return { text: "stored", portable: true };
        if (!unmarkedAreUnicode) return { text: null, portable: false };
        return { text: "stored", portable: !name.fromUnix };
    });
}
