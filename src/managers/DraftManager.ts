import type { App, DataAdapter } from 'obsidian';
import { normalizePath, requireApiVersion } from 'obsidian';
import { withStorageLock } from '../utils/StorageQueue';

type DraftState = 'loading' | 'unavailable' | 'legacy' | 'clearFailed' | 'ready';
const CLEAR_PENDING = 'voice-input:clear-pending';

// The plugin directory is not indexed by Vault. A single owner serializes
// edits, completed recordings and explicit clears across view lifetimes.
export class DraftManager {
  private readonly path: string;
  private tail = Promise.resolve();
  private loadTask?: Promise<void>;
  private revision = 0;
  private saved = 0;
  private timer?: number;
  private stopped = false;
  private content = '';
  private editingVersion = 0;
  private insertion?: {
    length: number;
    separatorLength?: number;
    version: number;
    done: Promise<void>;
    finish: () => void;
  };
  get inserting(): boolean { return !!this.insertion; }
  state: DraftState = 'loading';
  saveFailed = false;

  constructor(
    private adapter: Pick<DataAdapter, 'exists' | 'read' | 'write' | 'remove'>,
    directory: string,
    private migrated: boolean,
    private markMigrated: () => Promise<void>,
    private changed: () => void,
    private local?: Pick<App, 'loadLocalStorage' | 'saveLocalStorage'>
  ) {
    this.path = normalizePath(directory + '/draft.txt');
  }

  private hasPendingClear(): boolean {
    return requireApiVersion('1.8.7') && this.local?.loadLocalStorage(CLEAR_PENDING) === this.path;
  }

  private markPendingClear(pending: boolean): void {
    if (requireApiVersion('1.8.7')) {
      this.local?.saveLocalStorage(CLEAR_PENDING, pending ? this.path : null);
    }
  }

  private serialize(action: () => Promise<void>): Promise<void> {
    return withStorageLock(this.adapter, this.path, action);
  }

  get text(): string { return this.content; }
  get version(): number { return this.revision; }

  load(): Promise<void> {
    if (this.loadTask) return this.loadTask;
    if (this.stopped || this.state === 'ready' || this.state === 'legacy') return Promise.resolve();
    this.loadTask = this.serialize(() => this.read()).finally(() => { this.loadTask = undefined; });
    return this.loadTask;
  }

  private async read(): Promise<void> {
    this.state = 'loading';
    try {
      const previous = await this.adapter.exists(this.path) ? await this.adapter.read(this.path) : '';
      if (this.stopped) return;
      this.content = previous;
      if (previous && this.hasPendingClear()) {
        // A failed deletion can leave already inserted text on disk. Do not
        // replay it, or delete a potentially synced edit without confirmation.
        this.content = '';
        this.saveFailed = true;
        this.state = 'clearFailed';
      } else if (!this.migrated && previous) {
        this.state = 'legacy';
      } else {
        if (!this.migrated) await this.markMigrated();
        this.migrated = true;
        this.state = 'ready';
      }
    } catch {
      this.state = 'unavailable';
    }
    if (!this.stopped) this.changed();
  }

  resolveLegacy(restore: boolean): Promise<void> {
    if (this.loadTask) return this.loadTask;
    if ((this.state !== 'legacy' && this.state !== 'clearFailed') || this.stopped) return Promise.resolve();
    this.loadTask = this.serialize(() => this.applyDecision(restore)).finally(() => { this.loadTask = undefined; });
    return this.loadTask;
  }

  private async applyDecision(restore: boolean): Promise<void> {
    const retryClear = this.state === 'clearFailed';
    this.state = 'loading';
    this.changed();
    try {
      if (retryClear) {
        if (await this.adapter.exists(this.path)) {
          if (restore) this.content = await this.adapter.read(this.path);
          else await this.adapter.remove(this.path);
        }
        this.markPendingClear(false);
        this.saveFailed = false;
      } else if (!restore) {
        await this.adapter.remove(this.path);
        this.content = '';
      }
      if (this.stopped) return;
      if (!this.migrated) await this.markMigrated();
      this.migrated = true;
      this.state = 'ready';
    } catch {
      this.state = 'unavailable';
    }
    if (!this.stopped) this.changed();
  }

  beginInsertion(): boolean {
    if (this.stopped || this.state !== 'ready' || this.inserting) return false;
    let finish = (): void => undefined;
    const done = new Promise<void>(resolve => { finish = resolve; });
    this.insertion = { length: this.content.length, version: this.editingVersion, done, finish };
    this.changed();
    return true;
  }

  finishInsertion(success: boolean): void {
    const snapshot = this.insertion;
    this.insertion = undefined;
    // Only remove a prefix when all subsequent changes came from transcription.
    if (!snapshot) return;
    if (success && snapshot.version === this.editingVersion) {
      this.content = this.content.slice(snapshot.length + (snapshot.separatorLength ?? 0));
      this.revision++;
      if (!this.stopped) void this.flush();
    }
    snapshot.finish();
    if (!this.stopped) this.changed();
  }

  appendTranscript(text: string, lineBreakBetweenRecordings: boolean): void {
    if (!text) return;
    const separator = this.content && lineBreakBetweenRecordings ? '\n\n' : '';
    // Only the first separator belongs to the prefix being inserted into a note.
    if (this.insertion) this.insertion.separatorLength ??= separator.length;
    this.update(this.content + separator + text, true);
  }

  replace(text: string, immediate = false): void {
    if (text !== this.content) this.editingVersion++;
    this.update(text, immediate);
  }

  private update(text: string, immediate: boolean): void {
    if (this.stopped || this.state !== 'ready') return;
    if (this.content !== text) {
      this.content = text;
      this.revision++;
      this.changed();
    }
    window.clearTimeout(this.timer);
    if (immediate || !text) void this.flush();
    else this.timer = window.setTimeout(() => { void this.flush(); }, 500);
  }

  flush(): Promise<void> {
    window.clearTimeout(this.timer);
    if (this.state !== 'ready' || this.saved === this.revision) return this.tail;
    this.tail = this.serialize(() => this.writeCurrent());
    return this.tail;
  }

  private async writeCurrent(): Promise<void> {
    const target = this.revision;
    if (this.saved === target) return;
    const value = this.content;
    try {
      if (value) await this.adapter.write(this.path, value);
      else if (await this.adapter.exists(this.path)) await this.adapter.remove(this.path);
      if (this.hasPendingClear()) {
        this.markPendingClear(false);
      }
      this.saved = target;
      this.saveFailed = false;
    } catch {
      this.saveFailed = true;
      if (!value) {
        // Store only a vault-local marker, never another copy of the draft.
        try {
          this.markPendingClear(true);
        } catch {
          console.error('Voice Input could not remember a pending draft deletion');
        }
      }
    }
    if (!this.stopped) this.changed();
  }

  dispose(): void {
    this.stopped = true;
    const pending = this.insertion?.done;
    if (pending) {
      window.clearTimeout(this.timer);
      this.tail = this.serialize(async () => {
        await pending;
        await this.writeCurrent();
      });
    } else {
      void this.flush();
    }
  }
}
