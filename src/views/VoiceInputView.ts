import { Events, ItemView, WorkspaceLeaf } from 'obsidian';
import type VoiceInputPlugin from '../plugin';
import { VoiceInputViewUI } from './VoiceInputViewUI';
import { VoiceInputViewActions } from './VoiceInputViewActions';
import { getI18n } from '../services';

export const VIEW_TYPE_VOICE_INPUT = 'voice-input-view';

export class VoiceInputView extends ItemView {
  ui: VoiceInputViewUI;
  actions: VoiceInputViewActions;
  private unsubscribe?: () => void;
  private locale: string;
  private opened = false;
  private readonly i18n = getI18n();

  constructor(leaf: WorkspaceLeaf, readonly plugin: VoiceInputPlugin) {
    super(leaf);
  }

  getViewType(): string { return VIEW_TYPE_VOICE_INPUT; }
  getDisplayText(): string { return this.i18n.t('ui.titles.main'); }
  getIcon(): string { return 'microphone'; }

  async onOpen(): Promise<void> {
    this.opened = true;
    this.actions = new VoiceInputViewActions(this, this.plugin);
    this.refreshUI();
    const events: Events = this.app.workspace;
    const ref = events.on('voice-input:settings-changed', () => this.afterRecording());
    const off = this.plugin.session.subscribe(() => this.render(), () => this.containerEl.isShown());
    this.unsubscribe = () => {
      off();
      events.offref(ref);
    };
    await this.plugin.session.draft.load();
    this.render();
  }

  async onClose(): Promise<void> {
    this.opened = false;
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.actions?.close();
    this.ui?.destroy();
    await this.plugin.session.draft.flush();
  }

  onTextChanged(): void {
    this.plugin.session.draft.replace(this.ui.textArea.value);
  }

  afterRecording(): void {
    if (!this.opened) return;
    if (this.locale !== this.plugin.settings.pluginLanguage && !this.actions.busy) this.refreshUI();
    else this.ui.updateSettingsUI();
    this.render();
  }

  private refreshUI(): void {
    this.ui?.destroy();
    const container = this.contentEl;
    container.empty();
    container.addClass('voice-input-view');
    this.locale = this.plugin.settings.pluginLanguage;
    this.ui = new VoiceInputViewUI(this, container);
    this.ui.createUI();
    this.render();
  }

  render(): void {
    if (!this.opened) return;
    const { session } = this.plugin;
    const { draft } = session;
    const ui = this.ui;
    const ready = draft.state === 'ready';
    const value = ready ? draft.text : '';
    if (ui.textArea.value !== value) {
      ui.textArea.value = value;
      ui.textArea.scrollTop = ui.textArea.scrollHeight;
    }
    ui.textArea.disabled = !ready;
    ui.recordButton.disabled = !this.actions.busy && !session.available;
    ui.setButtonsEnabled(ready && !this.actions.busy && !draft.inserting);
    if (!this.actions.busy && !this.actions.showingFeedback) {
      const status = session.pending ? 'status.idle' : session.status;
      const waiting = session.count > 1 ? ' (' + session.count + ')' : '';
      ui.statusEl.setText(this.i18n.t(status) + waiting);
    }
    ui.renderRecovery();
  }
}
