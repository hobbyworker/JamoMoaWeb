import { describe, expect, it } from "vitest";
import {
    ExportUseCase,
    failed,
    InspectUseCase,
    succeeded,
    type Archive,
    type ArchiveFormat,
    type Content,
    type Delivery,
    type Handover,
    type Intake,
    type Picked,
    type ReadFailure,
    type Result,
} from "$domain";
import { ConverterModel, lookApart, type ConverterEvent } from "$presentation";

const nfd = (text: string) => text.normalize("NFD");
const content: Content = { size: 1 };
const picked: Picked[] = [{ name: "anything" }];

/** An intake that answers when the test says so. */
class HeldIntake implements Intake {
    readonly answers: ((result: Result<Handover, ReadFailure>) => void)[] = [];
    read() {
        return new Promise<Result<Handover, ReadFailure>>((resolve) => this.answers.push(resolve));
    }
}

const noArchives: ArchiveFormat = {
    extension: "zip",
    open: async () => failed("notAnArchive"),
    rewrite: async () => failed("damaged"),
    pack: async () => succeeded(content),
};

class Downloads implements Delivery {
    readonly names: string[] = [];
    deliver(_content: Content, name: string) {
        this.names.push(name);
    }
    /** As a browser does. */
    savedAs(name: string) {
        return name.replaceAll(/[:?]/g, "_");
    }
}

function model(
    intake: Intake,
    archives: ArchiveFormat = noArchives,
    delivery: Delivery = new Downloads(),
    downloadsKeepNames = true,
    colonsAsSlashes = false,
) {
    return new ConverterModel(
        new InspectUseCase(intake, archives, (name) => downloadsKeepNames && !name.startsWith(".")),
        new ExportUseCase(archives, delivery),
        downloadsKeepNames,
        colonsAsSlashes,
    );
}

const files = (...paths: string[]): Handover => ({
    files: paths.map((path) => ({ path, content })),
    folders: [],
    folder: null,
    numbered: new Map(),
});

describe("ConverterModel", () => {
    it("reads, then shows each name — what changes first", async () => {
        const intake = new HeldIntake();
        const converter = model(intake);
        const phases: string[] = [];
        converter.subscribe((view) => phases.push(view.phase));
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("한글.txt"), "readme.txt")));
        await handing;
        expect(phases).toEqual(["empty", "reading", "ready"]);
        const view = converter.view;
        expect(view.rows.map((row) => [row.looksLike, row.to, row.change])).toEqual([
            ["ㅎㅏㄴㄱㅡㄹ.txt", "한글.txt", "renamed"],
            ["readme.txt", "readme.txt", "unchanged"],
        ]);
        expect([view.renamed, view.unchanged, view.canSave, view.oneFile]).toEqual([1, 1, true, false]);
        expect(converter.downloadNameOf(view, "아카이브")).toBe("아카이브.zip");
    });

    it("says why one file comes back in a zip", async () => {
        const intake = new HeldIntake();
        const downloads = new Downloads();
        const converter = model(intake, noArchives, downloads, false);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("한글.txt"))));
        await handing;
        expect([
            converter.view.wrapped,
            converter.view.oneFile,
            converter.view.sendAsIs,
            converter.view.download,
        ]).toEqual([true, true, true, { kind: "named", name: "한글.txt.zip" }]);
        await converter.save("Archive");
        expect(downloads.names).toEqual(["한글.txt.zip"]);
    });

    it("doesn't ask for a zip to be sent as it is where only the one file's name needed it", async () => {
        const intake = new HeldIntake();
        const converter = model(intake);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd(".설정"))));
        await handing;
        const { wrapped, oneFile, sendAsIs, download } = converter.view;
        expect([wrapped, oneFile, sendAsIs, download]).toEqual([
            true,
            true,
            false,
            { kind: "named", name: ".설정.zip" },
        ]);
    });

    it("has nothing to save when no name changes", async () => {
        const intake = new HeldIntake();
        const converter = model(intake);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files("readme.txt")));
        await handing;
        expect([converter.view.canSave, converter.view.oneFile]).toEqual([false, true]);
        expect(converter.view.rows.map((row) => [row.to, row.change])).toEqual([["readme.txt", "unchanged"]]);
    });

    it("takes nothing new in while it reads or saves", async () => {
        const intake = new HeldIntake();
        let pack: (result: Result<Content, ReadFailure>) => void = () => {};
        const archives: ArchiveFormat = {
            ...noArchives,
            pack: () => new Promise((resolve) => (pack = resolve)),
        };
        const converter = model(intake, archives);
        const handing = converter.hand(picked);
        expect(converter.view.busy).toBe(true);
        await converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("먼저.txt"), "b.txt")));
        await handing;
        expect([intake.answers.length, converter.view.busy]).toEqual([1, false]);

        const saving = converter.save("Archive");
        expect(converter.view.busy).toBe(true);
        await converter.hand(picked);
        converter.leaveOutMacOnly(false);
        pack(succeeded(content));
        await saving;
        expect([intake.answers.length, converter.view.busy, converter.view.leaveOutMacOnly]).toEqual([1, false, true]);
        expect(converter.view.rows[0]?.to).toBe("먼저.txt");
    });

    it("shows a name kept inside an app as it still looks, though the folder above it changes", async () => {
        const intake = new HeldIntake();
        const converter = model(intake);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("한/메모장.app/글.txt"), "b.txt")));
        await handing;
        expect(converter.view.rows[0]).toMatchObject({
            to: "한/메모장.app/ㄱㅡㄹ.txt",
            change: "renamed",
            keptInApp: true,
        });
        expect(converter.view.inApp).toBe(1);
        // The app goes into a zip made here, which can't keep what lets it open.
        expect(converter.view.apps).toBe(1);
    });

    it("shows why it couldn't go on", async () => {
        const intake = new HeldIntake();
        const converter = model(intake);
        const handing = converter.hand(picked);
        intake.answers[0]?.(failed("unreadable"));
        await handing;
        expect([converter.view.phase, converter.view.problem]).toEqual(["empty", "unreadable"]);
    });

    it("saves under the page's word for an archive, and says it was handed over", async () => {
        const intake = new HeldIntake();
        const downloads = new Downloads();
        const converter = model(intake, noArchives, downloads);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("가.txt"), "b.txt")));
        await handing;
        await converter.save("아카이브");
        expect(downloads.names).toEqual(["아카이브.zip"]);
        expect([converter.view.phase, converter.view.delivered]).toEqual(["ready", true]);
    });

    it("shows a save that failed", async () => {
        const archive: Archive = {
            entries: [
                { path: nfd("가.txt"), isFolder: false, readable: true, portable: false, backslashSplits: false },
            ],
        };
        const archives: ArchiveFormat = { ...noArchives, open: async () => succeeded(archive) };
        const intake = new HeldIntake();
        const converter = model(intake, archives);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files("사진.zip")));
        await handing;
        await converter.save("Archive");
        expect([converter.view.phase, converter.view.problem, converter.view.delivered]).toEqual([
            "ready",
            "damaged",
            false,
        ]);
    });

    it("leaves out what only a Mac has a use for, unless the user keeps it — and the choice stays", async () => {
        const archive: Archive = {
            entries: [
                { path: "__MACOSX", isFolder: true, readable: true, portable: true, backslashSplits: false },
                {
                    path: nfd("__MACOSX/._가.txt"),
                    isFolder: false,
                    readable: true,
                    portable: false,
                    backslashSplits: false,
                },
                { path: "가.txt", isFolder: false, readable: true, portable: true, backslashSplits: false },
            ],
        };
        const intake = new HeldIntake();
        const converter = model(intake, { ...noArchives, open: async () => succeeded(archive) });
        const shown = () => {
            const view = converter.view;
            return [view.macOnly, view.leaveOutMacOnly, view.rows.length, view.renamed, view.canSave];
        };
        let handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files("사진.zip")));
        await handing;
        // Nothing else to fix, but leaving them out is a change.
        expect(shown()).toEqual([2, true, 1, 0, true]);
        converter.leaveOutMacOnly(false);
        expect(shown()).toEqual([2, false, 3, 1, true]);
        expect(converter.view.rows[0]?.to).toBe("__MACOSX/._가.txt");
        handing = converter.hand(picked);
        intake.answers[1]?.(succeeded(files("사진.zip")));
        await handing;
        expect(converter.view.leaveOutMacOnly).toBe(false);
    });

    it("has no download while everything handed over is left out, and tells a page the count it shows", async () => {
        const intake = new HeldIntake();
        const downloads = new Downloads();
        const converter = model(intake, noArchives, downloads);
        const events: ConverterEvent[] = [];
        converter.onEvent((event) => events.push(event));
        const shown = () => {
            const view = converter.view;
            return [view.macOnly, view.rows.length, view.renamed, view.canSave];
        };
        let handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("._가.txt"), ".DS_Store")));
        await handing;
        expect(shown()).toEqual([2, 0, 0, false]);
        await converter.save("Archive");
        expect(downloads.names).toEqual([]);
        converter.leaveOutMacOnly(false);
        expect(shown()).toEqual([2, 2, 1, true]);
        // One of them alone is the file the user picked: no choice is offered, and none is counted.
        handing = converter.hand(picked);
        intake.answers[1]?.(succeeded(files(".DS_Store")));
        await handing;
        expect(converter.view.macOnly).toBe(0);
        expect(events.map((event) => (event.action === "inspect" ? event.macOnly : null))).toEqual([2, 0]);
    });

    it("replaces what Windows doesn't allow, unless the user keeps it — and the choice stays", async () => {
        const intake = new HeldIntake();
        const downloads = new Downloads();
        const converter = model(intake, noArchives, downloads);
        const shown = () => {
            const view = converter.view;
            return [view.refused, view.replaceRefused, view.rows[0]?.to, view.renamed, view.canSave];
        };
        let handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files("질문?.txt")));
        await handing;
        expect(shown()).toEqual([1, true, "질문_.txt", 1, true]);
        await converter.save("Archive");
        expect(downloads.names).toEqual(["질문_.txt"]);
        converter.replaceRefused(false);
        expect(shown()).toEqual([1, false, "질문?.txt", 0, false]);
        handing = converter.hand(picked);
        intake.answers[1]?.(succeeded(files("질문?.txt", "b.txt")));
        await handing;
        expect(shown()).toEqual([1, false, "질문?.txt", 0, false]);
        converter.leaveOutMacOnly(false);
        expect([converter.view.replaceRefused, converter.view.leaveOutMacOnly]).toEqual([false, false]);
    });

    it("says when a zip's own name is the thing put right, where a download keeps it", async () => {
        const archive: Archive = {
            entries: [{ path: "a.txt", isFolder: false, readable: true, portable: true, backslashSplits: false }],
        };
        const shown = async (namesKept: boolean) => {
            const intake = new HeldIntake();
            const archives = { ...noArchives, open: async () => succeeded(archive) };
            const converter = model(intake, archives, new Downloads(), namesKept);
            const handing = converter.hand(picked);
            intake.answers[0]?.(succeeded(files(nfd("사진.zip"))));
            await handing;
            const view = converter.view;
            return [view.ownName, view.unchanged, view.canSave];
        };
        expect([await shown(true), await shown(false)]).toEqual([
            [true, 1, true],
            [false, 1, false],
        ]);
    });

    it("has names drawn as Finder shows them on a Mac — what is packed and downloaded keeps the colon", async () => {
        for (const onAMac of [true, false]) {
            const intake = new HeldIntake();
            const downloads = new Downloads();
            const packed: string[][] = [];
            const packing: ArchiveFormat = {
                ...noArchives,
                pack: async (packedFiles) => {
                    packed.push(packedFiles.map((file) => file.path));
                    return succeeded(content);
                },
            };
            const converter = model(intake, packing, downloads, false, onAMac);
            converter.replaceRefused(false);
            const handing = converter.hand(picked);
            intake.answers[0]?.(succeeded(files(nfd("비율 16:9.txt"))));
            await handing;
            expect(converter.view.colonsAsSlashes).toBe(onAMac);
            expect(converter.view.rows.map((row) => row.to)).toEqual(["비율 16:9.txt"]);
            await converter.save("Archive");
            expect(packed).toEqual([["비율 16:9.txt"]]);
            expect(downloads.names).toEqual(["비율 16:9.txt.zip"]);
        }
    });

    it("tells the name the download is saved under, and changes no other name for it", async () => {
        const intake = new HeldIntake();
        const downloads = new Downloads();
        const packed: string[][] = [];
        const archives: ArchiveFormat = {
            ...noArchives,
            pack: async (given) => {
                packed.push(given.map((file) => file.path));
                return succeeded(content);
            },
        };
        const converter = model(intake, archives, downloads, false, true);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("비율 16:9?.txt"))));
        await handing;
        const told = () => converter.downloadNameOf(converter.view, "Archive");
        expect([told(), converter.view.rows[0]?.to]).toEqual(["비율 16_9_.txt.zip", "비율 16_9_.txt"]);
        converter.replaceRefused(false);
        expect([told(), converter.view.rows[0]?.to]).toEqual(["비율 16_9_.txt.zip", "비율 16:9?.txt"]);
        await converter.save("Archive");
        expect(packed).toEqual([["비율 16:9?.txt"]]);
        expect(downloads.names).toEqual(["비율 16:9?.txt.zip"]);
    });

    it("has no name to tell with nothing read", () => {
        const converter = model(new HeldIntake());
        expect(converter.downloadNameOf(converter.view, "Archive")).toBeNull();
    });

    it("asks for a zip to be sent as it is where unzipping takes names apart, and only there", async () => {
        const archive: Archive = {
            entries: [
                { path: nfd("가.txt"), isFolder: false, readable: true, portable: false, backslashSplits: false },
            ],
        };
        const sendAsIs = async (namesKept: boolean, handover: Handover) => {
            const intake = new HeldIntake();
            const converter = model(
                intake,
                { ...noArchives, open: async () => succeeded(archive) },
                new Downloads(),
                namesKept,
            );
            const handing = converter.hand(picked);
            intake.answers[0]?.(succeeded(handover));
            await handing;
            return converter.view.sendAsIs;
        };
        expect(await sendAsIs(false, files("사진.zip"))).toBe(true);
        expect(await sendAsIs(false, files(nfd("가.txt"), "b.txt"))).toBe(true);
        expect(await sendAsIs(true, files("사진.zip"))).toBe(false);
        expect(await sendAsIs(true, files(nfd("가.txt")))).toBe(false);
    });

    it("puts what changes first, then what stays and why — each kind in the order it came", async () => {
        const entry = (path: string, portable = true, readable = true) => ({
            path,
            isFolder: false,
            readable,
            portable,
            backslashSplits: false,
        });
        const archive: Archive = {
            entries: [
                entry("a.txt"),
                entry(nfd("나.txt"), false),
                entry("다.txt", false),
                entry(nfd("라.txt"), false),
                entry("라.txt"),
                entry("\uFFFD\uFFFD.txt", false, false),
                entry(nfd("마.txt"), false),
            ],
        };
        const intake = new HeldIntake();
        const converter = model(intake, { ...noArchives, open: async () => succeeded(archive) });
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files("x.zip")));
        await handing;
        expect(converter.view.oneFile).toBe(false);
        expect(converter.view.rows.map((row) => [row.to, row.change])).toEqual([
            ["나.txt", "renamed"],
            ["마.txt", "renamed"],
            ["다.txt", "marked"],
            ["ㄹㅏ.txt", "collision"],
            ["\uFFFD\uFFFD.txt", "unreadable"],
            ["a.txt", "unchanged"],
            ["라.txt", "unchanged"],
        ]);
    });

    it("tells a page what happened — kinds and numbers, never a name", async () => {
        const intake = new HeldIntake();
        const converter = model(intake);
        const events: ConverterEvent[] = [];
        const stop = converter.onEvent((event) => events.push(event));
        let handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("가.txt"), "b.txt")));
        await handing;
        await converter.save("Archive");
        handing = converter.hand(picked);
        intake.answers[1]?.(succeeded(files()));
        await handing;
        stop();
        handing = converter.hand(picked);
        intake.answers[2]?.(failed("unreadable"));
        await handing;
        expect(events).toEqual([
            { action: "inspect", source: "files", renamed: 1, marked: 0, collisions: 0, unreadable: 0, macOnly: 0 },
            { action: "download", source: "files", wrapped: false, leftOut: 0 },
            { action: "problem", problem: "empty" },
        ]);
    });

    it("tells how many files it has found while reading, a step at a time", async () => {
        const intake: Intake = {
            read: async (_picked, progress) => {
                for (let found = 1; found <= 60; found += 1) progress(found, null);
                return succeeded(files(nfd("가.txt")));
            },
        };
        const converter = model(intake);
        const told: number[] = [];
        converter.subscribe((view) => {
            if (view.progress?.kind === "files") told.push(view.progress.count);
        });
        await converter.hand(picked);
        expect(told).toEqual([25, 50]);
        expect(converter.view.progress).toBeNull();
    });

    it("tells how much of the download it has made, each share once", async () => {
        const intake = new HeldIntake();
        const packing: ArchiveFormat = {
            ...noArchives,
            pack: async (_files, _folders, progress) => {
                for (const done of [0, 10, 10, 55, 100]) progress(done, 100);
                return succeeded(content);
            },
        };
        const converter = model(intake, packing);
        const handing = converter.hand(picked);
        intake.answers[0]?.(succeeded(files(nfd("가.txt"), "b.txt")));
        await handing;
        const told: number[] = [];
        converter.subscribe((view) => {
            if (view.progress?.kind === "bytes") told.push(view.progress.share);
        });
        await converter.save("Archive");
        expect(told).toEqual([0, 0.1, 0.55, 1]);
        expect(converter.view.progress).toBeNull();
    });
});

describe("lookApart", () => {
    it("shows decomposed Hangul as separate letters and kana marks beside their kana", () => {
        expect(lookApart(nfd("한글 문서"))).toBe("ㅎㅏㄴㄱㅡㄹ ㅁㅜㄴㅅㅓ");
        expect(lookApart(nfd("ぱが"))).toBe("は゜か゛");
    });

    it("leaves composed text and other scripts as they are", () => {
        expect(lookApart("한글")).toBe("한글");
        expect(lookApart(nfd("ế"))).toBe(nfd("ế"));
    });
});
