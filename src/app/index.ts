// For a build that extends the converter — parts of its own: subclass ConverterElement, give it buttonRowItem() or
// footer(), and define it with defineConverter; the converter's Popover is here for a part that opens one. And for a page
// that counts what happens: the EVENT name and its detail. Importing this module defines nothing; main.ts is the module
// that does.

export { ConverterElement, defineConverter } from "./element";
export { EVENT, TAG } from "./names";
export { LANGUAGES } from "$presentation";
export type { ConverterEvent as ConverterEventDetail, Language } from "$presentation";
export { Popover } from "$ui";
export type { AppButtonRowItem, AppFooter, PartProps } from "$ui";
