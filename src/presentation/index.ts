// The page's state and the values the interface draws — no words, no DOM. The interface imports this alone, so the
// domain's types it needs are passed on from here.

export {
    ConverterModel,
    type ConverterEvent,
    type ConverterView,
    type Phase,
    type Problem,
    type Progress,
    type Row,
    type Source,
} from "./converter";
export {
    followPage,
    LANGUAGES,
    languageOf,
    pickLanguage,
    type Language,
    type LanguageSource,
    type PageReading,
} from "./language";
export { lookApart } from "./look";
export { pathParts, type PathPart } from "./path-parts";
export type { Change, DownloadName, Picked } from "$domain";
