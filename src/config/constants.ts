export const AUDIO_CONSTANTS = {
    /** WebRTC VAD input sample rate in Hz. */
    SAMPLE_RATE: 16000,

    BUFFER_SIZE: 4096,

    MAX_RECORDING_SECONDS: 300,

    DEFAULT_RING_BUFFER_SECONDS: 300,

    LATENCY_HINT: 'interactive' as const,

    DEFAULT_GAIN: 1.0,

    /** Band-pass cutoff frequencies in Hz. */
    FILTERS: {
        HIGH_PASS_FREQ: 80,
        LOW_PASS_FREQ: 7600
    },

    MIC_DETECTION_THRESHOLD: 0.0001,

    WEBM_CODEC: 'audio/webm;codecs=opus',

    /** MediaRecorder timeslice in milliseconds. */
    RECORDER_TIMESLICE: 100
} as const;

export const VAD_CONSTANTS = {
    /** One 30 ms frame at 16 kHz. */
    FRAME_SIZE: 480,

    /** WebRTC VAD input sample rate in Hz. */
    SAMPLE_RATE: 16000,

    SILENCE_MIN_MS: 0,
    SILENCE_MAX_MS: 30000,
    SILENCE_STEP_MS: 500
} as const;

export function isSilenceDuration(value: unknown): value is number {
    return typeof value === 'number' && value >= VAD_CONSTANTS.SILENCE_MIN_MS &&
        value <= VAD_CONSTANTS.SILENCE_MAX_MS && value % VAD_CONSTANTS.SILENCE_STEP_MS === 0;
}

export const VISUALIZATION_CONSTANTS = {
    CANVAS: {
        WIDTH: 200,
        HEIGHT: 60
    },

    MAX_HISTORY_LENGTH: 300,

    FFT_SIZE: 2048,

    SIMPLE_FFT_SIZE: 256,

    RELEVANT_BINS: 50,

    LEVEL_SCALING: 128,

    DEFAULT_VAD_THRESHOLD: 0.02
} as const;

export const API_CONSTANTS = {

    ENDPOINTS: {
        TRANSCRIPTION: 'https://api.openai.com/v1/audio/transcriptions'
    },

} as const;

export const FILE_CONSTANTS = {

    PLUGIN_ID: 'voice-input'
} as const;

export const DICTIONARY_CONSTANTS = {
    MAX_DEFINITE_CORRECTIONS: 200,

    MAX_CONTEXTUAL_CORRECTIONS: 150,

    CATEGORIES: [
        'noun',
        'person',
        'place',
        'org',
        'proper',
        'technical',
        'spoken',
        'symbol'
    ] as const,

    DEFAULT_CATEGORY: 'noun'
} as const;

export const UI_CONSTANTS = {
    RECORDING_SECONDS_MIN: 30,
    RECORDING_SECONDS_MAX: 600,
    RECORDING_SECONDS_STEP: 30,

    /** Hold time in milliseconds before push-to-talk starts. */
    PUSH_TO_TALK_THRESHOLD: 300,

    PUSH_TO_TALK_RESET_DELAY: 100,

    FEEDBACK_DELAY: 3000,

    RECORD_BUTTON: {
        PADDING: '32px 20px',
        FONT_SIZE: '20px',
        MIN_HEIGHT: '80px'
    },

    TEXTAREA_MIN_HEIGHT: '200px',

    ANIMATION: {
        PULSE_DURATION: '1.5s'
    }
} as const;

export type AudioConstants = typeof AUDIO_CONSTANTS;
export type VADConstants = typeof VAD_CONSTANTS;
export type VisualizationConstants = typeof VISUALIZATION_CONSTANTS;
export type APIConstants = typeof API_CONSTANTS;
export type FileConstants = typeof FILE_CONSTANTS;
export type UIConstants = typeof UI_CONSTANTS;
