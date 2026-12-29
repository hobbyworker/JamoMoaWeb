// How a decomposed name looks where names come apart — Windows, most web pages: each Hangul jamo on its own, a kana's
// voicing mark beside it. A browser on a Mac draws the decomposed name whole, so the row shows this form instead, the
// one the people who receive the file see.

/** The compatibility jamo for each leading consonant, U+1100 ㄱ to U+1112 ㅎ. */
const LEADING: readonly number[] = [
    0x3131, 0x3132, 0x3134, 0x3137, 0x3138, 0x3139, 0x3141, 0x3142, 0x3143, 0x3145, 0x3146, 0x3147, 0x3148, 0x3149,
    0x314a, 0x314b, 0x314c, 0x314d, 0x314e,
];

/** The compatibility jamo for each trailing consonant, U+11A8 ㄱ to U+11C2 ㅎ. */
const TRAILING: readonly number[] = [
    0x3131, 0x3132, 0x3133, 0x3134, 0x3135, 0x3136, 0x3137, 0x3139, 0x313a, 0x313b, 0x313c, 0x313d, 0x313e, 0x313f,
    0x3140, 0x3141, 0x3142, 0x3144, 0x3145, 0x3146, 0x3147, 0x3148, 0x314a, 0x314b, 0x314c, 0x314d, 0x314e,
];

/** `name` with each conjoining jamo as its standalone letter and each combining kana mark as the spacing one. */
export function lookApart(name: string): string {
    let looks = "";
    for (const character of name) {
        const code = character.codePointAt(0) ?? 0;
        if (code >= 0x1100 && code <= 0x1112) looks += String.fromCodePoint(LEADING[code - 0x1100] ?? code);
        else if (code >= 0x1161 && code <= 0x1175) looks += String.fromCodePoint(0x314f + code - 0x1161);
        else if (code >= 0x11a8 && code <= 0x11c2) looks += String.fromCodePoint(TRAILING[code - 0x11a8] ?? code);
        else if (code === 0x3099) looks += "゛";
        else if (code === 0x309a) looks += "゜";
        else looks += character;
    }
    return looks;
}
