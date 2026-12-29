import { describe, expect, it } from "vitest";
import { planNames, tally, type Entry, type Plan } from "$domain";

const nfd = (text: string) => text.normalize("NFD");
const file = (path: string, portable = true): Entry => ({
    path,
    isFolder: false,
    readable: true,
    portable,
    backslashSplits: false,
});
const folder = (path: string): Entry => ({ ...file(path), isFolder: true });
const changes = (plan: Plan) => plan.entries.map((entry) => [entry.to, entry.change]);

describe("planNames", () => {
    it("composes what is decomposed and leaves the rest", () => {
        const plan = planNames([file(nfd("한글.txt")), file("readme.txt"), file("한.txt")], false);
        expect(plan.entries.map((entry) => [entry.to, entry.change])).toEqual([
            ["한글.txt", "renamed"],
            ["readme.txt", "unchanged"],
            ["한.txt", "unchanged"],
        ]);
        expect([plan.renamed, plan.unchanged, plan.collisions, plan.unreadable]).toEqual([1, 2, 0, 0]);
    });

    it("composes every folder in a path", () => {
        const plan = planNames([folder(nfd("사진")), file(nfd("사진/가족.jpg"))], false);
        expect(plan.entries.map((entry) => entry.to)).toEqual(["사진", "사진/가족.jpg"]);
    });

    it("leaves a file that would take an already composed file's path — whichever comes first", () => {
        const plan = planNames([file(nfd("한글.txt")), file("한글.txt")], false);
        expect(plan.entries.map((entry) => [entry.to, entry.change])).toEqual([
            [nfd("한글.txt"), "collision"],
            ["한글.txt", "unchanged"],
        ]);
        expect(plan.collisions).toBe(1);
    });

    it("lets the first of two decomposed files take the path they both compose to", () => {
        // ᄀ + ᅡ + ᆨ and 가 + ᆨ — two decomposed spellings of 각.
        const fully = "각.txt";
        const partly = "각.txt";
        const plan = planNames([file(fully), file(partly)], false);
        expect(plan.entries.map((entry) => [entry.to, entry.change])).toEqual([
            ["각.txt", "renamed"],
            [partly, "collision"],
        ]);
    });

    it("lets folders meet — what they hold comes together", () => {
        const plan = planNames(
            [folder(nfd("사진")), folder("사진"), file(nfd("사진/a.jpg")), file("사진/b.jpg")],
            false,
        );
        expect(plan.entries.map((entry) => entry.change)).toEqual(["renamed", "unchanged", "renamed", "unchanged"]);
    });

    it("leaves a file that would take a folder's path — named in the list, or only by what is in it", () => {
        const listed = planNames([file(nfd("사진")), folder("사진")], false);
        expect(listed.entries.map((entry) => [entry.to, entry.change])).toEqual([
            [nfd("사진"), "collision"],
            ["사진", "unchanged"],
        ]);
        const implied = planNames([file(nfd("사진")), file("사진/a.jpg")], false);
        expect(implied.entries.map((entry) => entry.change)).toEqual(["collision", "unchanged"]);
        const decomposed = planNames([file(nfd("사진/가.jpg")), file(nfd("사진"))], false);
        expect(decomposed.entries.map((entry) => entry.change)).toEqual(["renamed", "collision"]);
    });

    it("leaves a folder that would take a file's path, with everything in it", () => {
        const plan = planNames(
            [folder(nfd("사진")), file(nfd("사진/가.jpg")), file("사진"), file(nfd("나.txt"))],
            false,
        );
        expect(plan.entries.map((entry) => [entry.to, entry.change])).toEqual([
            [nfd("사진"), "collision"],
            [nfd("사진/가.jpg"), "collision"],
            ["사진", "unchanged"],
            ["나.txt", "renamed"],
        ]);
    });

    it("keeps the names inside an app — and says so — while the app's own is composed", () => {
        const app = "메모장.app";
        const inside = nfd("Contents/도움말.txt");
        const plan = planNames(
            [
                folder(nfd(app)),
                file(`${nfd(app)}/${inside}`),
                file(`${app}/${inside}`, false),
                file(`${app}/Contents/Info.plist`),
            ],
            false,
        );
        expect(plan.entries.map((entry) => [entry.to, entry.change])).toEqual([
            [app, "renamed"],
            [`${nfd(app)}/${inside}`, "collision"],
            [`${app}/${inside}`, "inApp"],
            [`${app}/Contents/Info.plist`, "unchanged"],
        ]);
        expect([plan.inApp, tally(plan, false).inApp]).toEqual([1, 1]);
    });

    it("says a name inside an app is kept when a folder above the app is composed, too", () => {
        const plan = planNames(
            [file(nfd("모음/도구.app/글.txt")), file(nfd("모음/도구.app/") + "plain.txt"), file(nfd("모음/밖.txt"))],
            false,
        );
        expect(plan.entries.map((entry) => [entry.to, entry.change, entry.keptInApp])).toEqual([
            [`모음/도구.app/${nfd("글.txt")}`, "renamed", true],
            ["모음/도구.app/plain.txt", "renamed", false],
            ["모음/밖.txt", "renamed", false],
        ]);
        expect([plan.renamed, plan.inApp, tally(plan, false).inApp]).toEqual([3, 1, 1]);
    });

    it("keeps a name it couldn't read", () => {
        const plan = planNames([{ ...file("", false), readable: false }], false);
        expect(plan.entries[0]?.change).toBe("unreadable");
        expect([plan.unreadable, plan.marked]).toEqual([1, 0]);
    });

    it("marks a composed name that other systems wouldn't read as it is — and counts it apart from the right ones", () => {
        const plan = planNames([file("한글.txt", false), file(nfd("가.txt"), false), file("readme.txt")], false);
        expect(plan.entries.map((entry) => entry.change)).toEqual(["marked", "renamed", "unchanged"]);
        expect([plan.marked, plan.renamed, plan.unchanged]).toEqual([1, 1, 1]);
    });

    it("counts what only a Mac has a use for, and leaves it out of the tally when the user leaves it out", () => {
        const plan = planNames(
            [folder("__MACOSX"), file(nfd("__MACOSX/._가.txt")), file(nfd("가.txt")), file("사진/.DS_Store")],
            false,
        );
        expect(plan.entries.map((entry) => entry.macOnly)).toEqual([true, true, false, true]);
        expect(plan.macOnly).toBe(3);
        const none = { marked: 0, collisions: 0, inApp: 0, unreadable: 0, refused: 0 };
        expect(tally(plan, false)).toEqual({ ...none, renamed: 2, unchanged: 2, left: 0 });
        expect(tally(plan, true)).toEqual({ ...none, renamed: 1, unchanged: 0, left: 3 });
    });

    it("replaces what Windows doesn't allow only when the user has it replaced — and counts those names either way", () => {
        const entries = [file(nfd("계약서 최종?.docx")), file("a|b.txt"), file("한.txt")];
        expect(changes(planNames(entries, true))).toEqual([
            ["계약서 최종_.docx", "renamed"],
            ["a_b.txt", "renamed"],
            ["한.txt", "unchanged"],
        ]);
        expect(changes(planNames(entries, false))).toEqual([
            ["계약서 최종?.docx", "renamed"],
            ["a|b.txt", "unchanged"],
            ["한.txt", "unchanged"],
        ]);
        expect([true, false].map((on) => tally(planNames(entries, on), false).refused)).toEqual([2, 2]);
    });

    it("counts a folder's name once however much is in it, however it is written — and none that is left out", () => {
        const plan = planNames(
            [
                folder(nfd("질문?")),
                file(nfd("질문?/가.txt")),
                file("질문?/b*.txt"),
                file("__MACOSX/질문?/._b*.txt"),
                file("도구.app/a?.txt"),
            ],
            true,
        );
        expect([tally(plan, true).refused, tally(plan, false).refused]).toEqual([2, 4]);
        expect(plan.entries.map((entry) => entry.to)).toEqual([
            "질문_",
            "질문_/가.txt",
            "질문_/b_.txt",
            "__MACOSX/질문_/._b_.txt",
            "도구.app/a?.txt",
        ]);
    });

    it("numbers a file whose replaced name is taken — whichever comes first", () => {
        const plan = planNames([file("a?.txt"), file("a*.txt"), file("a_.txt"), file("b?"), file(nfd("b_"))], true);
        expect(changes(plan)).toEqual([
            ["a_ 2.txt", "renamed"],
            ["a_ 3.txt", "renamed"],
            ["a_.txt", "unchanged"],
            ["b_ 2", "renamed"],
            ["b_", "unchanged"],
        ]);
        // One that only composes to the path comes before one that has something replaced.
        expect(changes(planNames([file("가?.txt"), file(nfd("가_.txt"))], true))).toEqual([
            ["가_ 2.txt", "renamed"],
            ["가_.txt", "renamed"],
        ]);
    });

    it("numbers a folder whose replaced name is taken, with what is in it — two folders stay two", () => {
        const beside = planNames(
            [folder("a?"), file("a?/x.txt"), file(nfd("a*/가?/나.txt")), folder("a_"), file("a_/x.txt")],
            true,
        );
        expect(changes(beside)).toEqual([
            ["a_ 2", "renamed"],
            ["a_ 2/x.txt", "renamed"],
            ["a_ 3/가_/나.txt", "renamed"],
            ["a_", "unchanged"],
            ["a_/x.txt", "unchanged"],
        ]);
        expect(changes(planNames([folder("a?"), file("a?/x.txt"), file("a_")], true))).toEqual([
            ["a_ 2", "renamed"],
            ["a_ 2/x.txt", "renamed"],
            ["a_", "unchanged"],
        ]);
        // One folder in two spellings is still one.
        expect(
            changes(planNames([folder(nfd("가?")), file(nfd("가?/a.txt")), folder("가?"), file("가?/b.txt")], true)),
        ).toEqual([
            ["가_", "renamed"],
            ["가_/a.txt", "renamed"],
            ["가_", "renamed"],
            ["가_/b.txt", "renamed"],
        ]);
    });

    it("gives a folder its replaced name before a file beside it, in whatever order they come", () => {
        const told = (entries: Entry[]) =>
            Object.fromEntries(planNames(entries, true).entries.map((entry) => [entry.from, entry.to]));
        const either = { "a?": "a_ 2", "a*/x.txt": "a_/x.txt" };
        // A folder a zip only names by what is in it, and one it lists.
        expect(told([file("a?"), file("a*/x.txt")])).toEqual(either);
        expect(told([file("a*/x.txt"), file("a?")])).toEqual(either);
        expect(told([file("a?"), folder("a*"), file("a*/x.txt")])).toEqual({ ...either, "a*": "a_" });
        expect(told([file("d/a?"), file("d/a*/b*/x.txt"), file("d/a*/b?")])).toEqual({
            "d/a?": "d/a_ 2",
            "d/a*/b*/x.txt": "d/a_/b_/x.txt",
            "d/a*/b?": "d/a_/b_ 2",
        });
    });

    it("replaces a name handed over twice as it came, and numbers it with the others that had to change", () => {
        const twin = (path: string, handedAs: string, isFolder = false): Entry => ({
            ...file(path),
            isFolder,
            handedAs,
        });
        const told = (entries: Entry[], replace: boolean) =>
            planNames(entries, replace).entries.map((entry) => [entry.from, entry.to]);
        // Two folders "Apple Inc." from here and there: the second has a number until its name is replaced.
        const folders = [
            folder("Apple Inc."),
            twin("Apple Inc. 2", "Apple Inc.", true),
            file("Apple Inc./a.txt"),
            twin("Apple Inc. 2/a?.txt", "Apple Inc./a?.txt"),
        ];
        expect(told(folders, true)).toEqual([
            ["Apple Inc.", "Apple Inc_"],
            ["Apple Inc.", "Apple Inc_ 2"],
            ["Apple Inc./a.txt", "Apple Inc_/a.txt"],
            ["Apple Inc./a?.txt", "Apple Inc_ 2/a_.txt"],
        ]);
        expect(told(folders, false)).toEqual([
            ["Apple Inc.", "Apple Inc."],
            ["Apple Inc.", "Apple Inc. 2"],
            ["Apple Inc./a.txt", "Apple Inc./a.txt"],
            ["Apple Inc./a?.txt", "Apple Inc. 2/a?.txt"],
        ]);
        // Each of the two is a name Windows doesn't allow, and so is the file in the second.
        expect([true, false].map((on) => tally(planNames(folders, on), false).refused)).toEqual([3, 3]);

        const files = [file("a?.txt"), twin("a? 2.txt", "a?.txt"), file("a_.txt")];
        expect(told(files, true).map(([, to]) => to)).toEqual(["a_ 2.txt", "a_ 3.txt", "a_.txt"]);
        const devices = [file("aux"), twin("aux 3", "aux"), file("aux 2")];
        expect(told(devices, true).map(([, to]) => to)).toEqual(["aux_", "aux_ 2", "aux 2"]);
        // A name Windows allows keeps the number it was handed over with.
        const allowed = [file("a.txt"), twin("a 2.txt", "a.txt"), file("b?.txt")];
        expect(told(allowed, true)).toEqual([
            ["a.txt", "a.txt"],
            ["a.txt", "a 2.txt"],
            ["b?.txt", "b_.txt"],
        ]);
    });

    it("keeps a slash or a dot a zip's paths start with", () => {
        const plan = planNames([file("/a?/b?.txt"), file("/a_/c.txt"), file("./a?.txt"), folder("/")], true);
        expect(changes(plan)).toEqual([
            ["/a_ 2/b_.txt", "renamed"],
            ["/a_/c.txt", "unchanged"],
            ["./a_.txt", "renamed"],
            ["/", "unchanged"],
        ]);
    });

    it("goes by Windows, where two names that differ only in case are one, for what it replaces", () => {
        const plan = planNames([file("Memo?.txt"), file("memo_.txt"), file("Box?/a.txt"), file("box_/a.txt")], true);
        expect(changes(plan)).toEqual([
            ["Memo_ 2.txt", "renamed"],
            ["memo_.txt", "unchanged"],
            ["Box_ 2/a.txt", "renamed"],
            ["box_/a.txt", "unchanged"],
        ]);
    });

    it("puts an underscore after a name Windows keeps for a device, a folder's too", () => {
        const plan = planNames([file("aux/con.txt"), file("aux_/con.txt"), file("도구.app/con.txt")], true);
        expect(changes(plan)).toEqual([
            ["aux_ 2/con_.txt", "renamed"],
            ["aux_/con_.txt", "renamed"],
            ["도구.app/con.txt", "unchanged"],
        ]);
        expect(tally(plan, false).refused).toBe(3);
    });
});
