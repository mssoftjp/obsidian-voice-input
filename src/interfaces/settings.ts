import { DEFAULT_AUDIO_SETTINGS, DEFAULT_TRANSCRIPTION_SETTINGS } from '../config/defaults';
import { Locale } from './i18n';
import { SimpleCorrectionDictionary } from './transcription';
import { LogLevel } from '../utils/Logger';

export type TranscriptOption = 'lineBreakBetweenRecordings' | 'enableTranscriptionCorrection';

export interface VoiceInputSettings {
    openaiApiKey: string;
    enableTranscriptionCorrection: boolean;
    lineBreakBetweenRecordings: boolean;
    transcriptionModel: 'gpt-transcribe';
    draftMigrated?: boolean;
    vadMode: 'local' | 'disabled';
    vadMigrated: boolean;
    autoStopSilenceDuration: number;
    maxRecordingSeconds: number;
    transcriptionLanguage: 'ja' | 'en' | 'zh' | 'ko';
    pluginLanguage: Locale;
    customDictionary: SimpleCorrectionDictionary;
    debugMode: boolean;
    logLevel: LogLevel;
    advanced: {
        languageLinkingEnabled: boolean;
        transcriptionLanguage?: 'ja' | 'en' | 'zh' | 'ko';
    };
}

export const DEFAULT_SETTINGS: VoiceInputSettings = {
    openaiApiKey: '',
    enableTranscriptionCorrection: true,
    lineBreakBetweenRecordings: DEFAULT_TRANSCRIPTION_SETTINGS.lineBreakBetweenRecordings,
    transcriptionModel: 'gpt-transcribe',
    maxRecordingSeconds: 300,
    transcriptionLanguage: 'en',
    pluginLanguage: 'en',
    vadMode: 'disabled',
    vadMigrated: true,
    autoStopSilenceDuration: DEFAULT_AUDIO_SETTINGS.autoStopSilenceDuration,
    customDictionary: { definiteCorrections: [] },
    debugMode: false,
    logLevel: LogLevel.INFO,
    advanced: {
        languageLinkingEnabled: true,
        transcriptionLanguage: 'en'
    }
};
