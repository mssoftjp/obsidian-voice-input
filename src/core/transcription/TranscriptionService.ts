import type { TranscriptionResult, ITranscriptionProvider, SimpleCorrectionDictionary } from '../../interfaces';
import { DictionaryCorrector } from './DictionaryCorrector';
import { TranscriptionError, TranscriptionErrorType as Failure } from '../../errors';
import { API_CONSTANTS, DEFAULT_TRANSCRIPTION_SETTINGS, TRANSCRIPTION_MODEL_COSTS } from '../../config';
import { ObsidianHttpClient } from '../../utils/ObsidianHttpClient';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function classify(status: number, response: unknown): Failure {
  if (status === 401) return Failure.INVALID_API_KEY;
  if (status === 403) return Failure.FORBIDDEN;
  if (status >= 500) return Failure.NETWORK_ERROR;
  if (status === 429) {
    const error = isObject(response) && isObject(response.error) ? response.error : {};
    return error.code === 'insufficient_quota' || error.type === 'insufficient_quota' ||
      error.code === 'billing_hard_limit_reached' ? Failure.API_QUOTA_EXCEEDED : Failure.RATE_LIMITED;
  }
  return Failure.TRANSCRIPTION_FAILED;
}

export class TranscriptionService implements ITranscriptionProvider {
  private readonly corrector: DictionaryCorrector;
  private readonly model = DEFAULT_TRANSCRIPTION_SETTINGS.model;

  constructor(private apiKey: string, dictionary?: SimpleCorrectionDictionary) {
    this.corrector = new DictionaryCorrector({ correctionDictionary: dictionary });
  }

  async transcribe(blob: Blob, language: string): Promise<TranscriptionResult> {
    return this.transcribeAudio(blob, language);
  }

  async transcribeAudio(blob: Blob, language: string, signal?: AbortSignal, beforeUpload?: () => void): Promise<TranscriptionResult> {
    const start = Date.now();
    const form = new FormData();
    form.append('file', blob, 'audio.webm');
    form.append('model', this.model);
    form.append('response_format', 'json');
    form.append('languages[]', language);
    const response = await ObsidianHttpClient.postFormData(
      API_CONSTANTS.ENDPOINTS.TRANSCRIPTION, form,
      { Authorization: 'Bearer ' + this.apiKey }, signal, beforeUpload
    );
    const { status, json } = response;
    if (status < 200 || status >= 300) {
      // Provider error bodies may include sensitive request details.
      throw new TranscriptionError(classify(status, json), 'HTTP ' + status);
    }
    if (!isObject(json) || typeof json.text !== 'string') {
      throw new TranscriptionError(Failure.TRANSCRIPTION_FAILED, 'Invalid transcription response');
    }
    const detected: unknown = Array.isArray(json.languages) && json.languages.length === 1
      ? json.languages[0] : undefined;
    // No instruction wrapper is requested. Preserve quotations, numbers and repetitions.
    const originalText = json.text.trim();
    return {
      text: await this.corrector.correct(originalText),
      originalText,
      model: this.model,
      language: isObject(detected) && typeof detected.code === 'string' && detected.code
        ? detected.code : undefined,
      duration: Date.now() - start
    };
  }

  estimateCost(seconds: number): number {
    return seconds / 60 * TRANSCRIPTION_MODEL_COSTS[this.model];
  }

  setTranscriptionCorrection(enabled: boolean): void {
    this.corrector.updateSettings({ enabled });
  }

  updateCorrectorSettings(settings: { enabled: boolean }): void {
    this.setTranscriptionCorrection(settings.enabled);
  }

  updateApiKey(apiKey: string): void {
    this.apiKey = apiKey;
  }

  setCustomDictionary(dictionary: SimpleCorrectionDictionary): void {
    this.corrector.updateCorrectionDictionary(dictionary);
  }

  getCorrector(): DictionaryCorrector {
    return this.corrector;
  }
}
