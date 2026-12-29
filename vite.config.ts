import { fileURLToPath } from "node:url";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
    plugins: [svelte()],
    // Not Vite's usual 5173, which other projects' development servers on the same computer often hold.
    server: { port: 5190, strictPort: true },
    preview: { port: 5192, strictPort: true },
    resolve: {
        alias: {
            $domain: at("./src/domain/index.ts"),
            $data: at("./src/data/index.ts"),
            $presentation: at("./src/presentation/index.ts"),
            $ui: at("./src/ui/index.ts"),
        },
    },
    build: {
        // One module that defines <jamomoa-converter>, its styles inside — a page loads it and places the element.
        lib: { entry: at("./src/app/main.ts"), formats: ["es"], fileName: () => "jamomoa.js" },
        target: "es2022",
        cssCodeSplit: false,
        // Each language's words are a chunk beside the module, loaded when chosen.
        rolldownOptions: { output: { chunkFileNames: "jamomoa-[name]-[hash].js" } },
    },
    test: {
        include: ["tests/**/*.test.ts"],
        environment: "node",
    },
});
