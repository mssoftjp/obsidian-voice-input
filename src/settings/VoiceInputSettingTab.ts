import {
    App,
    PluginSettingTab,
    Setting,
    type SliderComponent,
    Notice,
    requireApiVersion
} from 'obsidian';
import VoiceInputPlugin from '../plugin';
import { DEFAULT_SETTINGS } from '../interfaces';
import { DICTIONARY_CONSTANTS, UI_CONSTANTS, VAD_CONSTANTS, isSilenceDuration } from '../config';
import { CorrectionEntry } from '../interfaces';
import { SecurityUtils } from '../security';
import { getI18n, createServiceLogger } from '../services';
import type { TranscriptOption, I18nService, Locale } from '../interfaces';
import { SUPPORTED_LOCALES } from '../interfaces';
import { Logger } from '../utils';
import { patternsToString, stringToPatterns, migrateCorrectionEntries } from '../utils';

type SettingsRow = {
    name: string;
    desc?: string;
    visible?: () => boolean;
    render: (setting: Setting) => void | (() => void);
};

interface DictionaryExportData {
    version: string;
    definiteCorrections: CorrectionEntry[];
    exportedAt?: string;
}

export class VoiceInputSettingTab extends PluginSettingTab {
    plugin: VoiceInputPlugin;
    private i18n: I18nService;
    private logger: Logger;
    private testTimer?: number;
    private pendingDelay?: { ms: number };
    private readonly vadControls = new Set<() => void>();
    private blurHandler: (() => void) | null = null;
    private apiKeyInput: HTMLInputElement | null = null;

    constructor(app: App, plugin: VoiceInputPlugin) {
        super(app, plugin);
        this.plugin = plugin;
        this.i18n = getI18n();
        this.logger = createServiceLogger('VoiceInputSettingTab');
    }

    // The same rows drive legacy rendering and the searchable settings UI on 1.13+.
    getSettingDefinitions(): SettingsRow[] {
        const t: I18nService['t'] = (key, params) => this.i18n.t(key, params);
        return [
            {
                name: t('ui.settings.pluginLanguage'), desc: t('ui.settings.pluginLanguageDesc'),
                render: setting => this.renderLanguage(setting)
            },
            {
                name: t('ui.settings.languageLinking'), desc: t('ui.settings.languageLinkingDesc'),
                render: setting => this.renderLinking(setting)
            },
            {
                name: t('ui.settings.advancedTranscriptionLanguage'),
                desc: t('ui.settings.advancedTranscriptionLanguageDesc'),
                visible: () => this.plugin.settings.advanced?.languageLinkingEnabled === false,
                render: setting => this.renderTranscriptionLanguage(setting)
            },
            {
                name: t('ui.settings.apiKey'), desc: t('ui.settings.apiKeyDesc'),
                render: setting => this.renderKey(setting)
            },
            {
                name: t('ui.settings.lineBreak'), desc: t('ui.settings.lineBreakDesc'),
                render: setting => this.renderTranscriptOption(setting, 'lineBreakBetweenRecordings')
            },
            {
                name: t('ui.settings.vadMode'),
                desc: t('ui.settings.vadModeDesc', {
                    max: VAD_CONSTANTS.SILENCE_MAX_MS / 1000, step: VAD_CONSTANTS.SILENCE_STEP_MS / 1000
                }),
                render: setting => this.renderAutoStop(setting)
            },
            {
                name: t('ui.settings.maxRecordingDuration'),
                desc: t('ui.settings.maxRecordingDurationDesc', {
                    min: UI_CONSTANTS.RECORDING_SECONDS_MIN, max: Math.floor(UI_CONSTANTS.RECORDING_SECONDS_MAX / 60)
                }),
                render: setting => this.renderDuration(setting)
            },
            {
                name: t('ui.settings.dictionaryCorrection'), desc: t('ui.settings.dictionaryCorrectionDesc'),
                render: setting => this.renderTranscriptOption(setting, 'enableTranscriptionCorrection')
            },
            {
                name: t('ui.settings.customDictionary'), desc: t('ui.settings.customDictionaryDesc'),
                render: setting => this.renderDictionary(setting)
            },
            {
                name: t('ui.settings.dictionaryImportExport'), desc: t('ui.settings.dictionaryImportExportDesc'),
                render: setting => this.renderImportExport(setting)
            }
        ];
    }

    display(): void {
        this.renderLegacySettings();
    }

    private renderLegacySettings(): void {
        this.hide();
        this.containerEl.empty();
        for (const row of this.getSettingDefinitions()) {
            if (row.visible && !row.visible()) continue;
            const setting = new Setting(this.containerEl).setName(row.name);
            if (row.desc) setting.setDesc(row.desc);
            row.render(setting);
        }
    }

    private refreshSettings(): void {
        if (requireApiVersion('1.13.0')) this.update();
        else this.renderLegacySettings();
    }

    private renderLanguage(setting: Setting): void {
        setting.addDropdown(dropdown => dropdown
            .addOptions(Object.fromEntries(
                SUPPORTED_LOCALES.map(locale => [
                    locale,
                    locale === 'ja' ? 'Japanese' :
                        locale === 'en' ? 'English' :
                            locale === 'zh' ? 'Chinese' :
                                locale === 'ko' ? 'Korean' : locale
                ])
            ))
            .setValue(this.plugin.settings.pluginLanguage)
            .onChange((value: Locale) => {
                this.runAsync(async () => {
                    this.plugin.settings.pluginLanguage = value;
                    this.i18n.setLocale(value);
                    await this.plugin.saveSettings();
                    this.refreshSettings();
                }, 'Failed to update plugin language');
            }));
    }

    private renderLinking(setting: Setting): void {
        setting.addToggle(toggle => toggle
            .setValue(this.plugin.settings.advanced?.languageLinkingEnabled !== false)
            .onChange((value) => {
                this.runAsync(async () => {
                    // Initialize advanced object if it doesn't exist
                    if (!this.plugin.settings.advanced) {
                        this.plugin.settings.advanced = {
                            languageLinkingEnabled: value,
                            transcriptionLanguage: this.plugin.getResolvedLanguage()
                        };
                    } else {
                        this.plugin.settings.advanced.languageLinkingEnabled = value;
                    }
                    await this.plugin.saveSettings();
                    // Refresh the UI to show/hide the advanced transcription language setting
                    this.refreshSettings();
                }, 'Failed to toggle language linking');
            }));
    }

    private renderTranscriptionLanguage(setting: Setting): void {
        setting.addDropdown(dropdown => dropdown
            .addOption('ja', this.i18n.t('ui.options.languageJa'))
            .addOption('en', this.i18n.t('ui.options.languageEn'))
            .addOption('zh', this.i18n.t('ui.options.languageZh'))
            .addOption('ko', this.i18n.t('ui.options.languageKo'))
            .setValue(this.plugin.settings.advanced?.transcriptionLanguage ?? this.plugin.getResolvedLanguage())
            .onChange((value: 'ja' | 'en' | 'zh' | 'ko') => {
                this.runAsync(async () => {
                    if (!this.plugin.settings.advanced) {
                        this.plugin.settings.advanced = {
                            languageLinkingEnabled: false,
                            transcriptionLanguage: value
                        };
                    } else {
                        this.plugin.settings.advanced.transcriptionLanguage = value;
                    }
                    await this.plugin.saveSettings();
                }, 'Failed to update advanced transcription language');
            }));
    }

    private renderKey(apiKeySetting: Setting): () => void {
        const updateKeyDescription = (): void => {
            apiKeySetting.setDesc(this.i18n.t(this.plugin.lockedKey ? 'session.lockedKey'
                : this.plugin.sessionKey ? 'session.temporaryKey' : 'ui.settings.apiKeyDesc'));
        };
        updateKeyDescription();
        apiKeySetting.addText(text => {
            const input = text.inputEl;
            input.type = 'password';
            input.autocomplete = 'off';
            this.apiKeyInput = input;
            const mask = (): string => SecurityUtils.maskAPIKey(this.plugin.settings.openaiApiKey);
            text.setPlaceholder(this.i18n.t('ui.placeholders.apiKey')).setValue(mask());
            this.blurHandler = () => {
                const value = input.value.trim();
                if (value === mask()) return;
                if (!value) {
                    text.setValue(mask());
                    return;
                }
                if (value && !SecurityUtils.validateOpenAIAPIKey(value)) {
                    new Notice(this.i18n.t('error.api.invalidKeyDetail'));
                    text.setValue(mask());
                    return;
                }
                this.runAsync(async () => {
                    try {
                        await this.plugin.changeApiKey(value);
                    } catch {
                        if (input.value.includes('*')) text.setValue(mask());
                        new Notice(this.i18n.t('session.keySaveFailed'));
                    }
                    updateKeyDescription();
                }, 'Failed to save API key');
                text.setValue(mask());
            };
            input.addEventListener('blur', this.blurHandler);
        })
            .addExtraButton(button => button.setIcon('trash-2')
                .setTooltip(this.i18n.t('session.removeKey'))
                .onClick(() => {
                    this.runAsync(async () => {
                        try {
                            await this.plugin.changeApiKey('');
                        } catch {
                            new Notice(this.i18n.t('session.keySaveFailed'));
                        }
                        if (this.apiKeyInput) {
                            this.apiKeyInput.value = SecurityUtils.maskAPIKey(this.plugin.settings.openaiApiKey);
                        }
                        updateKeyDescription();
                    }, 'Failed to clear API key');
                }))
            .addButton(button => button
                .setButtonText(this.i18n.t('ui.buttons.connectionTest'))
                .onClick(() => {
                    const decryptedApiKey = this.plugin.settings.openaiApiKey;
                    if (!decryptedApiKey) {
                        new Notice(this.i18n.t('notification.warning.enterApiKey'));
                        return;
                    }

                    this.runAsync(async () => {
                        button.setButtonText(this.i18n.t('ui.buttons.testing'));
                        button.setDisabled(true);

                        try {
                            const version = this.plugin.keyVersion;
                            const result = await SecurityUtils.testOpenAIAPIKey(decryptedApiKey);
                            if (!button.buttonEl.isConnected) return;
                            if (version !== this.plugin.keyVersion) {
                                button.setButtonText(this.i18n.t('ui.buttons.connectionTest'));
                                button.setDisabled(false);
                                return;
                            }

                            if (result.valid) {
                                new Notice(this.i18n.t('notification.success.apiKeyValid'));
                                button.setButtonText(this.i18n.t('ui.buttons.testSuccess'));
                                button.setCta();

                                this.testTimer = window.setTimeout(() => {
                                    button.setButtonText(this.i18n.t('ui.buttons.connectionTest'));
                                    button.removeCta();
                                    button.setDisabled(false);
                                }, 3000);
                            } else {
                                new Notice(`${result.error || this.i18n.t('notification.error.apiKeyInvalid')}`);
                                button.setButtonText(this.i18n.t('ui.buttons.testFailed'));

                                this.testTimer = window.setTimeout(() => {
                                    button.setButtonText(this.i18n.t('ui.buttons.connectionTest'));
                                    button.setDisabled(false);
                                }, 3000);
                            }
                        } catch (error) {
                            new Notice(this.i18n.t('notification.error.testError'));
                            button.setButtonText(this.i18n.t('ui.buttons.connectionTest'));
                            button.setDisabled(false);
                            throw error;
                        }
                    }, 'Failed to test API key');
                }));
        const input = this.apiKeyInput;
        return () => {
            if (this.apiKeyInput === input) this.clearKeyInput();
        };
    }

    private renderTranscriptOption(setting: Setting, key: TranscriptOption): void {
        setting.addToggle(toggle => toggle
            .setValue(this.plugin.settings[key])
            .onChange(value => this.plugin.setTranscriptOption(key, value)));
    }

    private formatSlider(setting: Setting, slider: SliderComponent, format: (value: number) => string): () => void {
        // Obsidian 1.13+ supplies its own inline value. Older versions need a label.
        let label: HTMLElement | undefined;
        if (requireApiVersion('1.13.0')) slider.setDisplayFormat(format);
        else label = setting.controlEl.createSpan({ cls: 'voice-input-setting-duration-text' });
        const update = () => {
            const text = format(slider.getValue());
            label?.setText(text);
            slider.sliderEl.setAttribute('aria-valuetext', text);
        };
        slider.sliderEl.setAttribute('aria-label', setting.nameEl.textContent ?? '');
        slider.sliderEl.addEventListener('input', update);
        slider.sliderEl.addEventListener('change', update);
        update();
        return update;
    }

    private renderDuration(setting: Setting): void {
        setting
            .addSlider(slider => {
                slider.setLimits(UI_CONSTANTS.RECORDING_SECONDS_MIN, UI_CONSTANTS.RECORDING_SECONDS_MAX,
                    UI_CONSTANTS.RECORDING_SECONDS_STEP).setValue(this.plugin.settings.maxRecordingSeconds);
                this.formatSlider(setting, slider, seconds => this.formatDuration(seconds));
                slider.onChange(value => {
                    this.plugin.settings.maxRecordingSeconds = value;
                    this.runAsync(() => this.plugin.saveSettings(), 'Failed to update max recording duration');
                });
            })
            .addExtraButton(button => button
                .setIcon('reset')
                .setTooltip(this.i18n.t('ui.buttons.reset'))
                .onClick(() => {
                    this.plugin.settings.maxRecordingSeconds = DEFAULT_SETTINGS.maxRecordingSeconds;
                    this.runAsync(async () => {
                        await this.plugin.saveSettings();
                        this.refreshSettings();
                    }, 'Failed to reset max recording duration');
                }));
    }

    private renderDictionary(setting: Setting): () => void {
        setting.settingEl.addClass('voice-input-dictionary-setting');
        const tableContainer = setting.settingEl.createDiv('voice-input-dictionary-table-container');
        new Setting(tableContainer)
            .setName(this.i18n.t('ui.settings.dictionaryDefinite', { max: DICTIONARY_CONSTANTS.MAX_DEFINITE_CORRECTIONS }))
            .setDesc(this.i18n.t('ui.help.dictionaryFromComma'));
        this.createCorrectionTable(
            tableContainer,
            this.plugin.settings.customDictionary.definiteCorrections,
            false
        );
        // The table is outside controlEl, which is the only part cleared on row reuse.
        return () => tableContainer.remove();
    }

    private renderImportExport(setting: Setting): void {
        setting.addButton(button => button
            .setButtonText(this.i18n.t('ui.buttons.export'))
            .onClick(() => this.exportDictionary()))
        .addButton(button => button
            .setButtonText(this.i18n.t('ui.buttons.import'))
            .onClick(() => this.importDictionary()));
    }

    private get autoStopDelay(): number {
        return this.pendingDelay?.ms ?? this.plugin.settings.autoStopSilenceDuration;
    }

    private saveDelay(ms: number): void {
        // Programmatic setValue can also fire onChange.
        if (!isSilenceDuration(ms) || ms === this.autoStopDelay) return;
        const request = { ms };
        this.pendingDelay = request;
        this.vadControls.forEach(refresh => refresh());
        this.runAsync(async () => {
            try {
                await this.plugin.changeAutoStopDelay(ms);
            } finally {
                // A later drag or reset takes precedence over this write.
                if (this.pendingDelay === request) {
                    this.pendingDelay = undefined;
                    if (this.autoStopDelay !== ms) this.vadControls.forEach(refresh => refresh());
                }
            }
        }, 'Failed to save auto-stop delay');
    }

    private renderAutoStop(setting: Setting): () => void {
        const { SILENCE_MIN_MS, SILENCE_MAX_MS, SILENCE_STEP_MS } = VAD_CONSTANTS;
        let refresh: () => void = () => undefined;
        setting.addSlider(slider => {
            // Preview every movement but only persist the committed position.
            slider.setInstant(false)
                .setLimits(SILENCE_MIN_MS / 1000, SILENCE_MAX_MS / 1000, SILENCE_STEP_MS / 1000)
                .setValue(this.autoStopDelay / 1000);
            const updateLabel = this.formatSlider(setting, slider, seconds => seconds === 0
                ? this.i18n.t('ui.settings.silenceOff')
                : this.i18n.t('ui.settings.silenceValue', { seconds }));
            refresh = () => {
                const seconds = this.autoStopDelay / 1000;
                if (slider.getValue() !== seconds) slider.setValue(seconds);
                updateLabel();
            };
            slider.onChange(seconds => this.saveDelay(seconds * 1000));
        }).addExtraButton(button => button
            .setIcon('reset')
            .setTooltip(this.i18n.t('ui.buttons.reset'))
            .onClick(() => this.saveDelay(DEFAULT_SETTINGS.autoStopSilenceDuration)));
        this.vadControls.add(refresh);
        return () => { this.vadControls.delete(refresh); };
    }

    /**
	 * Utility to run async handlers without returning promises to the caller
	 */
    private runAsync(task: () => Promise<void>, context: string): void {
        void task().catch((error) => {
            this.logger.error(context, error);
            new Notice(this.i18n.t('error.general.error'));
        });
    }

    hide() {
        this.vadControls.clear();
        this.clearKeyInput();
    }

    private clearKeyInput(): void {
        window.clearTimeout(this.testTimer);
        // Clean up event listeners
        if (this.apiKeyInput && this.blurHandler) {
            this.blurHandler();
            this.apiKeyInput.removeEventListener('blur', this.blurHandler);
            this.apiKeyInput = null;
            this.blurHandler = null;
        }
    }

    /**
	 * Format duration in seconds to human-readable string
	 */
    private formatDuration(seconds: number): string {
        if (seconds < 60) {
            return `${seconds} ${this.i18n.t('ui.units.seconds')}`;
        }
        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = seconds % 60;
        if (remainingSeconds === 0) {
            return `${minutes} ${this.i18n.t('ui.units.minutes')}`;
        }
        return `${minutes} ${this.i18n.t('ui.units.minutes')} ${remainingSeconds} ${this.i18n.t('ui.units.seconds')}`;
    }

    /**
	 * Create correction table for dictionary entries
	 */
    private createCorrectionTable(
        container: HTMLElement,
        entries: CorrectionEntry[],
        isContextual: boolean,
        isReadOnly = false
    ): HTMLTableElement {
        const table = container.createEl('table', { cls: 'voice-input-dictionary-table' });

        // Create header
        const thead = table.createEl('thead');
        const headerRow = thead.createEl('tr');
        headerRow.createEl('th', { text: this.i18n.t('ui.labels.from') });
        headerRow.createEl('th', { text: this.i18n.t('ui.labels.to') });
        if (isContextual) {
            headerRow.createEl('th', { text: this.i18n.t('ui.labels.context') });
        }
        headerRow.createEl('th', { text: '', cls: 'voice-input-action-column' });

        // Create body
        const tbody = table.createEl('tbody');
        this.renderTableRows(tbody, entries, isContextual, isReadOnly);

        // Add new entry button (only for editable tables)
        if (!isReadOnly) {
            const addButton = container.createEl('button', {
                text: '+',
                cls: 'voice-input-dictionary-add-button'
            });
            addButton.onclick = () => {
                if (entries.length >= DICTIONARY_CONSTANTS.MAX_DEFINITE_CORRECTIONS) return;
                const newEntry = { from: [''], to: '' };
                entries.push(newEntry);
                this.renderTableRows(tbody, entries, isContextual, isReadOnly);
                this.runAsync(() => this.saveDictionary(), 'Failed to save dictionary changes');
            };
        }

        return table;
    }

    /**
	 * Render table rows
	 */
    private renderTableRows(tbody: HTMLElement, entries: CorrectionEntry[], isContextual: boolean, isReadOnly = false) {
        tbody.empty();

        entries.forEach((entry, index) => {
            const row = tbody.createEl('tr');

            // From field (multiple patterns, comma-separated)
            const fromCell = row.createEl('td');
            if (isReadOnly) {
                fromCell.textContent = patternsToString(entry.from);
            } else {
                const fromInput = fromCell.createEl('input', {
                    type: 'text',
                    value: patternsToString(entry.from),
                    placeholder: this.i18n.t('ui.labels.fromMultiple') || 'パターン1, パターン2, ...'
                });
                fromInput.onchange = () => {
                    entry.from = stringToPatterns(fromInput.value);
                    this.runAsync(() => this.saveDictionary(), 'Failed to save dictionary changes');
                };
            }

            // To field
            const toCell = row.createEl('td');
            if (isReadOnly) {
                toCell.textContent = entry.to;
            } else {
                const toInput = toCell.createEl('input', {
                    type: 'text',
                    value: entry.to,
                    placeholder: this.i18n.t('ui.labels.to')
                });
                toInput.onchange = () => {
                    entry.to = toInput.value;
                    this.runAsync(() => this.saveDictionary(), 'Failed to save dictionary changes');
                };
            }

            // Delete button
            const actionCell = row.createEl('td', { cls: 'voice-input-action-column' });
            if (!isReadOnly) {
                const deleteButton = actionCell.createEl('button', {
                    text: '×',
                    cls: 'voice-input-dictionary-delete-button'
                });
                deleteButton.onclick = () => {
                    entries.splice(index, 1);
                    this.renderTableRows(tbody, entries, isContextual, isReadOnly);
                    this.runAsync(() => this.saveDictionary(), 'Failed to save dictionary changes');
                };
            }
        });
    }

    /**
	 * Save dictionary changes
	 */
    private async saveDictionary() {
        await this.plugin.saveSettings();

    }

    /**
	 * Export dictionary as JSON
	 */
    private exportDictionary() {
        try {
            // Check if dictionary has data
            const hasData = this.plugin.settings.customDictionary.definiteCorrections.length > 0;

            if (!hasData) {
                new Notice(this.i18n.t('notification.error.noDictionaryData'));
                return;
            }

            const data = {
                version: '1.0',
                definiteCorrections: this.plugin.settings.customDictionary.definiteCorrections,
                exportedAt: new Date().toISOString()
            };

            const jsonStr = JSON.stringify(data, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);

            let link: HTMLAnchorElement | undefined;
            try {
                link = activeDocument.body.createEl('a', {
                    attr: { href: url, download: `voice-input-dictionary-${data.exportedAt.split('T')[0]}.json` }
                });
                link.click();
            } finally {
                link?.remove();
                // Give the download time to start before releasing the blob.
                window.setTimeout(() => URL.revokeObjectURL(url), 100);
            }
        } catch (error) {
            this.logger.error('Failed to export dictionary', error);
            new Notice(this.i18n.t('notification.error.dictionaryExportFailed'));
        }
    }

    /**
	 * Import dictionary from JSON
	 */
    private importDictionary() {
        // Keep the detached picker in the window that opened the settings.
        const input = activeDocument.adoptNode(createEl('input', {
            type: 'file', attr: { accept: '.json' }
        }));

        input.onchange = () => {
            this.runAsync(async () => {
                const file = input.files?.[0];
                if (!file) {
                    return;
                }

                try {
                    const text = await file.text();
                    const data = this.parseDictionaryExport(text);

                    // Migrate to new format
                    const migratedEntries = migrateCorrectionEntries(data.definiteCorrections);

                    // Update settings with migrated data
                    this.plugin.settings.customDictionary = {
                        definiteCorrections: migratedEntries
                    };

                    await this.plugin.saveSettings();
                    this.refreshSettings();

                    new Notice(this.i18n.t('notification.success.dictionaryImported'));
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    new Notice(this.i18n.t('notification.error.dictionaryImportFailed') + message);
                    throw error;
                }
            }, 'Failed to import dictionary');
        };

        input.click();
    }

    private parseDictionaryExport(contents: string): DictionaryExportData {
        const parsed = JSON.parse(contents) as unknown;
        if (!this.isDictionaryExportData(parsed)) {
            throw new Error('Invalid dictionary format: missing definiteCorrections');
        }
        return parsed;
    }

    private isDictionaryExportData(value: unknown): value is DictionaryExportData {
        if (typeof value !== 'object' || value === null) {
            return false;
        }
        const record = value as Record<string, unknown>;
        return Array.isArray(record.definiteCorrections)
            && record.definiteCorrections.every((item: unknown) => {
                if (!item || typeof item !== 'object' || !('to' in item) || !('from' in item)) return false;
                return typeof item.to === 'string' && (typeof item.from === 'string' ||
                    (Array.isArray(item.from) && item.from.every((term: unknown) => typeof term === 'string')));
            });
    }
}
