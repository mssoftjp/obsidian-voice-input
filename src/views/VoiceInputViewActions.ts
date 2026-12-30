import { Notice, normalizePath } from 'obsidian';
import { AudioRecorder, VadInitializationError } from '../core';
import { SecurityUtils } from '../security';
import type { VoiceInputView } from './VoiceInputView';
import type VoiceInputPlugin from '../plugin';
import { getI18n } from '../services';
import type { RecordingOptions, StopReasonType } from '../interfaces';

interface Capture {
  options: RecordingOptions;
  recorder?: AudioRecorder;
  stopping?: Promise<void>;
  disposition?: 'cancel' | 'hold';
  interrupted?: boolean;
}

export class VoiceInputViewActions {
  private readonly i18n = getI18n();
  private capture?: Capture;
  private closed = false;
  private statusTimer?: number;
  private confirmVersion?: number;
  get recordingId(): object | undefined { return this.capture; }

  constructor(private view: VoiceInputView, private plugin: VoiceInputPlugin) {}

  get busy(): boolean { return !!this.capture; }

  private shutdown = (): void => {
    const capture = this.capture;
    this.capture = undefined;
    capture?.recorder?.dispose();
  };

  async toggleRecording(): Promise<void> {
    if (this.capture) await this.stopRecording();
    else await this.startRecording();
  }

  async startRecording(pushToTalk = false): Promise<void> {
    const { session, settings } = this.plugin;
    if (this.closed || this.capture || !session.available) return;
    if (!SecurityUtils.validateOpenAIAPIKey(settings.openaiApiKey)) {
      new Notice(this.i18n.t(settings.openaiApiKey ? 'error.api.invalidKey' : 'error.api.noKey'));
      return;
    }
    const capture: Capture = {
      options: {
        language: this.plugin.getResolvedLanguage(),
        keyVersion: this.plugin.keyVersion,
        correction: settings.enableTranscriptionCorrection,
        lineBreakBetweenRecordings: settings.lineBreakBetweenRecordings,
        dictionary: { definiteCorrections: settings.customDictionary.definiteCorrections.map(
          entry => ({ from: [...entry.from], to: entry.to })) }
      }
    };
    this.capture = capture;
    if (!session.reserve(this.shutdown)) {
      this.capture = undefined;
      return;
    }
    const ui = this.view.ui;
    this.resetFeedback();
    ui.recordButton.disabled = false;
    ui.showCancelButton(true);
    ui.recordButton.setText(this.i18n.t('ui.buttons.recordPreparing'));
    ui.statusEl.setText(this.i18n.t('status.recording.preparing'));
    try {
      const common = {
        visualizerContainer: ui.visualizerContainer,
        maxRecordingSeconds: settings.maxRecordingSeconds,
        onFailure: () => {
          if (this.capture !== capture || capture.interrupted || capture.disposition === 'cancel') return;
          capture.interrupted = true;
          if (!this.closed) new Notice(this.i18n.t('session.interrupted'));
          void this.stopRecording('hold');
        },
        onAutoStop: (reason: 'max-duration' | 'vad-auto') => {
          if (this.capture === capture) void this.stopRecording(reason);
        }
      };
      const recorder = new AudioRecorder(!pushToTalk && settings.autoStopSilenceDuration > 0 ? {
        ...common, useVAD: true, autoStopSilenceDuration: settings.autoStopSilenceDuration,
        onVADStatusChange: state => {
          if (this.capture === capture && !this.closed) {
            ui.statusEl.setText(this.i18n.t(state === 'speech' ? 'status.recording.vadSpeech' : 'status.recording.vadSilence'));
          }
        }
      } : { ...common, useVAD: false });
      capture.recorder = recorder;
      await recorder.startRecording();
      if (this.capture !== capture || this.closed || capture.stopping) return;
      ui.recordButton.addClass('recording');
      ui.recordButton.setText(this.i18n.t(pushToTalk ? 'ui.buttons.recordStopPushToTalk' : 'ui.buttons.recordStop'));
      ui.statusEl.setText(this.i18n.t('status.recording.recording'));
    } catch (error) {
      if (this.capture !== capture) return;
      this.finish(capture);
      if (!this.closed) {
        const denied = error instanceof Error && error.name === 'NotAllowedError';
        const message = error instanceof VadInitializationError ? 'notification.warning.vadFailed'
          : denied ? 'error.audio.micPermission' : 'error.audio.recordingFailed';
        new Notice(this.i18n.t(message));
      }
    }
  }

  stopRecording(reason: StopReasonType = 'manual'): Promise<void> {
    const capture = this.capture;
    if (!capture) return Promise.resolve();
    if (reason === 'cancel' || (reason === 'hold' && !capture.disposition)) {
      capture.disposition = reason;
    }
    if (capture.stopping) return capture.stopping;
    if (!capture.recorder?.isActive()) {
      this.finish(capture);
      return Promise.resolve();
    }
    capture.stopping = this.finalize(capture, capture.recorder);
    return capture.stopping;
  }

  private async finalize(capture: Capture, recorder: AudioRecorder): Promise<void> {
    try {
      const blob = await recorder.stopRecording();
      if (this.capture !== capture || capture.disposition === 'cancel') return;
      if (blob && blob.size > 0) {
        this.plugin.session.enqueue(blob, capture.options, capture.disposition === 'hold');
      } else if (!capture.interrupted) {
        new Notice(this.i18n.t('notification.warning.audioTooShort'));
      }
    } catch {
      if (this.capture === capture && capture.disposition !== 'cancel') {
        const partial = recorder.recoverAudio();
        if (partial.size) this.plugin.session.enqueue(partial, capture.options, true);
        if (!capture.interrupted) new Notice(this.i18n.t('session.interrupted'));
      }
    } finally {
      if (this.capture === capture) this.finish(capture);
    }
  }

  private finish(capture: Capture): void {
    capture.recorder?.dispose();
    this.capture = undefined;
    this.plugin.session.release(this.shutdown);
    if (this.closed) return;
    this.view.ui.showCancelButton(false);
    this.view.ui.recordButton.removeClass('recording');
    this.view.ui.recordButton.setText(this.i18n.t('ui.buttons.recordStart'));
    this.view.afterRecording();
  }

  cancelRecording(): Promise<void> { return this.stopRecording('cancel'); }

  close(): void {
    this.closed = true;
    this.resetFeedback();
    void this.stopRecording('hold');
  }

  private resetFeedback(): void {
    window.clearTimeout(this.statusTimer);
    this.statusTimer = undefined;
    this.confirmVersion = undefined;
  }

  get showingFeedback(): boolean { return this.statusTimer !== undefined; }

  private feedback(key: string): void {
    if (this.closed || this.busy) return;
    this.resetFeedback();
    this.view.ui.statusEl.setText(this.i18n.t(key));
    this.statusTimer = window.setTimeout(() => {
      this.resetFeedback();
      this.view.render();
    }, 3000);
  }

  clearText(): void {
    const draft = this.plugin.session.draft;
    if (!draft.text) return this.feedback('status.warning.noTextToClear');
    if (this.confirmVersion !== draft.version) {
      this.feedback('status.warning.clearConfirm');
      this.confirmVersion = draft.version;
      return;
    }
    draft.replace('', true);
    this.feedback('status.memoCleared');
  }

  async copyToClipboard(): Promise<void> {
    const text = this.plugin.session.draft.text;
    if (!text.trim()) return this.feedback('status.warning.noTextToCopy');
    try {
      await navigator.clipboard.writeText(text);
      this.feedback('status.clipboardCopied');
    } catch {
      new Notice(this.i18n.t('notification.error.clipboardFailed'));
    }
  }

  async insertToNote(append = false): Promise<void> {
    const draft = this.plugin.session.draft;
    const original = draft.text;
    if (this.closed || draft.state !== 'ready') return;
    if (!original.trim()) return this.feedback('status.warning.noTextToInsert');
    if (!draft.beginInsertion()) return;
    const app = this.view.app;
    let inserted = false;
    let completed = false;
    try {
      const target = this.plugin.getViewManager().findTargetMarkdownView();
      if (target === undefined) {
        new Notice(this.i18n.t('session.chooseNote'));
        return;
      }
      if (!target) {
        const name = 'Voice-Memo-' + new Date().toISOString().replace(/[:.T]/g, '-') + '.md';
        const file = await app.vault.create(normalizePath(name), original);
        inserted = true;
        draft.finishInsertion(true);
        completed = true;
        new Notice(this.i18n.t('notification.success.newNoteCreated'));
        if (!this.closed) await app.workspace.getLeaf('tab').openFile(file);
      } else {
        if (!target.file || target.getMode() !== 'source') {
          new Notice(this.i18n.t('session.editMode'));
          return;
        }
        const editor = target.editor;
        const end = editor.lastLine();
        const position = append ? { line: end, ch: editor.getLine(end).length } : editor.getCursor();
        const start = editor.posToOffset(position);
        const text = (append && start > 0 ? '\n\n' : '') + original;
        editor.replaceRange(text, position);
        inserted = true;
        editor.setCursor(editor.offsetToPos(start + text.length));
        app.workspace.setActiveLeaf(target.leaf, { focus: true });
      }
    } catch {
      new Notice(this.i18n.t(completed ? 'session.openFailed'
        : inserted ? 'session.focusFailed' : 'session.insertFailed'));
    } finally {
      if (!completed) draft.finishInsertion(inserted);
      if (inserted) {
        this.feedback(append ? 'status.noteAppended' : 'status.noteInserted');
      }
    }
  }

  appendToNote(): Promise<void> { return this.insertToNote(true); }
}
