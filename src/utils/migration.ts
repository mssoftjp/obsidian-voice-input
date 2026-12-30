import { CorrectionEntry, CorrectionEntryLegacy } from '../interfaces';

/** Convert legacy single-pattern dictionary entries to the current format. */
export function migrateCorrectionEntries(
    entries: (CorrectionEntry | CorrectionEntryLegacy)[]
): CorrectionEntry[] {
    return entries.map(entry => {
        if (Array.isArray(entry.from)) {
            return entry as CorrectionEntry;
        } else {
            const legacyEntry = entry as CorrectionEntryLegacy;
            return {
                from: [legacyEntry.from],
                to: legacyEntry.to
            };
        }
    });
}

export function patternsToString(patterns: string[]): string {
    return patterns.join(', ');
}

export function stringToPatterns(input: string): string[] {
    return input ? input.split(',').map(s => s.trim()).filter(s => s) : [];
}
