import {
    Plugin, normalizePath, MarkdownView, Notice
} from 'obsidian';
import { VoiceInputSettings, DEFAULT_SETTINGS, Locale, SUPPORTED_LOCALES, type TranscriptOption } from '../interfaces';
import { VoiceInputView, VIEW_TYPE_VOICE_INPUT } from '../views';
import { VoiceInputSettingTab } from '../settings';
import { ViewManager, DraftManager, VoiceSession } from '../managers';
import { ErrorHandler } from '../errors';
import { Logger, getLogger, migrateCorrectionEntries, withStorageLock, hadLocalVad } from '../utils';
import { serviceLocator, ServiceKeys, getI18nService } from '../services';
import { getObsidianLocale } from '../types';
import { isSilenceDuration } from '../config';
import { SafeStorageService } from '../security';

// The pre-bundled detector had no configurable pause. Preserve its migration delay.
const LEGACY_LOCAL_DELAY_MS = 10000;

type LegacyAdvancedSettings = Partial<Omit<VoiceInputSettings['advanced'], 'transcriptionLanguage'>> & {
    transcriptionLanguage?: string;
};

type LegacyVoiceInputSettings = Partial<Omit<VoiceInputSettings, 'advanced'>> & {
    advanced?: LegacyAdvancedSettings;
    language?: string;
    interfaceLanguage?: string;
    recordingMode?: string;
    minSpeechDuration?: number;
};

const isSupportedLocale = (value: unknown): value is Locale => {
    return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
};

export default class VoiceInputPlugin extends Plugin {
    settings: VoiceInputSettings;
    private viewManager: ViewManager;
    private errorHandler: ErrorHandler;
    private logger: Logger;

    session: VoiceSession;
    private storedKey = '';
    private acceptedKey = { key: '', temporary: false };
    private unloaded = false;
    keyVersion = 0;
    sessionKey = false;

    get directory(): string {
        return normalizePath(this.manifest.dir ?? this.app.vault.configDir + '/plugins/' + this.manifest.id);
    }

    get lockedKey(): boolean {
        return !!this.storedKey && !this.settings.openaiApiKey;
    }

    async onload(): Promise<void> {
        this.unloaded = false;
        serviceLocator.register(ServiceKeys.LOGGER_FACTORY, (component: string) => getLogger(component));
        await this.loadSettings();
        if (this.unloaded) return;
        serviceLocator.register(ServiceKeys.IS_DEVELOPMENT, false);
        this.logger = Logger.getInstance({ debugMode: this.settings.debugMode, logLevel: this.settings.logLevel });
        const i18n = getI18nService();
        i18n.setLocale(this.settings.pluginLanguage);
        serviceLocator.register(ServiceKeys.I18N_SERVICE, i18n);
        this.errorHandler = ErrorHandler.getInstance();
        serviceLocator.register(ServiceKeys.ERROR_HANDLER, this.errorHandler);
        const draft = new DraftManager(this.app.vault.adapter, this.directory,
            this.settings.draftMigrated === true,
            async () => {
                this.settings.draftMigrated = true;
                try {
                    await this.saveSettings();
                } catch (error) {
                    this.settings.draftMigrated = false;
                    throw error;
                }
            }, () => this.session.notify(), this.app);
        this.session = new VoiceSession(draft, () => ({
            key: this.settings.openaiApiKey, version: this.keyVersion
        }), message => { new Notice(i18n.t(message)); });
        this.viewManager = new ViewManager(this.app);
        this.registerEvent(this.app.workspace.on('active-leaf-change', leaf => {
            if (leaf?.view instanceof MarkdownView) this.viewManager.recordActiveMarkdownView();
        }));
        this.registerEvent(this.app.workspace.on('file-open', () => this.viewManager.recordActiveMarkdownView()));
        this.app.workspace.onLayoutReady(() => {
            if (!this.unloaded) this.viewManager.recordActiveMarkdownView();
        });
        this.initializeUI();
    }

    private initializeUI(): void {
        try {
            this.logger.debug('Initializing UI components...');

            const i18n = getI18nService();

            // Register the view
            this.registerView(
                VIEW_TYPE_VOICE_INPUT,
                (leaf) => new VoiceInputView(leaf, this)
            );
            this.logger.debug('VoiceInputView registered');

            // Add ribbon icon
            this.addRibbonIcon('microphone', i18n.t('ui.titles.main'), () => {
                this.logger.debug('Ribbon icon clicked');
                void this.viewManager.activateVoiceInputView().catch((error) => {
                    this.logger.error('Failed to activate Voice Input view from ribbon', error);
                });
            });
            this.logger.debug('Ribbon icon added');

            // Add command
            this.addCommand({
                id: 'open-view',
                name: i18n.t('ui.commands.openView'),
                callback: () => {
                    this.logger.debug('Command executed: open-view');
                    void this.viewManager.activateVoiceInputView().catch((error) => {
                        this.logger.error('Failed to activate Voice Input view from command', error);
                    });
                }
            });
            this.logger.debug('Commands registered');

            // Add settings tab
            this.addSettingTab(new VoiceInputSettingTab(this.app, this));
            this.logger.debug('Settings tab added');

            this.logger.info('UI initialized successfully');
        } catch (error) {
            this.logger.error('Failed to initialize UI', error);
            this.errorHandler.handleError(
                error instanceof Error ? error : new Error(String(error)),
                {
                    component: 'VoiceInputPlugin',
                    operation: 'initializeUI',
                    timestamp: new Date()
                }
            );
            throw error;
        }
    }

    onunload(): void {
        this.unloaded = true;
        this.session?.dispose();
        this.viewManager?.dispose();
        this.errorHandler?.dispose();
        serviceLocator.clear();
    }

    async loadSettings(): Promise<void> {
        const raw: unknown = await withStorageLock(this.app.vault, 'data.json', () => this.loadData());
        const data = this.parseStoredSettings(raw) ?? {};
        if (data.openaiApiKey != null && typeof data.openaiApiKey !== 'string') {
            throw new Error('Cannot migrate the saved credential safely');
        }
        const detected = this.detectPluginLanguage();
        const locale = data.pluginLanguage ?? data.interfaceLanguage ?? data.language;
        const pluginLanguage = isSupportedLocale(locale) ? locale : detected;
        const legacyLanguage = data.transcriptionLanguage ?? data.language;
        const legacyOverride = data.advanced?.languageLinkingEnabled === undefined &&
            isSupportedLocale(legacyLanguage) && legacyLanguage !== pluginLanguage;
        const linked = data.advanced?.languageLinkingEnabled ?? !legacyOverride;
        const requested = legacyOverride ? legacyLanguage : data.advanced?.transcriptionLanguage ?? legacyLanguage;
        const independent = isSupportedLocale(requested) ? requested : detected;
        const entries = data.customDictionary?.definiteCorrections ?? [];
        if (!Array.isArray(entries) || entries.some(entry => !entry || typeof entry.to !== 'string' ||
            !(typeof entry.from === 'string' || (Array.isArray(entry.from) &&
                entry.from.every((pattern: unknown) => typeof pattern === 'string'))))) {
            const i18n = getI18nService();
            i18n.setLocale(pluginLanguage);
            new Notice(i18n.t('session.invalidDictionary'));
            throw new Error('Cannot migrate the saved dictionary safely');
        }
        // Older disabled settings could still contain a positive, inactive delay.
        const local = data.vadMode === 'local' && data.autoStopSilenceDuration !== 0;
        const missingLegacyVad = local && data.vadMigrated !== true &&
            !(await hadLocalVad(this.app.vault.adapter, this.directory));
        let delay = DEFAULT_SETTINGS.autoStopSilenceDuration;
        if (local && !missingLegacyVad) {
            if (data.vadMigrated !== true) delay = LEGACY_LOCAL_DELAY_MS;
            else if (isSilenceDuration(data.autoStopSilenceDuration)) delay = data.autoStopSilenceDuration;
        }
        const duration = data.maxRecordingSeconds;
        this.storedKey = typeof data.openaiApiKey === 'string' ? data.openaiApiKey : '';
        this.settings = {
            ...DEFAULT_SETTINGS,
            pluginLanguage,
            transcriptionLanguage: linked ? pluginLanguage : independent,
            advanced: { languageLinkingEnabled: linked, transcriptionLanguage: independent },
            openaiApiKey: SafeStorageService.decryptFromStore(this.storedKey),
            vadMode: delay > 0 ? 'local' : 'disabled',
            autoStopSilenceDuration: delay,
            customDictionary: { definiteCorrections: migrateCorrectionEntries(entries) },
            enableTranscriptionCorrection: data.enableTranscriptionCorrection !== false,
            lineBreakBetweenRecordings: typeof data.lineBreakBetweenRecordings === 'boolean'
                ? data.lineBreakBetweenRecordings : DEFAULT_SETTINGS.lineBreakBetweenRecordings,
            debugMode: data.debugMode === true,
            logLevel: data.logLevel ?? DEFAULT_SETTINGS.logLevel,
            maxRecordingSeconds: typeof duration === 'number' && duration >= 30 && duration <= 600
                ? duration : DEFAULT_SETTINGS.maxRecordingSeconds,
            draftMigrated: data.draftMigrated === true
        };
        this.acceptedKey = { key: this.settings.openaiApiKey, temporary: false };
        const saved: Partial<VoiceInputSettings> = this.snapshot();
        // An otherwise current vault can use the default without an upgrade write.
        if (data.lineBreakBetweenRecordings === undefined) delete saved.lineBreakBetweenRecordings;
        if (data.vadMode === 'disabled' && isSilenceDuration(data.autoStopSilenceDuration)) {
            saved.autoStopSilenceDuration = data.autoStopSilenceDuration;
        }
        if (!this.unloaded && JSON.stringify(data) !== JSON.stringify(saved)) await this.saveSettings();
        if (missingLegacyVad && !this.unloaded) {
            const i18n = getI18nService();
            i18n.setLocale(pluginLanguage);
            new Notice(i18n.t('notification.warning.vadMigration'));
        }
    }

    private detectPluginLanguage(): 'ja' | 'zh' | 'ko' | 'en' {
        const obsidianLocale = getObsidianLocale(this.app).toLowerCase();
        if (obsidianLocale.startsWith('ja')) {
            return 'ja';
        } else if (obsidianLocale.startsWith('zh')) {
            return 'zh';
        } else if (obsidianLocale.startsWith('ko')) {
            return 'ko';
        } else {
            return 'en';
        }
    }

    /** Always resolve to a concrete language before starting a recording. */
    getResolvedLanguage(): 'ja' | 'zh' | 'ko' | 'en' {
        return this.settings.advanced.languageLinkingEnabled
            ? this.settings.pluginLanguage
            : this.settings.advanced.transcriptionLanguage ?? this.settings.pluginLanguage;
    }

    async changeApiKey(value: string): Promise<void> {
        const key = value.trim();
        const encrypted = key ? SafeStorageService.encryptForStore(key) : '';
        const version = ++this.keyVersion;
        const temporary = !!key && !encrypted;
        this.settings.openaiApiKey = key;
        this.sessionKey = temporary;
        try {
            await this.persistSettings(temporary ? undefined : encrypted);
            this.acceptedKey = { key, temporary };
        } catch (error) {
            if (version === this.keyVersion) {
                this.settings.openaiApiKey = this.acceptedKey.key;
                this.sessionKey = this.acceptedKey.temporary;
                this.keyVersion++;
            }
            throw error;
        }
    }

    private snapshot(): VoiceInputSettings {
        return {
            ...this.settings, openaiApiKey: this.storedKey,
            advanced: { ...this.settings.advanced },
            customDictionary: {
                definiteCorrections: this.settings.customDictionary.definiteCorrections.map(
                    entry => ({ ...entry, from: [...entry.from] }))
            }
        };
    }

    saveSettings(): Promise<void> {
        return this.persistSettings();
    }

    setTranscriptOption(key: TranscriptOption, value: boolean): void {
        // setValue can fire onChange while another view is being refreshed.
        if (this.unloaded || this.settings[key] === value) return;
        this.settings[key] = value;
        // Recording uses the in-memory option even if a write is delayed or fails.
        this.app.workspace.trigger('voice-input:settings-changed');
        void this.saveSettings().catch(() => {
            if (!this.unloaded) new Notice(getI18nService().t('session.optionSaveFailed'));
        });
    }

    async changeAutoStopDelay(delayMs: number): Promise<void> {
        if (!isSilenceDuration(delayMs)) throw new RangeError('Invalid auto-stop delay');
        await this.persistSettings(undefined, delayMs);
    }

    private async persistSettings(newKey?: string, delayMs?: number): Promise<void> {
        if (this.unloaded) return;
        this.settings.transcriptionLanguage = this.getResolvedLanguage();
        const snapshot = this.snapshot();
        await withStorageLock(this.app.vault, 'data.json', async () => {
            // Resolve in write order so later queued saves cannot undo a successful
            // change or publish a failed change to auto-send or credentials.
            snapshot.autoStopSilenceDuration = delayMs ?? this.settings.autoStopSilenceDuration;
            // Keep the legacy switch consistent for other versions sharing this vault.
            snapshot.vadMode = snapshot.autoStopSilenceDuration > 0 ? 'local' : 'disabled';
            snapshot.openaiApiKey = newKey ?? this.storedKey;
            await this.saveData(snapshot);
            this.storedKey = snapshot.openaiApiKey;
            this.settings.vadMode = snapshot.vadMode;
            this.settings.autoStopSilenceDuration = snapshot.autoStopSilenceDuration;
        });
        if (!this.logger || this.unloaded) return;
        this.app.workspace.trigger('voice-input:settings-changed');
        this.logger.updateConfig({ debugMode: this.settings.debugMode, logLevel: this.settings.logLevel });
    }

    getViewManager(): ViewManager {
        return this.viewManager;
    }

    /**
	 * Get logger instance
	 */
    getLogger(): Logger | null {
        return this.logger;
    }

    private parseStoredSettings(data: unknown): LegacyVoiceInputSettings | null {
        if (data != null && (typeof data !== 'object' || Array.isArray(data))) {
            throw new Error('Cannot migrate invalid settings');
        }
        if (typeof data === 'object' && data !== null) {
            return data;
        }
        return null;
    }
}
