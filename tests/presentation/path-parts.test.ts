import { describe, expect, it } from "vitest";
import { pathParts } from "$presentation";

const plain = (text: string) => ({ text, oneName: false });
const oneName = (text: string) => ({ text, oneName: true });

describe("pathParts", () => {
    it("sets a name with a slash of its own apart from the slashes between folders", () => {
        expect(pathParts("압축할 것/비율 16:9.txt", true)).toEqual([plain("압축할 것/"), oneName("비율 16/9.txt")]);
        expect(pathParts("영상 16:9/원본/a.mov", true)).toEqual([oneName("영상 16/9"), plain("/원본/a.mov")]);
        expect(pathParts("4:3/16:9/1:1:1", true)).toEqual([
            oneName("4/3"),
            plain("/"),
            oneName("16/9"),
            plain("/"),
            oneName("1/1/1"),
        ]);
        expect(pathParts("16:9.txt", true)).toEqual([oneName("16/9.txt")]);
    });

    it("leaves a path without such a name in one piece", () => {
        for (const path of ["프로젝트/디자인/최종본", "a.txt", "프로젝트/", ""]) {
            expect(pathParts(path, true)).toEqual([plain(path)]);
        }
    });

    it("leaves a colon as it is where the system shows one", () => {
        expect(pathParts("압축할 것/비율 16:9.txt", false)).toEqual([plain("압축할 것/비율 16:9.txt")]);
    });

    it("changes nothing but the colons", () => {
        const path = "폴더/비율 16:9.txt".normalize("NFD");
        const drawn = pathParts(path, true).map((part) => part.text);
        expect(drawn.join("")).toBe(path.replace(":", "/"));
    });
});
