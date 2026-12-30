export interface TranscriptionResult {
    text: string;

    model: string;

    language?: string;

    duration: number;

    originalText?: string;

    confidence?: number;
}

export interface ITranscriptionProvider {
    transcribe(audio: Blob, language: string): Promise<TranscriptionResult>;
}

export interface ITextCorrector {
    correct(text: string): Promise<string>;
}

export interface CorrectionRule {
    pattern: RegExp;
    replacement: string;
    description?: string;
    caseSensitive?: boolean;
}

// Simple correction dictionary for speech recognition errors
export interface CorrectionEntry {
    from: string[];
    to: string;
}

// Legacy type for backward compatibility
export type CorrectionEntryLegacy = {
    from: string;
    to: string;
    category?: string;
}

export interface SimpleCorrectionDictionary {
    definiteCorrections: CorrectionEntry[];
}
