import type { Locale } from './i18n';
import type { SimpleCorrectionDictionary } from './transcription';

export type StopReasonType = 'manual' | 'vad-auto' | 'max-duration' | 'hold' | 'cancel';

export interface RecordingOptions {
  language: Locale;
  dictionary: SimpleCorrectionDictionary;
  correction: boolean;
  lineBreakBetweenRecordings: boolean;
  keyVersion: number;
}

export interface AudioQueueItem extends RecordingOptions {
  blob: Blob;
  hold?: 'closed' | 'failed' | 'keyChanged';
  error?: string;
}
