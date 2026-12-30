import { UI_CONSTANTS } from '../config';
import { Notice, ToggleComponent, setIcon } from 'obsidian';
import type { VoiceInputView } from './VoiceInputView';
import type VoiceInputPlugin from '../plugin';
import { getI18n } from '../services';
import type { TranscriptOption, I18nService } from '../interfaces';
import { hasInternalSettingAPI } from '../types';

/**
 * Handles UI creation and management for the Voice Input View
 */
export class VoiceInputViewUI {
    private static nextLabelId = 0;
    private view: VoiceInputView;
    private i18n: I18nService;

    // UI elements
    container: HTMLElement;
    textArea: HTMLTextAreaElement;
    recordButton: HTMLButtonElement;
    cancelButton: HTMLButtonElement;
    clipboardButton: HTMLButtonElement;
    insertAtCursorButton: HTMLButtonElement;
    appendButton: HTMLButtonElement;
    clearButton: HTMLButtonElement;
    statusEl: HTMLElement;
    visualizerContainer: HTMLElement;
    firstRowContainer: HTMLElement;
    secondRowContainer: HTMLElement;

    private lineBreakToggle: ToggleComponent;
    private correctionToggle: ToggleComponent;
    private recovery: HTMLElement;
    private recoveryState = '';
    private recoveryJob?: object;
    private pressTimer?: number;
    private events = new AbortController();

    constructor(view: VoiceInputView, container: HTMLElement) {
        this.view = view;
        this.container = container;
        this.i18n = getI18n();
    }

    get plugin(): VoiceInputPlugin {
        return this.view.plugin;
    }

    get app() {
        return this.view.app;
    }

    private createQuickToggle(
        parent: HTMLElement,
        labelKey: 'lineBreak' | 'dictionaryCorrection',
        key: TranscriptOption
    ): ToggleComponent {
        const group = parent.createDiv('voice-input-quick-toggle');
        const label = group.createSpan({
            cls: 'voice-input-toggle-label', text: this.i18n.t('ui.settings.' + labelKey)
        });
        label.id = 'voice-input-toggle-label-' + ++VoiceInputViewUI.nextLabelId;
        const toggle = new ToggleComponent(group)
            .setTooltip(this.i18n.t('ui.settings.' + labelKey + 'Desc'))
            .setValue(this.plugin.settings[key])
            .onChange(value => this.plugin.setTranscriptOption(key, value));
        // Obsidian uses aria-label on the wrapper for the tooltip.
        toggle.toggleEl.setAttribute('aria-labelledby', label.id);
        toggle.toggleEl.querySelector('input')?.setAttribute('aria-labelledby', label.id);
        return toggle;
    }

    createUI() {
        const titleBar = this.container.createDiv('voice-input-title-bar');
        titleBar.createEl('h3', { cls: 'voice-input-title', text: this.i18n.t('ui.titles.main') });
        const controls = titleBar.createDiv('voice-input-title-controls');
        this.lineBreakToggle = this.createQuickToggle(controls, 'lineBreak', 'lineBreakBetweenRecordings');
        this.correctionToggle = this.createQuickToggle(controls, 'dictionaryCorrection', 'enableTranscriptionCorrection');

        const settingsButton = controls.createEl('button', {
            cls: 'voice-input-settings-button'
        });
        setIcon(settingsButton, 'settings');
        settingsButton.setAttribute('aria-label', this.i18n.t('ui.tooltips.settingsButton'));
        settingsButton.addEventListener('click', () => {
            // Open settings tab using type-safe approach
            if (hasInternalSettingAPI(this.app) && this.app.setting) {
                this.app.setting.open();
                this.app.setting.openTabById(this.plugin.manifest.id);
            } else {
                new Notice(this.i18n.t('session.settingsUnavailable'));
            }
        }, { signal: this.events.signal });

        // Visualizer container
        this.visualizerContainer = this.container.createDiv('voice-input-visualizer');

        // Status display container (between visualizer and text area)
        const statusContainer = this.container.createDiv('voice-input-status-container');
        this.statusEl = statusContainer.createDiv({
            text: this.i18n.t('status.idle'),
            cls: 'voice-input-status-text'
        });

        this.recovery = this.container.createDiv('voice-input-recovery');

        // Text area
        const textContainer = this.container.createDiv('voice-input-text-container');
        this.textArea = textContainer.createEl('textarea', {
            placeholder: this.i18n.t('ui.placeholders.textarea'),
            cls: 'voice-input-textarea'
        });

        // Setup auto-save on text changes
        this.textArea.addEventListener('input', () => this.view.onTextChanged(), { signal: this.events.signal });
        this.textArea.addEventListener('blur', () => {
            void this.plugin.session.draft.flush();
        }, { signal: this.events.signal });

        this.firstRowContainer = this.container.createDiv('voice-input-button-group voice-input-action-buttons');

        // Copy button
        this.clipboardButton = this.firstRowContainer.createEl('button', {
            cls: 'voice-input-button'
        });
        this.clipboardButton.createSpan({
            cls: 'voice-input-button-text',
            text: this.i18n.t('ui.buttons.copy')
        });
        this.clipboardButton.setAttribute('aria-label', this.i18n.t('ui.tooltips.copy'));
        this.clipboardButton.addEventListener('click', () => {
            this.runAction(() => this.view.actions.copyToClipboard(), 'Failed to copy text to clipboard');
        });

        // Clear button
        this.clearButton = this.firstRowContainer.createEl('button', {
            cls: 'voice-input-button'
        });
        this.clearButton.createSpan({
            cls: 'voice-input-button-text',
            text: this.i18n.t('ui.buttons.clear')
        });
        this.clearButton.setAttribute('aria-label', this.i18n.t('ui.tooltips.clear'));
        this.clearButton.addEventListener('click', () => {
            this.view.actions.clearText();
        });

        this.secondRowContainer = this.container.createDiv('voice-input-button-group voice-input-action-buttons');

        // Insert at cursor button
        this.insertAtCursorButton = this.secondRowContainer.createEl('button', {
            cls: 'voice-input-button'
        });
        this.insertAtCursorButton.createSpan({
            cls: 'voice-input-button-text',
            text: this.i18n.t('ui.buttons.insertAtCursor')
        });
        this.insertAtCursorButton.setAttribute('aria-label', this.i18n.t('ui.tooltips.insertAtCursor'));
        this.insertAtCursorButton.addEventListener('click', () => {
            this.runAction(() => this.view.actions.insertToNote(), 'Failed to insert text at cursor');
        });

        // Append button
        this.appendButton = this.secondRowContainer.createEl('button', {
            cls: 'voice-input-button'
        });
        this.appendButton.createSpan({
            cls: 'voice-input-button-text',
            text: this.i18n.t('ui.buttons.append')
        });
        this.appendButton.setAttribute('aria-label', this.i18n.t('ui.tooltips.append'));
        this.appendButton.addEventListener('click', () => {
            this.runAction(() => this.view.actions.appendToNote(), 'Failed to append text to note');
        });

        // Cancel button (hidden initially, replaces entire first row when recording)
        this.cancelButton = this.container.createEl('button', {
            text: this.i18n.t('ui.buttons.cancel'),
            cls: 'voice-input-cancel-button-full voice-input-hidden'
        });
        this.cancelButton.addEventListener('click', () => {
            this.runAction(() => this.view.actions.cancelRecording(), 'Failed to cancel recording');
        });

        // Second row - Record button container
        const recordButtonContainer = this.container.createDiv('voice-input-record-container');

        // Record button
        this.recordButton = recordButtonContainer.createEl('button', {
            text: this.i18n.t('ui.buttons.recordStart'),
            cls: 'voice-input-record-button'
        });

        // Add both click and push-to-talk functionality
        this.setupRecordButtonHandlers();

    }

    /**
	 * Setup record button event handlers for both click and push-to-talk
	 */
    private setupRecordButtonHandlers(): void {
        const button = this.recordButton;
        const { signal } = this.events;
        let pointer: number | undefined;
        let held = false;
        let stopping: object | undefined;
        let suppressClick = false;
        button.addEventListener('pointerdown', event => {
            if (event.button !== 0 || pointer !== undefined) return;
            suppressClick = false;
            stopping = this.view.actions.recordingId;
            if (stopping) return;
            pointer = event.pointerId;
            try {
                button.setPointerCapture(pointer);
            } catch {
                // Standard click activation still works without pointer capture.
                pointer = undefined;
                return;
            }
            this.pressTimer = window.setTimeout(() => {
                held = true;
                suppressClick = true;
                this.runAction(() => this.view.actions.startRecording(true), 'Failed to start recording');
            }, UI_CONSTANTS.PUSH_TO_TALK_THRESHOLD);
        }, { signal });
        const release = (cancel: boolean): void => {
            if (pointer === undefined) return;
            pointer = undefined;
            window.clearTimeout(this.pressTimer);
            if (cancel) suppressClick = true;
            if (!held) return;
            held = false;
            this.runAction(() => this.view.actions.stopRecording(cancel ? 'hold' : 'manual'), 'Failed to stop recording');
        };
        const outside = (event: PointerEvent): boolean => {
            const rect = button.getBoundingClientRect();
            return event.clientX < rect.left || event.clientX >= rect.right ||
                event.clientY < rect.top || event.clientY >= rect.bottom;
        };
        button.addEventListener('pointermove', event => {
            if (!held && event.pointerId === pointer && outside(event)) release(true);
        }, { signal });
        button.addEventListener('pointerup', event => {
            if (event.pointerId === pointer) release(!held && outside(event));
        }, { signal });
        for (const type of ['pointercancel', 'lostpointercapture'] as const) {
            button.addEventListener(type, event => {
                if (event.pointerId === pointer) release(true);
            }, { signal });
        }
        button.ownerDocument.defaultView?.addEventListener('blur', () => release(true), { signal });
        button.addEventListener('click', event => {
            if (event.detail !== 0 && stopping) {
                const sameCapture = stopping === this.view.actions.recordingId;
                stopping = undefined;
                if (sameCapture) this.runAction(() => this.view.actions.stopRecording(), 'Failed to stop recording');
                return;
            }
            if (suppressClick && event.detail !== 0) {
                suppressClick = false;
                return;
            }
            this.runAction(() => this.view.actions.toggleRecording(), 'Failed to toggle recording');
        }, { signal });
    }

    renderRecovery(): void {
        const session = this.plugin.session;
        const draft = session.draft;
        const job = session.pending;
        // A blur-triggered draft save must not replace the button under the pointer.
        const state = [draft.state, draft.saveFailed, job?.hold, job?.error].join('/');
        if (this.recoveryState === state && this.recoveryJob === job) return;
        this.recoveryState = state;
        this.recoveryJob = job;
        const panel = this.recovery;
        panel.empty();
        const message = (key: string): void => { panel.createDiv({ text: this.i18n.t(key) }); };
        const action = (key: string, callback: () => void): void => {
            panel.createEl('button', { text: this.i18n.t(key) }).onclick = callback;
        };
        if (draft.state === 'legacy') {
            message('session.legacy');
            action('session.restore', () => { void draft.resolveLegacy(true); });
            action('session.discard', () => { void draft.resolveLegacy(false); });
        } else if (draft.state === 'clearFailed') {
            message('session.clearFailed');
            action('session.retry', () => { void draft.resolveLegacy(false); });
            action('session.restore', () => { void draft.resolveLegacy(true); });
        } else if (draft.state === 'unavailable') {
            message('session.readError');
            action('session.retry', () => { void draft.load(); });
        } else if (draft.saveFailed) {
            message('session.writeError');
            action('session.retry', () => { void draft.flush(); });
        }
        if (job) {
            if (job.error) message(job.error);
            message('session.' + job.hold);
            action(job.hold === 'failed' ? 'session.retry' : 'session.send', () => session.resolve(job, true));
            action('session.discard', () => session.resolve(job, false));
        }
    }

    setButtonsEnabled(enabled: boolean) {
        this.clipboardButton.disabled = !enabled;
        this.insertAtCursorButton.disabled = !enabled;
        this.appendButton.disabled = !enabled;
        this.clearButton.disabled = !enabled;
    }

    /**
	 * Show/hide cancel button during recording
	 */
    showCancelButton(show: boolean) {
        if (show) {
            // Ensure cancel button uses the current locale
            this.cancelButton?.setText(this.i18n.t('ui.buttons.cancel'));
            // Hide button rows
            this.firstRowContainer.classList.add('voice-input-hidden');
            this.firstRowContainer.classList.remove('voice-input-flex');
            this.secondRowContainer.classList.add('voice-input-hidden');
            this.secondRowContainer.classList.remove('voice-input-flex');
            // Show cancel button with flex for centering
            this.cancelButton.classList.remove('voice-input-hidden');
            this.cancelButton.classList.add('voice-input-flex');
        } else {
            // Show button rows
            this.firstRowContainer.classList.remove('voice-input-hidden');
            this.firstRowContainer.classList.add('voice-input-flex');
            this.secondRowContainer.classList.remove('voice-input-hidden');
            this.secondRowContainer.classList.add('voice-input-flex');
            // Hide cancel button
            this.cancelButton.classList.add('voice-input-hidden');
            this.cancelButton.classList.remove('voice-input-flex');
        }
    }

    updateSettingsUI() {
        this.lineBreakToggle.setValue(this.plugin.settings.lineBreakBetweenRecordings);
        this.correctionToggle.setValue(this.plugin.settings.enableTranscriptionCorrection);
    }

    private runAction(task: () => Promise<void>, context: string): void {
        void task().catch((error) => {
            console.error(context, error);
        });
    }

    /**
	 * Clean up resources
	 */
    destroy() {
        window.clearTimeout(this.pressTimer);
        this.events.abort();
    }
}
