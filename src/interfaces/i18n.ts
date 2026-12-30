export const SUPPORTED_LOCALES = ['ja', 'en', 'zh', 'ko'] as const;
export type Locale = typeof SUPPORTED_LOCALES[number];

export const DEFAULT_LOCALE: Locale = 'ja';

export type TranslationResource = {
  session: {
    clearFailed: string;
    interrupted: string;
    pending: string;
    invalidDictionary: string;
    keySaveFailed: string;
    optionSaveFailed: string;
    chooseNote: string;
    focusFailed: string;
    settingsUnavailable: string;
    forbidden: string;
    removeKey: string;
    temporaryKey: string;
    lockedKey: string;
    legacy: string;
    restore: string;
    discard: string;
    readError: string;
    writeError: string;
    retry: string;
    send: string;
    closed: string;
    failed: string;
    keyChanged: string;
    editMode: string;
    insertFailed: string;
    openFailed: string;
  },
  error: {
    api: {
      noKey: string;
      invalidKey: string;
      invalidKeyDetail: string;
      connectionFailed: string;
      quotaExceeded: string;
      rateLimited: string;
      unauthorized: string;
    };
    audio: {
      micPermission: string;
      micNotFound: string;
      micInitFailed: string;
      recordingFailed: string;
      audioContextFailed: string;
    };
    transcription: {
      failed: string;
      emptyResult: string;
      serviceInitFailed: string;
    };
    file: {
      createFailed: string;
      notFound: string;
      wasmLoadFailed: string;
    };
    general: {
      unknown: string;
      network: string;
      timeout: string;
      error: string;
      warning: string;
      fatal: string;
      default: string;
    };
  };
  status: {
    idle: string;
    memoCleared: string;
    clipboardCopied: string;
    noteInserted: string;
    noteAppended: string;
    cleanupInProgress: string;
    cleanupCompleted: string;
    draftRestored: string;
    recording: {
      preparing: string;
      micInit: string;
      recording: string;
      stopped: string;
      cancelled: string;
      vadSpeech: string;
      vadSilence: string;
    };
    processing: {
      transcribing: string;
      correcting: string;
      completed: string;
      waiting: string;
    };
    transcription: {
      vadAutoStopped: string;
      maxDurationReached: string;
      audioTooShort: string;
      noAudioDetected: string;
    };
    warning: {
      noTextToClear: string;
      noTextToCopy: string;
      noTextToCleanup: string;
      noTextToInsert: string;
      clearConfirm: string;
    };
    error: string;
  };
  notification: {
    success: {
      copied: string;
      inserted: string;
      cleared: string;
      cleanupDone: string;
      newNoteCreated: string;
      apiKeyValid: string;
      dictionaryExported: string;
      dictionaryImported: string;
    };
    warning: {
      noTextToCopy: string;
      noTextToInsert: string;
      noTextToClear: string;
      noTextToCleanup: string;
      enterApiKey: string;
      serviceInitFailed: string;
      audioTooShort: string;
      noAudioDetected: string;
      vadMigration: string;
      vadFailed: string;
    };
    error: {
      clipboardFailed: string;
      apiKeyInvalid: string;
      testError: string;
      cleanupFailed: string;
      dictionaryParseFailed: string;
      dictionaryImportFailed: string;
      noDictionaryData: string;
      dictionaryExportFailed: string;
    };
  };
  ui: {
    help: {
      dictionaryFromComma: string;
    };
    commands: {
      openView: string;
    };
    buttons: {
      recordStart: string;
      recordStop: string;
      recordPushToTalk: string;
      recordStopPushToTalk: string;
      recordPreparing: string;
      cleanup: string;
      copy: string;
      insert: string;
      insertAtCursor: string;
      append: string;
      clear: string;
      cancel: string;
      connectionTest: string;
      testing: string;
      testSuccess: string;
      testFailed: string;
      reset: string;
      export: string;
      import: string;
    };
    placeholders: {
      textarea: string;
      apiKey: string;
      language: string;
    };
    titles: {
      main: string;
      settings: string;
    };
    settings: {
      apiKey: string;
      apiKeyDesc: string;
      lineBreak: string;
      lineBreakDesc: string;
      dictionaryCorrection: string;
      dictionaryCorrectionDesc: string;
      maxRecordingDuration: string;
      maxRecordingDurationDesc: string;
      pluginLanguage: string;
      pluginLanguageDesc: string;
      // Advanced settings
      languageLinking: string;
      languageLinkingDesc: string;
      advancedTranscriptionLanguage: string;
      advancedTranscriptionLanguageDesc: string;
      customDictionary: string;
      customDictionaryDesc: string;
      dictionaryDefinite: string;
      dictionaryImportExport: string;
      dictionaryImportExportDesc: string;
      vadMode: string;
      vadModeDesc: string;
      silenceValue: string;
      silenceOff: string;
    };
    options: {
      languageAuto: string;
      languageJa: string;
      languageEn: string;
      languageZh: string;
      languageKo: string;
    };
    tooltips: {
      copy: string;
      insert: string;
      insertAtCursor: string;
      append: string;
      clear: string;
      settingsButton: string;
    };
    units: {
      seconds: string;
      minutes: string;
    };
    labels: {
      from: string;
      fromMultiple: string;
      to: string;      context: string;
    };
  };
};

/** Resolve nested translations using dot-separated keys. */
export type TranslationKey = string;

export interface I18nService {
  getCurrentLocale(): Locale;

  setLocale(locale: Locale): void;

  t(key: TranslationKey, params?: Record<string, string | number>): string;

  getAvailableLocales(): readonly Locale[];

  onLocaleChange(callback: (locale: Locale) => void): void;

  offLocaleChange(callback: (locale: Locale) => void): void;
}

export type TranslateFunction = (key: TranslationKey, params?: Record<string, string | number>) => string;
