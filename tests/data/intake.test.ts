import { describe, expect, it } from "vitest";
import { BrowserIntake } from "$data";
import type { Picked } from "$domain";

const nfd = (text: string) => text.normalize("NFD");

const fileEntry = (fullPath: string) => ({
    isFile: true,
    isDirectory: false,
    name: fullPath.slice(fullPath.lastIndexOf("/") + 1),
    fullPath,
    file: (resolve: (file: File) => void) => resolve(new File(["x"], "x")),
});

const folderEntry = (fullPath: string, children: readonly object[]) => ({
    isFile: false,
    isDirectory: true,
    name: fullPath.slice(fullPath.lastIndexOf("/") + 1),
    fullPath,
    createReader: () => {
        const batches = [children, []];
        return { readEntries: (resolve: (batch: readonly object[]) => void) => resolve(batches.shift() ?? []) };
    },
});

const picked = (path: string) => {
    const file = new File(["x"], path.slice(path.lastIndexOf("/") + 1));
    if (path.includes("/")) Object.defineProperty(file, "webkitRelativePath", { value: path });
    return file;
};

async function read(...items: readonly object[]) {
    const result = await new BrowserIntake().read(items as readonly Picked[], () => {});
    if (!result.ok) throw new Error("unread");
    const { files, folders, folder, numbered } = result.value;
    return { files: files.map((file) => file.path), folders, folder, numbered: Object.fromEntries(numbered) };
}

describe("BrowserIntake", () => {
    it("walks a dropped folder to its last file, and names what holds everything", async () => {
        const inner = folderEntry("/사진/가족", [fileEntry("/사진/가족/a.jpg")]);
        expect(await read(folderEntry("/사진", [inner, fileEntry("/사진/b.jpg")]))).toEqual({
            files: ["사진/가족/a.jpg", "사진/b.jpg"],
            folders: ["사진", "사진/가족"],
            folder: "사진",
            numbered: {},
        });
    });

    it("numbers nothing in a picked folder, whatever else is handed over with it", async () => {
        expect(
            await read(picked("사진/a.jpg"), fileEntry("/a.jpg"), picked("사진/b.jpg"), fileEntry("/a.jpg")),
        ).toEqual({
            files: ["사진/a.jpg", "a.jpg", "사진/b.jpg", "a 2.jpg"],
            folders: ["사진"],
            folder: null,
            numbered: { "a 2.jpg": "a.jpg" },
        });
    });

    it("keeps the files of one picked folder together", async () => {
        expect(await read(picked("사진/a.jpg"), picked("사진/b.jpg"), picked("사진/안/a.jpg"))).toEqual({
            files: ["사진/a.jpg", "사진/b.jpg", "사진/안/a.jpg"],
            folders: ["사진", "사진/안"],
            folder: "사진",
            numbered: {},
        });
    });

    it("numbers what comes from two folders under one name, so that neither covers the other", async () => {
        const files = await read(fileEntry("/a.txt"), fileEntry("/a.txt"), fileEntry("/A.txt"), fileEntry("/.env"));
        expect(files.files).toEqual(["a.txt", "a 2.txt", "A 3.txt", ".env"]);
        expect(files.numbered).toEqual({ "a 2.txt": "a.txt", "A 3.txt": "A.txt" });
        expect((await read(picked("가.txt"), picked(nfd("가.txt")))).files).toEqual(["가.txt", nfd("가 2.txt")]);
        // A name that is nobody else's keeps it, wherever it comes: the number goes past it.
        const past = await read(fileEntry("/a.txt"), fileEntry("/a.txt"), fileEntry("/a 2.txt"));
        expect([past.files, past.numbered]).toEqual([["a.txt", "a 3.txt", "a 2.txt"], { "a 3.txt": "a.txt" }]);
        expect(
            await read(folderEntry("/v1.0", [fileEntry("/v1.0/a")]), folderEntry("/v1.0", [fileEntry("/v1.0/a")])),
        ).toEqual({
            files: ["v1.0/a", "v1.0 2/a"],
            folders: ["v1.0", "v1.0 2"],
            folder: null,
            numbered: { "v1.0 2": "v1.0", "v1.0 2/a": "v1.0/a" },
        });
    });
});
