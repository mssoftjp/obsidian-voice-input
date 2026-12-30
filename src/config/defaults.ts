export const DEFAULT_AUDIO_SETTINGS = {
    /** Silence after speech, in milliseconds. Zero disables automatic stopping. */
    autoStopSilenceDuration: 0,

    gain: 1.0,

    echoCancellation: true,

    noiseSuppression: true,

    autoGainControl: true,

    channelCount: 1
} as const;

export const DEFAULT_VAD_SETTINGS = {
    // Higher modes reject more speech. Keep the mode independent of input gain.
    mode: 2,

    /** Minimum speech duration in milliseconds. */
    minSpeechDuration: 100,

    /** Minimum silence duration in milliseconds. */
    minSilenceDuration: 1000,

    /** Padding on either side of speech in milliseconds. */
    speechPadding: 200
} as const;

export const DEFAULT_UI_SETTINGS = {
    pushToTalkEnabled: true,

    showVisualization: true,

    timestampFormat: 'YYYY-MM-DD-HH-mm-ss',

    recordButtonSize: 'large' as 'small' | 'medium' | 'large'
} as const;

export const DEFAULT_TRANSCRIPTION_SETTINGS = {
    model: 'gpt-transcribe' as const,

    enableTranscriptionCorrection: true,
    lineBreakBetweenRecordings: true
} as const;

export const DEFAULT_USER_SETTINGS = {
    openaiApiKey: '',
    enableTranscriptionCorrection: DEFAULT_TRANSCRIPTION_SETTINGS.enableTranscriptionCorrection,
    lineBreakBetweenRecordings: DEFAULT_TRANSCRIPTION_SETTINGS.lineBreakBetweenRecordings,

    autoStopSilenceDuration: DEFAULT_AUDIO_SETTINGS.autoStopSilenceDuration,
    minSpeechDuration: DEFAULT_VAD_SETTINGS.minSpeechDuration,

    transcriptionModel: DEFAULT_TRANSCRIPTION_SETTINGS.model,

    advanced: {
        audio: DEFAULT_AUDIO_SETTINGS,
        vad: DEFAULT_VAD_SETTINGS,
        ui: DEFAULT_UI_SETTINGS
    }
} as const;

export type DefaultAudioSettings = typeof DEFAULT_AUDIO_SETTINGS;
export type DefaultVADSettings = typeof DEFAULT_VAD_SETTINGS;
export type DefaultUISettings = typeof DEFAULT_UI_SETTINGS;
export type DefaultTranscriptionSettings = typeof DEFAULT_TRANSCRIPTION_SETTINGS;
export type DefaultUserSettings = typeof DEFAULT_USER_SETTINGS;
