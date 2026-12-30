interface BaseAudioRecorderOptions {
    onAutoStop: (reason: 'max-duration' | 'vad-auto') => void;
    onFailure: () => void;

    onMicrophoneStatusChange?: (status: 'initializing' | 'ready' | 'error') => void;

    visualizerContainer?: HTMLElement;

    useSimpleVisualizer?: boolean;

    maxRecordingSeconds?: number;
}

export interface AudioRecorderOptionsWithoutVAD extends BaseAudioRecorderOptions {
    useVAD: false;
}

export interface AudioRecorderOptionsWithVAD extends BaseAudioRecorderOptions {
    useVAD: true;

    onVADStatusChange: (status: 'speech' | 'silence') => void;

    /** Positive duration of continuous silence after speech, in milliseconds. */
    autoStopSilenceDuration: number;

    /** WebRTC aggressiveness from 0 (least restrictive) to 3 (most restrictive). */
    vadMode?: 0 | 1 | 2 | 3;

    /** Minimum speech duration in milliseconds. */
    minSpeechDuration?: number;

    energyThreshold?: number;

    /** Minimum silence duration in milliseconds. */
    minSilenceDuration?: number;
}

export type AudioRecorderOptions = AudioRecorderOptionsWithoutVAD | AudioRecorderOptionsWithVAD;

export interface IAudioProcessor {
    initialize(): Promise<void>;
    process(data: Float32Array): Promise<ProcessedAudio>;
    destroy(): void;
}

export interface ProcessedAudio {
    data: Float32Array;
    isSpeech: boolean;
    timestamp: number;
}

export interface IAudioVisualizer {
    initialize(audioContext: AudioContext, source: MediaStreamAudioSourceNode): void;
    updateVADStatus(isActive: boolean): void;
    destroy(): void;
}

export interface IVADProcessor {
    initialize(sampleRate: number): Promise<void>;
    process(audioData: Float32Array): Promise<boolean>;
    destroy(): void;
}
