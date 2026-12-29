import { describe, expect, it } from "vitest";
import {
    ExportUseCase,
    failed,
    fileNameOf,
    InspectUseCase,
    namesApart,
    outcomeOf,
    succeeded,
    type Archive,
    type ArchiveFormat,
    type Content,
    type Delivery,
    type Entry,
    type Handover,
    type Inspection,
    type Intake,
    type PackedFile,
    type Picked,
} from "$domain";

const nfd = (text: string) => text.normalize("NFD");

/** Content as the tests make it: a label. */
const content = (label: string): Content & { readonly label: string } => ({ size: label.length, label });

class FakeIntake implements Intake {
    constructor(readonly handover: Handover | null) {}
    async read() {
        return this.handover === null ? failed("unreadable" as const) : succeeded(this.handover);
    }
}

class FakeArchives implements ArchiveFormat {
    readonly extension = "zip";
    rewritten: readonly (string | null)[] | null = null;
    packed: { files: readonly PackedFile[]; folders: readonly string[] } | null = null;
    constructor(readonly archive: Archive | null) {}
    async open() {
        return this.archive === null ? failed("notAnArchive" as const) : succeeded(this.archive);
    }
    async rewrite(_archive: Archive, paths: readonly (string | null)[]) {
        this.rewritten = paths;
        return succeeded(content("rewritten"));
    }
    async pack(files: readonly PackedFile[], folders: readonly string[]) {
        this.packed = { files, folders };
        return succeeded(content("packed"));
    }
}

class FakeDelivery implements Delivery {
    delivered: { content: Content; name: string } | null = null;
    deliver(given: Content, name: string) {
        this.delivered = { content: given, name };
    }
    savedAs(name: string) {
        return name.replaceAll(":", "_");
    }
}

const picked: Picked[] = [{ name: "anything" }];
const nothing = () => {};
const keep = { leaveOutMacOnly: false, replaceRefused: false };
const leaveOut = { ...keep, leaveOutMacOnly: true };
const replace = { ...keep, replaceRefused: true };
const handover = (
    files: string[],
    folders: string[] = [],
    folder: string | null = null,
    numbered: Record<string, string> = {},
): Handover => ({
    files: files.map((path) => ({ path, content: content(path) })),
    folders,
    folder,
    numbered: new Map(Object.entries(numbered)),
});
/**
 * Loose things handed over together, as the intake reads them: a file by its name, a folder as its name and the files
 * in it — each under the name `namesApart` gives it.
 */
const loose = (...items: (string | readonly [string, ...string[]])[]): Handover => {
    const tops = namesApart(
        items.map((item) =>
            typeof item === "string" ? { name: item, isFolder: false } : { name: item[0], isFolder: true },
        ),
    );
    const files: string[] = [];
    const folders: string[] = [];
    const numbered: Record<string, string> = {};
    const note = (path: string, own: string) => {
        if (path !== own) numbered[path] = own;
        return path;
    };
    for (const [index, item] of items.entries()) {
        const top = tops[index] ?? "";
        if (typeof item === "string") {
            files.push(note(top, item));
            continue;
        }
        const [name, ...inside] = item;
        folders.push(note(top, name));
        for (const child of inside) files.push(note(`${top}/${child}`, `${name}/${child}`));
    }
    return handover(files, folders, null, numbered);
};
const entry = (path: string, isFolder = false, portable = true): Entry => ({
    path,
    isFolder,
    readable: true,
    portable,
    backslashSplits: false,
});

async function inspected(
    given: Handover,
    archives: FakeArchives,
    downloadKeeps: (name: string) => boolean = () => true,
): Promise<Inspection> {
    const result = await new InspectUseCase(new FakeIntake(given), archives, downloadKeeps).run(picked, nothing);
    if (!result.ok) throw new Error(`not inspected: ${result.failure}`);
    return result.value;
}

describe("InspectUseCase", () => {
    it("plans one file as itself", async () => {
        const inspection = await inspected(handover([nfd("한글.hwp")]), new FakeArchives(null));
        const outcome = outcomeOf(inspection, keep);
        expect([inspection.kind, outcome.download, outcome.plan.renamed]).toEqual([
            "file",
            { kind: "named", name: "한글.hwp" },
            1,
        ]);
    });

    it("puts one file in a zip, named as Finder names one, where downloads don't keep their names", async () => {
        const inspection = await inspected(handover([nfd("한글.hwp")]), new FakeArchives(null), () => false);
        if (inspection.kind !== "files") throw new Error("not wrapped");
        const outcome = outcomeOf(inspection, keep);
        expect([inspection.wrapped, outcome.download]).toEqual([true, { kind: "named", name: "한글.hwp.zip" }]);
        expect(outcome.plan.entries.map((each) => each.to)).toEqual(["한글.hwp"]);
    });

    it("asks of the one file's own name whether a download keeps it", async () => {
        const keepsAllBut = (lost: string) => (name: string) => name !== lost;
        const names = [".설정", "설정"].map(async (name) => {
            const inspection = await inspected(handover([name]), new FakeArchives(null), keepsAllBut(".설정"));
            return [inspection.kind, outcomeOf(inspection, replace).download];
        });
        expect(await Promise.all(names)).toEqual([
            ["files", { kind: "named", name: ".설정.zip" }],
            ["file", { kind: "named", name: "설정" }],
        ]);
    });

    it("opens one zip and plans its entries", async () => {
        const archive = { entries: [entry(nfd("사진/가족.jpg"), false, false)] };
        const inspection = await inspected(handover([nfd("사진.zip")]), new FakeArchives(archive));
        const outcome = outcomeOf(inspection, keep);
        expect([inspection.kind, outcome.download, outcome.plan.entries[0]?.to]).toEqual([
            "archive",
            { kind: "named", name: "사진.zip" },
            "사진/가족.jpg",
        ]);
    });

    it("has something to fix in a zip whose composed names aren't marked as Unicode", async () => {
        const inspection = await inspected(
            handover(["a.zip"]),
            new FakeArchives({ entries: [entry("한글.txt", false, false)] }),
        );
        const outcome = outcomeOf(inspection, keep);
        expect([outcome.plan.renamed, outcome.plan.marked, outcome.changesAnything]).toEqual([0, 1, true]);
    });

    it("passes on a zip that won't open", async () => {
        const result = await new InspectUseCase(
            new FakeIntake(handover(["a.zip"])),
            new FakeArchives(null),
            () => true,
        ).run(picked, nothing);
        expect(result).toEqual(failed("notAnArchive"));
    });

    it("plans a folder's files and folders, and names the zip after the folder", async () => {
        const inspection = await inspected(
            handover([nfd("사진/가족.jpg")], [nfd("사진")], nfd("사진")),
            new FakeArchives(null),
        );
        const outcome = outcomeOf(inspection, keep);
        expect([inspection.kind, outcome.download]).toEqual(["files", { kind: "named", name: "사진.zip" }]);
        expect(outcome.plan.entries.map((each) => each.to)).toEqual(["사진", "사진/가족.jpg"]);
    });

    it("leaves several loose files' zip for the page to name", async () => {
        const inspection = await inspected(handover(["a.txt", "b.txt"]), new FakeArchives(null));
        const { download } = outcomeOf(inspection, keep);
        expect(download).toEqual({ kind: "archive", extension: "zip" });
        expect(fileNameOf(download, "아카이브")).toBe("아카이브.zip");
    });

    it("says when nothing was handed over, and passes on a read that failed", async () => {
        const run = (given: Handover | null) =>
            new InspectUseCase(new FakeIntake(given), new FakeArchives(null), () => true).run(picked, nothing);
        expect(await run(handover([]))).toEqual(failed("empty"));
        expect(await run(null)).toEqual(failed("unreadable"));
    });

    it("counts what only a Mac has a use for", async () => {
        const archive = {
            entries: [entry("__MACOSX", true), entry("__MACOSX/._a.txt"), entry("a.txt"), entry("x/.DS_Store")],
        };
        const inspection = await inspected(handover(["a.zip"]), new FakeArchives(archive));
        expect(outcomeOf(inspection, keep).plan.macOnly).toBe(3);
        expect([keep, leaveOut].map((choices) => outcomeOf(inspection, choices).changesAnything)).toEqual([
            false,
            true,
        ]);
    });
});

describe("what is handed over from here and there", () => {
    const packedAs = async (given: Handover, choices = replace) => {
        const outcome = outcomeOf(await inspected(given, new FakeArchives(null)), choices);
        return outcome.plan.entries.map((each) => each.to);
    };

    // The cases the macOS app's packing is tested with: what it puts in a zip, the web puts in one.
    it("numbers names that come out the same, the one that is right already keeping its place", async () => {
        expect(await packedAs(loose("보고서.txt", nfd("보고서.txt"), ["d", "a*.txt", "a?.txt"]))).toEqual([
            "d",
            "보고서.txt",
            "보고서 2.txt",
            "d/a_.txt",
            "d/a_ 2.txt",
        ]);
        expect(await packedAs(loose("a?.txt", "a_.txt"))).toEqual(["a_ 2.txt", "a_.txt"]);
        expect(await packedAs(loose("READ.txt", "Read.txt"))).toEqual(["READ.txt", "Read 2.txt"]);
        expect(await packedAs(loose("a.txt", "a.txt", "a 2.txt"))).toEqual(["a.txt", "a 3.txt", "a 2.txt"]);
        expect(await packedAs(loose("aux", "aux", "aux 2"))).toEqual(["aux_", "aux_ 2", "aux 2"]);
    });

    it("replaces a folder's name before it numbers it: two folders of one name are both replaced", async () => {
        const two = loose(["Apple Inc.", "x"], ["Apple Inc.", "x"]);
        expect(await packedAs(two)).toEqual(["Apple Inc_", "Apple Inc_ 2", "Apple Inc_/x", "Apple Inc_ 2/x"]);
        expect(await packedAs(two, keep)).toEqual(["Apple Inc.", "Apple Inc. 2", "Apple Inc./x", "Apple Inc. 2/x"]);
        // Each under the name it came with.
        const outcome = outcomeOf(await inspected(two, new FakeArchives(null)), replace);
        expect(outcome.plan.entries.map((each) => each.from)).toEqual([
            "Apple Inc.",
            "Apple Inc.",
            "Apple Inc./x",
            "Apple Inc./x",
        ]);
        expect([outcome.refused, outcome.changesAnything]).toEqual([2, true]);
    });

    it("packs them under those names", async () => {
        const archives = new FakeArchives(null);
        const inspection = await inspected(loose(["Apple Inc.", "x"], ["Apple Inc.", "x"], "a.txt", "a.txt"), archives);
        await new ExportUseCase(archives, new FakeDelivery()).run(inspection, replace, "Archive", nothing);
        expect(archives.packed?.folders).toEqual(["Apple Inc_", "Apple Inc_ 2"]);
        expect(archives.packed?.files.map((each) => each.path)).toEqual([
            "Apple Inc_/x",
            "Apple Inc_ 2/x",
            "a.txt",
            "a 2.txt",
        ]);
    });
});

describe("outcomeOf", () => {
    it("has no download where everything would be left out of it", async () => {
        const told = async (inspection: Inspection) =>
            [leaveOut, keep].map((choices) => {
                const { counts, macOnly, changesAnything } = outcomeOf(inspection, choices);
                return [counts.left, macOnly, changesAnything];
            });
        // Nothing but what only a Mac has a use for: left out there is no download, kept there is one to fix.
        const files = await inspected(handover([nfd("._가.txt"), ".DS_Store"]), new FakeArchives(null));
        expect(await told(files)).toEqual([
            [2, 2, false],
            [0, 2, true],
        ]);
        const archive = { entries: [entry("__MACOSX", true), entry(nfd("__MACOSX/._가.txt"))] };
        const zip = await inspected(handover([nfd("사진.zip")]), new FakeArchives(archive));
        expect(await told(zip)).toEqual([
            [2, 2, false],
            [0, 2, true],
        ]);
        // With one thing left there is one.
        const mixed = await inspected(handover([nfd("._가.txt"), "a.txt"]), new FakeArchives(null));
        expect(outcomeOf(mixed, leaveOut).changesAnything).toBe(true);
        // A folder that held nothing else is nothing to download either: leaving them out is no change by itself.
        // One whose own name is taken apart still has that to fix — as the empty folder it then is.
        for (const [name, hasDownload] of [["asciidir", false] as const, [nfd("맥 전용"), true] as const]) {
            const folder = await inspected(loose([name, ".DS_Store", "._b.txt"]), new FakeArchives(null));
            expect(await told(folder)).toEqual([
                [2, 2, hasDownload],
                [0, 2, hasDownload],
            ]);
        }
        const kept = { entries: [entry("a", true), entry("a/b", true), entry("a/b/.DS_Store")] };
        const zipOfFolders = await inspected(handover(["a.zip"]), new FakeArchives(kept));
        expect(outcomeOf(zipOfFolders, leaveOut).changesAnything).toBe(false);
        // The zip's own name is one more thing to fix, with a folder left in it.
        const named = await inspected(handover([nfd("사진.zip")]), new FakeArchives(kept));
        expect(outcomeOf(named, leaveOut).changesAnything).toBe(true);
        // A folder that was empty to begin with is the user's: it stays, and so there is a download.
        const empty1 = { entries: [entry("a", true), entry("a/b", true), entry("a/.DS_Store")] };
        const zipWithEmpty = await inspected(handover(["a.zip"]), new FakeArchives(empty1));
        expect(outcomeOf(zipWithEmpty, leaveOut).changesAnything).toBe(true);
        // A zip that had nothing in it still has its own name to fix.
        const empty = await inspected(handover([nfd("사진.zip")]), new FakeArchives({ entries: [] }));
        expect(outcomeOf(empty, leaveOut).changesAnything).toBe(true);
    });

    it("puts a zip's own name right only where a download is saved under the name it is given", async () => {
        const archive = { entries: [entry("a.txt")] };
        const told = async (name: string, kept: boolean, choices = keep) => {
            const inspection = await inspected(handover([name]), new FakeArchives(archive), () => kept);
            const { ownName, changesAnything } = outcomeOf(inspection, choices);
            return [ownName, changesAnything];
        };
        // Kept, the name put together is a change — and so a download, with nothing in the zip to fix.
        expect(await told(nfd("사진.zip"), true)).toEqual([true, true]);
        // Taken apart again as it is saved, it is none.
        expect(await told(nfd("사진.zip"), false)).toEqual([false, false]);
        // A character replaced in it is saved wherever.
        expect(await told("질문?.zip", false, replace)).toEqual([true, true]);
        expect(await told("질문?.zip", false)).toEqual([false, false]);
        // A name that is right has nothing put right.
        expect(await told("사진.zip", true)).toEqual([false, false]);
        // With names in it to fix there is a download either way: its own name is told only where it is kept.
        const inside = { entries: [entry(nfd("가.txt"))] };
        const both = async (kept: boolean) => {
            const inspection = await inspected(handover([nfd("사진.zip")]), new FakeArchives(inside), () => kept);
            const { ownName, changesAnything } = outcomeOf(inspection, keep);
            return [ownName, changesAnything];
        };
        expect([await both(true), await both(false)]).toEqual([
            [true, true],
            [false, true],
        ]);
    });

    it("counts the apps going into a zip made here — a browser can't tell what lets them open", async () => {
        const apps = async (given: Handover, archives = new FakeArchives(null), choices = keep) =>
            outcomeOf(await inspected(given, archives), choices).apps;
        const inApp = ["메모장.app/Contents/MacOS/메모장", "메모장.app/Contents/Info.plist"];
        // Each app once, however much is in it; one inside another is the outer one's.
        expect(await apps(handover([nfd("가.txt"), ...inApp]))).toBe(1);
        expect(await apps(handover([nfd("가.txt"), ...inApp, "도구/B.app/x", "도구/B.app/Helpers/C.app/y"]))).toBe(2);
        // No zip is made of names with nothing to fix, so there is nothing to tell.
        expect(await apps(handover(["a.txt", ...inApp]))).toBe(0);
        // What is left out isn't packed — an app's own files never are: it stays whole.
        const whole = handover([nfd("가.txt"), "메모장.app/.DS_Store"]);
        expect([await apps(whole), await apps(whole, new FakeArchives(null), leaveOut)]).toEqual([1, 1]);
        const beside = handover([nfd("가.txt"), "__MACOSX/메모장.app/._x"]);
        expect([await apps(beside), await apps(beside, new FakeArchives(null), leaveOut)]).toEqual([1, 0]);
        // A zip written again keeps what its entries had.
        const archive = { entries: inApp.map((path) => entry(path)).concat(entry(nfd("가.txt"))) };
        expect(await apps(handover(["앱.zip"]), new FakeArchives(archive))).toBe(0);
    });

    it("counts no Mac-only entry of a file handed over by itself — that one is never left out", async () => {
        const alone = await inspected(handover([".DS_Store"]), new FakeArchives(null));
        const wrapped = await inspected(handover(["._가.txt"]), new FakeArchives(null), () => false);
        expect([alone, wrapped].map((each) => outcomeOf(each, leaveOut).macOnly)).toEqual([0, 0]);
        expect(outcomeOf(alone, leaveOut).plan.macOnly).toBe(1);
    });

    it("shows a file that has a number under the name it was handed over with, and counts it as renamed", async () => {
        const given = handover([nfd("가.txt"), "나 2.txt"], [], null, { "나 2.txt": "나.txt" });
        const { plan, counts } = outcomeOf(await inspected(given, new FakeArchives(null)), keep);
        expect(plan.entries.map(({ from, to, change }) => [from, to, change])).toEqual([
            [nfd("가.txt"), "가.txt", "renamed"],
            ["나.txt", "나 2.txt", "renamed"],
        ]);
        expect([counts.renamed, counts.unchanged]).toEqual([2, 0]);
    });

    it("has nothing to fix where a number is all there would be", async () => {
        const given = handover(["나.txt", "나 2.txt"], [], null, { "나 2.txt": "나.txt" });
        const { plan, counts, changesAnything } = outcomeOf(await inspected(given, new FakeArchives(null)), keep);
        expect([plan.entries[1]?.from, counts.unchanged, changesAnything]).toEqual(["나.txt", 2, false]);
    });

    it("has the download's own name rid of what Windows doesn't allow, too — and counts a zip's own", async () => {
        const zip = await inspected(handover(["질문?.zip"]), new FakeArchives({ entries: [entry("a.txt")] }));
        const told = (inspection: Inspection) =>
            [keep, replace].map((choices) => {
                const { download, refused, changesAnything } = outcomeOf(inspection, choices);
                return [fileNameOf(download, "Archive"), refused, changesAnything];
            });
        expect(told(zip)).toEqual([
            ["질문?.zip", 1, false],
            ["질문_.zip", 1, true],
        ]);
        const folder = await inspected(handover(["질문?/a.txt"], ["질문?"], "질문?"), new FakeArchives(null));
        expect(told(folder)).toEqual([
            ["질문?.zip", 1, false],
            ["질문_.zip", 1, true],
        ]);
        const alone = await inspected(handover(["질문?.hwp"]), new FakeArchives(null), () => false);
        expect(told(alone)).toEqual([
            ["질문?.hwp.zip", 1, false],
            ["질문_.hwp.zip", 1, true],
        ]);
    });
});

describe("ExportUseCase", () => {
    it("tells the name a download is saved under, which may not be the one it is given", () => {
        const exporter = new ExportUseCase(new FakeArchives(null), new FakeDelivery());
        expect(exporter.savedAs({ kind: "named", name: "비율 16:9.zip" }, "Archive")).toBe("비율 16_9.zip");
        expect(exporter.savedAs({ kind: "archive", extension: "zip" }, "아카이브")).toBe("아카이브.zip");
    });

    it("hands one file over under its composed name, as it is", async () => {
        const given = handover([nfd("한글.hwp")]);
        const archives = new FakeArchives(null);
        const delivery = new FakeDelivery();
        const inspection = await inspected(given, archives);
        expect(await new ExportUseCase(archives, delivery).run(inspection, keep, "Archive", nothing)).toEqual(
            succeeded(undefined),
        );
        expect(delivery.delivered?.name).toBe("한글.hwp");
        expect(delivery.delivered?.content).toBe(given.files[0]?.content);
    });

    it("rewrites a zip with the planned paths, under its composed name", async () => {
        const archives = new FakeArchives({ entries: [entry(nfd("가.txt"), false, false)] });
        const delivery = new FakeDelivery();
        const inspection = await inspected(handover([nfd("사진.zip")]), archives);
        await new ExportUseCase(archives, delivery).run(inspection, keep, "Archive", nothing);
        expect(archives.rewritten).toEqual(["가.txt"]);
        expect(delivery.delivered?.name).toBe("사진.zip");
    });

    it("leaves a zip's Mac-only entries out when the user leaves them out", async () => {
        const archives = new FakeArchives({
            entries: [entry("__MACOSX", true), entry(nfd("__MACOSX/._가.txt")), entry(nfd("가.txt"))],
        });
        const inspection = await inspected(handover(["a.zip"]), archives);
        await new ExportUseCase(archives, new FakeDelivery()).run(inspection, leaveOut, "Archive", nothing);
        expect(archives.rewritten).toEqual([null, null, "가.txt"]);
        await new ExportUseCase(archives, new FakeDelivery()).run(inspection, keep, "Archive", nothing);
        expect(archives.rewritten).toEqual(["__MACOSX", "__MACOSX/._가.txt", "가.txt"]);
    });

    it("replaces what Windows doesn't allow when the user has it replaced", async () => {
        const archives = new FakeArchives({ entries: [entry("질문?.txt"), entry("a.txt")] });
        const inspection = await inspected(handover(["a.zip"]), archives);
        await new ExportUseCase(archives, new FakeDelivery()).run(inspection, replace, "Archive", nothing);
        expect(archives.rewritten).toEqual(["질문_.txt", "a.txt"]);
        await new ExportUseCase(archives, new FakeDelivery()).run(inspection, keep, "Archive", nothing);
        expect(archives.rewritten).toEqual(["질문?.txt", "a.txt"]);
    });

    it("packs several files and folders under composed paths, named with the page's word", async () => {
        const archives = new FakeArchives(null);
        const delivery = new FakeDelivery();
        const inspection = await inspected(handover([nfd("가/나.txt"), "readme.txt"], [nfd("가")]), archives);
        await new ExportUseCase(archives, delivery).run(inspection, keep, "아카이브", nothing);
        expect(archives.packed?.folders).toEqual(["가"]);
        expect(archives.packed?.files.map((each) => each.path)).toEqual(["가/나.txt", "readme.txt"]);
        expect(delivery.delivered?.name).toBe("아카이브.zip");
    });

    it("leaves a folder's .DS_Store out, but never a file handed over by itself", async () => {
        const folder = new FakeArchives(null);
        const inFolder = await inspected(handover(["사진/a.jpg", "사진/.DS_Store"], ["사진"], "사진"), folder);
        await new ExportUseCase(folder, new FakeDelivery()).run(inFolder, leaveOut, "Archive", nothing);
        expect(folder.packed?.files.map((each) => each.path)).toEqual(["사진/a.jpg"]);

        const alone = new FakeArchives(null);
        const delivery = new FakeDelivery();
        const byItself = await inspected(handover([".DS_Store"]), alone);
        await new ExportUseCase(alone, delivery).run(byItself, leaveOut, "Archive", nothing);
        expect(delivery.delivered?.name).toBe(".DS_Store");
    });
});
