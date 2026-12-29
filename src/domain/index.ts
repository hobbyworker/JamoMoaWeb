// The rules: which names change and how, what is handed over and what comes back. No browser here — the ports say what
// the domain needs of it, and the data layer implements them.

export {
    appOf,
    composed,
    composedPath,
    freeName,
    hasExtension,
    isMacOnly,
    leafOf,
    namesApart,
    windowsName,
    windowsPath,
    type WindowsPath,
} from "./names";
export { planNames, tally, type Change, type Entry, type Plan, type PlannedEntry, type Tally } from "./plan";
export type {
    Archive,
    ArchiveFailure,
    ArchiveFormat,
    Content,
    Delivery,
    HandedFile,
    Handover,
    Intake,
    PackedFile,
    Picked,
    Progress,
    ReadFailure,
} from "./ports";
export { failed, succeeded, type Result } from "./result";
export { readingsOf, type NameReading, type StoredName } from "./stored-names";
export {
    ExportUseCase,
    fileNameOf,
    InspectUseCase,
    leavesOut,
    outcomeOf,
    type Choices,
    type DownloadName,
    type ExportFailure,
    type InspectFailure,
    type Inspection,
    type Outcome,
} from "./use-cases";
