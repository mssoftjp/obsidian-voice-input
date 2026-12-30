import { TranscriptionService } from '../core/transcription/TranscriptionService';
import { TranscriptionError } from '../errors';
import type { AudioQueueItem, RecordingOptions } from '../interfaces';
import { SecurityUtils } from '../security';
import type { DraftManager } from './DraftManager';

const REQUEST_TIMEOUT = 120_000;
const MAX_RECORDINGS = 4;

export class VoiceSession {
  private queue: AudioQueueItem[] = [];
  private listeners = new Map<() => void, () => boolean>();
  private request?: AbortController;
  private owner?: () => void;
  private active = true;
  private lastNotified?: AudioQueueItem;
  private saveFailureReported = false;
  status = 'status.idle';

  constructor(
    readonly draft: DraftManager,
    private credentials: () => { key: string; version: number },
    private onAttention?: (message: string) => void
  ) {}

  subscribe(listener: () => void, visible: () => boolean = () => true): () => void {
    this.listeners.set(listener, visible);
    return () => this.listeners.delete(listener);
  }

  notify(): void {
    if (!this.active) return;
    const pending = this.pending;
    let shown = false;
    for (const [listener, visible] of this.listeners) {
      try {
        listener();
        shown = shown || visible();
      } catch {
        // A detached view must not turn an applied transcript into a retry.
        console.error('Voice Input could not refresh a view');
      }
    }
    if (!shown) {
      if (pending && pending !== this.lastNotified) this.onAttention?.('session.pending');
      if (this.draft.saveFailed && !this.saveFailureReported) this.onAttention?.('session.writeError');
    }
    this.lastNotified = pending;
    this.saveFailureReported = this.draft.saveFailed;
  }

  get pending(): AudioQueueItem | undefined {
    return this.queue[0]?.hold ? this.queue[0] : undefined;
  }

  get count(): number { return this.queue.length; }
  get available(): boolean {
    return this.active && this.draft.state === 'ready' && !this.owner &&
      this.count < MAX_RECORDINGS && !this.queue.some(job => job.hold);
  }

  reserve(cancel: () => void): boolean {
    if (!this.available) return false;
    this.owner = cancel;
    this.notify();
    return true;
  }

  release(cancel: () => void): void {
    if (this.owner === cancel) this.owner = undefined;
    this.notify();
  }

  enqueue(blob: Blob, options: RecordingOptions, hold: boolean): void {
    if (!this.active) return;
    this.queue.push({ ...options, blob, hold: hold ? 'closed' : undefined });
    this.pump();
  }

  resolve(job: AudioQueueItem, send: boolean): void {
    if (!this.active || this.pending !== job) return;
    if (send) {
      const { key, version } = this.credentials();
      if (!SecurityUtils.validateOpenAIAPIKey(key)) {
        job.error = key ? 'error.api.invalidKey' : 'error.api.noKey';
        this.notify();
        return;
      }
      job.keyVersion = version;
      job.hold = undefined;
      job.error = undefined;
    } else {
      this.queue.shift();
      this.status = 'status.idle';
    }
    this.pump();
  }

  private pump(): void {
    if (!this.active) return;
    const job = this.queue[0];
    if (job && !this.request && !job.hold) {
      const { key, version } = this.credentials();
      if (!key || version !== job.keyVersion) {
        job.hold = 'keyChanged';
      } else {
        const controller = new AbortController();
        this.request = controller;
        this.status = 'status.processing.transcribing';
        void this.send(job, key, controller);
      }
    }
    this.notify();
  }

  private async send(job: AudioQueueItem, key: string, controller: AbortController): Promise<void> {
    let timer: number | undefined;
    try {
      const service = new TranscriptionService(key, job.dictionary);
      service.setTranscriptionCorrection(job.correction);
      const timeout = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('Stopped')), { once: true });
        timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
      });
      // requestUrl cannot retract an upload. Only the winning attempt may commit text.
      const result = await Promise.race([
        service.transcribeAudio(job.blob, job.language, controller.signal, () => {
          if (this.credentials().version !== job.keyVersion) {
            job.hold = 'keyChanged';
            throw new Error('Credentials changed before upload');
          }
        }), timeout
      ]);
      if (!this.active || this.request !== controller) return;
      this.draft.appendTranscript(result.text, job.lineBreakBetweenRecordings);
      this.queue.shift();
      this.status = result.text ? 'status.processing.completed' : 'status.transcription.noAudioDetected';
    } catch (error) {
      if (!this.active || this.request !== controller) return;
      if (job.hold === 'keyChanged') return;
      job.hold = 'failed';
      job.error = controller.signal.aborted ? 'error.general.timeout'
        : error instanceof TranscriptionError ? error.getMessageKey() : 'error.general.network';
    } finally {
      window.clearTimeout(timer);
      if (this.request === controller) {
        this.request = undefined;
        this.pump();
      }
    }
  }

  dispose(): void {
    this.active = false;
    this.owner?.();
    this.owner = undefined;
    this.request?.abort();
    this.request = undefined;
    this.queue = [];
    this.lastNotified = undefined;
    this.listeners.clear();
    this.draft.dispose();
  }
}
