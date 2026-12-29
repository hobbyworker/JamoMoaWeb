/**
 * Whether this is a browser on a Mac. A name there can't hold a `/` on disk, and Finder can't show a `:`, so macOS
 * stands one in for the other: Finder shows as `16/9.txt` what is on disk — and handed to the page — as `16:9.txt`.
 *
 * An iPad's browser says it is a Mac's unless asked for the mobile page; a Mac has no touch screen.
 */
export function showsColonsAsSlashes(browser: {
    readonly userAgent: string;
    readonly maxTouchPoints: number;
}): boolean {
    return /Macintosh/.test(browser.userAgent) && browser.maxTouchPoints <= 1;
}
