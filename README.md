<p align="center"><img src=".github/icon.png" width="128" height="128" alt="JamoMoa"></p>

<h1 align="center">JamoMoa for the web — fix file names in the browser</h1>

<p align="center">
  <img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white">
  <img alt="Runs in the browser: no server" src="https://img.shields.io/badge/runs%20in%20the%20browser-no%20server-2EA44F">
  <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"></a>
</p>

<p align="center"><a href="https://hobbyworker.me/en/services/jamomoa/">Website</a> · <a href="https://hobbyworker.me/en/projects/jamomoa/">Blog</a> · <a href="mailto:support@hobbyworker.me">Contact</a></p>

<p align="center"><b>English</b> · <a href="docs/README.ko.md">한국어</a> · <a href="docs/README.ja.md">日本語</a> · <a href="docs/README.vi.md">Tiếng Việt</a></p>

macOS stores Korean file names with their jamo pulled apart (NFD). Move those files to Windows or another service and
the names come apart on screen, like `ㅎㅏㄴㄱㅡㄹ`, or stop matching in search and sort. JamoMoa for the web is a web
component that puts them back together into their composed (NFC) form. There is nothing to install — a browser is all it takes.

- Drop or pick **a file** and download it under its fixed name; **a folder or several files** come back as a zip with
  fixed names.
- Drop **a zip** and download it with the names inside fixed. The compressed data is carried over as it is, not
  compressed again — encrypted entries too. A zip made on a Mac doesn't mark its names as UTF-8, and without that mark
  Windows garbles even a composed name, so each name gets the mark as well.
- You see the names that will change before anything is written. A name that, fixed, would match another file's stays as
  it is, and so do the names inside an app (`.app`): its signature covers them, and with others it might not open.
- What only a Mac has a use for — the `__MACOSX` folder, `.DS_Store`, `._` files — can be left out of the download; it
  is left out unless you keep it.
- A name with a character Windows doesn't allow — `?`, `*`, `|` and others — or one it keeps for itself, such as `CON` or
  `AUX`, can stop Windows from unzipping the rest of a zip. In the download such a character becomes `_`, and such a name
  gets one after it; you can keep them instead.
- Japanese voiced marks (が = か + U+3099) and Vietnamese tone marks (ế = e + U+0302 + U+0301) are fixed the same way.
- A few characters the standard form (NFC) would replace with a different one for good — the old-form kanji of
  Japanese names, the ohm sign (Ω) — stay as they are, and the rest of the name is composed around them.
- **Your files never leave the browser.** There is no server: reading, fixing and zipping all happen on your computer.

The converter speaks the macOS app's languages — English, Korean, Japanese and Vietnamese — and follows the language
of the page it sits in. On a page in another language it speaks English.

The source in this repository is MIT licensed. On screen the converter has no name, icon or links of its own — those
belong to the page that holds it.

## macOS and the web

The macOS app fixes names by the same rules. It renames files where they are and can watch folders; the converter reads
what you hand it and gives you the fixed version to download — for when installing an app isn't possible, or isn't
wanted.

| Repository | GitHub |
|---|---|
| **JamoMoaApple**<br><img alt="macOS 14+" src="https://img.shields.io/badge/macOS-14%2B-0A84FF?logo=apple&logoColor=white"> <img alt="Universal: Apple Silicon + Intel" src="https://img.shields.io/badge/Universal-Apple%20Silicon%20%2B%20Intel-5E5CE6"> <img alt="Swift 6" src="https://img.shields.io/badge/Swift-6-F05138?logo=swift&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaApple](https://github.com/hobbyworker/JamoMoaApple) |
| **JamoMoaWeb**<br><img alt="Web Component" src="https://img.shields.io/badge/Web%20Component-custom%20element-29ABE2?logo=webcomponentsdotorg&logoColor=white"> <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white"> <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white"> <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-yellow"> | [github.com/hobbyworker/JamoMoaWeb](https://github.com/hobbyworker/JamoMoaWeb) |

## Where it runs

You can use it at [hobbyworker.me](https://hobbyworker.me/en/services/jamomoa/). This repository holds the source only —
there are no releases or hosted page here. The converter is a custom element,
`<jamomoa-converter>`, that a page embeds (see [Embedding](#embedding)); each version is tagged `web/v<version>`.

- It is made for current Chrome, Edge, Firefox and Safari. Picking a folder (`webkitdirectory`) and dropping one work to
  different degrees in different browsers — where they don't, zip the folder and drop the zip.
- It sends nothing anywhere, so any address works but `file://`.

## Using it

1. Drop files, a folder or a zip, pick them with the buttons, or paste them. While a folder is read, the count of files
   found so far shows.
2. See every name and what happens to it — the ones that change first, before and after, then the ones that stay, each
   with why. A decomposed name is shown as it looks on Windows (`ㅎㅏㄴㄱㅡㄹ`). For several things, how many names will
   be fixed, keep their names and only get the UTF-8 mark, have nothing to fix or stay as they are is counted on top; one
   file shows just its name.
3. If there is anything only a Mac has a use for, choose whether to leave it out — and if there is a name Windows doesn't
   allow, whether to fix it.
4. **Download the fixed file** (or **Download the fixed zip**). A progress bar shows while a big zip is made.
5. To fix something else, drop, choose or paste it — the drop zone stays above the result, and what is handed over is
   read in place of what is shown.

Apple devices take names apart again as they store them: Safari a downloaded file's, and Finder those of the files it
unzips. So there even a single file comes in a zip, and the page asks for the zip to be sent as it is — unzipped on
another system, such as Windows, the names come out right; unzipped on the Mac, they come apart again. A zip's own name
can't be put right there either: with no name inside it to fix, there is nothing to download.

A file whose name starts with a full stop comes in a zip on every system: a browser takes the full stop off as it saves
the file, and in a zip the name stays whole.

## Embedding

```html
<script type="module" src="/path/to/jamomoa.js"></script>
<jamomoa-converter></jamomoa-converter>
```

| Attribute | |
|---|---|
| `lang` | The language to speak — `en`, `ko`, `ja` or `vi` (region forms such as `ko-KR` work too); anything else is English. Without it, the nearest ancestor's `lang`, up to `<html>`, followed when the page changes it. Only when nothing on the page says a language, the browser's. |

Light or dark follows the device's setting. For the converter to follow the page's dark mode, give the element a
`color-scheme`: `jamomoa-converter { color-scheme: inherit; }` takes the page's, or
`jamomoa-converter { color-scheme: dark; }` while the page is dark. The converter doesn't read a site's own marks of dark
mode.

The converter draws in a shadow root, so the page's styles and its own don't mix; it takes the page's font. Each
language's words are a file beside `jamomoa.js` (`jamomoa-<language>-<hash>.js`), loaded relative to it when that
language is chosen — serve the whole `dist/` folder together. Nothing is drawn until those words are there; if they
can't be loaded, the converter speaks English.

A build of its own can add to the converter: subclass `ConverterElement` from `src/app/index.ts`, return Svelte
components from `buttonRowItem()` (at the end of its row of buttons) and `footer()` (at its bottom) — each is drawn there in the
converter's colours and the language it is showing — and register the subclass with `defineConverter()`. A part that
opens a popover can use the converter's own, `Popover`.

The converter also tells the page what happens: a `jamomoa` event — it bubbles and leaves the shadow root — each time
what was handed over has been looked through, a download has been handed to the browser, or a problem stops it.
`detail.action` is `inspect`, `download` or `problem`, with kinds and counts but never a file's name. The converter itself
sends nothing anywhere.

| `detail.action` | What comes with it |
|---|---|
| `inspect` | `source` — `file` (one file), `archive` (a zip) or `files` (several things, or a folder) — and how many names: `renamed` (to be composed), `marked` (kept, but written again marked as UTF-8), `collisions` (kept, since two would meet), `unreadable`, `macOnly` (what only a Mac uses) |
| `download` | `source`; `wrapped` — whether a single file went into a zip; `leftOut` — how many were left out |
| `problem` | `problem` — `unreadable`, `empty`, `notAnArchive`, `damaged` or `unsupported` |

Under a Content Security Policy it needs only its own script files (`script-src`) and its styles, which it adds as
`<style>` in its shadow root (`style-src`). Downloads are `blob:` links; there is nothing to add to `connect-src`.

## Building

Node 24 or later.

```sh
npm install
npm run dev     # a development page at http://localhost:5190 (?lang=ko&theme=dark&width=420)
npm test        # each layer's tests (Vitest) — no browser
npm run check   # formatting, types (Svelte too, warnings fail), each inner layer on its own, import directions
npm run build   # dist/
```

## Structure

The rules live in layers whose imports point inwards — `scripts/check-layers.mjs` fails the check when one reaches
outwards, and each inner layer is a TypeScript project of its own (`tsconfig.layers.json`) — the domain and the
presentation without the DOM.

```
src/
├── domain/        the naming rule (NFC), how a zip's stored names are read, the plan for the names, what only a Mac uses, what Windows doesn't allow; ports for what it needs of the browser; use cases (no imports)
├── data/          those ports in the browser — reading files and folders picked, dropped or pasted; reading, rewriting and packing zips (Zip64 too); downloads; the page's language
├── presentation/  the page's state and the values the interface draws, which language to speak — no words, no browser
├── ui/            Svelte 5 — sees the presentation only; a table of words per language (l10n/)
└── app/           <jamomoa-converter> and the composition root: the only place that sees them all
tests/             Vitest — zips are real ones (made by Finder, the zip command, with Zip64, in an old code page) and ones a test puts together byte by byte
```

Zero warnings is the bar. Warnings are fixed, not switched off.

## Limitations

- It is tested in Safari, Chrome and Firefox on macOS, and has been tried in Edge and Chrome on Windows. Phones not yet.
- A zip whose names are in an old code page (CP949, for one) can't have its names read, so they stay as they are.
- A zip split into parts isn't handled.
- A browser hands over a file's name and contents only — not which files may run, nor symbolic links. So an app
  (`.app`) handed over in a folder might not open once the zip made here is unzipped; the converter says so before the
  download. Compress apps in Finder instead. A zip handed over as it is keeps what it holds.
- The zip made from a folder or several files is stored, not compressed — the files people send are mostly compressed
  already, and storing keeps a big one fast.

## License

MIT — see [LICENSE](LICENSE).
