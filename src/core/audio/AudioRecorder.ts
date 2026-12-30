import { VADProcessor } from './VADProcessor';
import { AudioVisualizer, SimpleAudioLevelIndicator } from './AudioVisualizer';
import { AudioRecorderOptions } from '../../interfaces';
import { TranscriptionError, TranscriptionErrorType } from '../../errors';
import { createAudioWorkletBlobURL, revokeAudioWorkletBlobURL } from './AudioWorkletSource';
import { AUDIO_CONSTANTS, DEFAULT_AUDIO_SETTINGS, DEFAULT_VAD_SETTINGS } from '../../config';
import { Disposable } from '../../interfaces';
import { Logger } from '../../utils';
import { createServiceLogger } from '../../services';
import { WindowWithWebkitAudio } from '../../types';

type AudioProcessorMessage =
    | {
        type: 'audio';
        data: Float32Array;
    }
    | {
        type: 'log';
        message: string;
    };

export class AudioRecorder extends Disposable {
    private mediaRecorder: MediaRecorder | null = null;
    private audioContext: AudioContext | null = null;
    private analyserNode: AnalyserNode | null = null;
    private processingAnalyserNode: AnalyserNode | null = null;
    private sourceNode: MediaStreamAudioSourceNode | null = null;
    private gainNode: GainNode | null = null;
    private highPassFilter: BiquadFilterNode | null = null; // 80Hz HPF
    private lowPassFilter: BiquadFilterNode | null = null; // 7.6kHz LPF
    private workletNode: AudioWorkletNode | null = null;
    private vadProcessor: VADProcessor | null = null;
    private visualizer: AudioVisualizer | SimpleAudioLevelIndicator | null = null;
    private chunks: Blob[] = [];
    private isRecording: boolean = false;
    private stream: MediaStream | null = null;
    private options: AudioRecorderOptions;
    private stopping?: Promise<Blob | null>;
    private stopped = false;
    private cancelStop?: () => void;
    private sampleRate: number = AUDIO_CONSTANTS.SAMPLE_RATE;
    private analyserFrameRequest: number | null = null;
    private analyserDataBuffer: Float32Array | null = null;
    private workletReady: boolean = false;
    private readonly onProcessorError = (): void => {
        if (this.isRecording && this.options.useVAD) this.options.onFailure();
    };
    private workletBlobURL: string | null = null;
    private microphoneReady: boolean = false;
    private audioDataReceived: boolean = false;
    private logger: Logger | null = null;
    private maxRecordingTimer: number | null = null;
    private isStarting: boolean = false;

    constructor(options: AudioRecorderOptions) {
        super();
        this.options = options;

        try {
            this.logger = createServiceLogger('AudioRecorder');
        } catch {
            this.logger = null;
        }

        if (options.useVAD) {
            this.vadProcessor = new VADProcessor(options);
        }
    }

    async initialize(): Promise<void> {
        this.throwIfDisposed();

        if (this.audioContext && this.audioContext.state !== 'closed') {
            if (!this.visualizer && this.options.visualizerContainer) {
                this.visualizer = this.options.useSimpleVisualizer
                    ? new SimpleAudioLevelIndicator(this.options.visualizerContainer)
                    : new AudioVisualizer(this.options.visualizerContainer);
            }
            return;
        }

        if (this.options.useVAD && this.vadProcessor) {
            await this.vadProcessor.initialize();
            this.throwIfDisposed();
        }

        // Create audio context with configured sample rate and low latency hint
        const WindowWithWebkit = window as WindowWithWebkitAudio;
        const AudioContextConstructor = window.AudioContext || WindowWithWebkit.webkitAudioContext;

        if (!AudioContextConstructor) {
            throw new TranscriptionError(
                TranscriptionErrorType.AUDIO_INITIALIZATION_FAILED,
                'AudioContext is not supported in this browser'
            );
        }

        this.audioContext = new AudioContextConstructor({
            sampleRate: AUDIO_CONSTANTS.SAMPLE_RATE,
            latencyHint: AUDIO_CONSTANTS.LATENCY_HINT // Low latency mode for faster initialization
        });
        this.sampleRate = this.audioContext.sampleRate;
        this.audioContext.onstatechange = () => {
            if (this.isRecording) this.vadProcessor?.resetContinuity();
        };

        // Try to use AudioWorklet with blob URL
        if (this.audioContext.audioWorklet) {
            try {
                // Create blob URL for AudioWorklet
                this.workletBlobURL = createAudioWorkletBlobURL();
                await this.audioContext.audioWorklet.addModule(this.workletBlobURL);
                this.workletReady = true;
                this.logger?.info('AudioWorklet initialized successfully using blob URL');
            } catch {
                this.logger?.info('AudioWorklet not available, using analyser fallback');
                this.workletReady = false;
                // Clean up blob URL if it was created
                if (this.workletBlobURL) {
                    revokeAudioWorkletBlobURL(this.workletBlobURL);
                    this.workletBlobURL = null;
                }
            }
        } else {
            // AudioWorklet not supported
            this.workletReady = false;
        }

        this.throwIfDisposed();
        // Create visualizer if container provided
        if (this.options.visualizerContainer) {
            if (this.options.useSimpleVisualizer) {
                this.visualizer = new SimpleAudioLevelIndicator(this.options.visualizerContainer);
            } else {
                this.visualizer = new AudioVisualizer(this.options.visualizerContainer);
            }
        }

    }

    async startRecording(): Promise<void> {
        this.throwIfDisposed();
        if (this.isRecording || this.isStarting) {
            return;
        }
        this.isStarting = true;

        try {
            if (!this.audioContext || this.audioContext.state === 'closed') {
                await this.initialize();
            }
            const audioContext = this.audioContext;
            if (!audioContext) {
                throw new TranscriptionError(
                    TranscriptionErrorType.AUDIO_INITIALIZATION_FAILED,
                    'Audio context is not initialized'
                );
            }
            if (audioContext.state === 'suspended') {
                await audioContext.resume();
            }

            this.throwIfDisposed();
            // Log recording session start
            this.logger?.info('Starting recording session', {
                sampleRate: AUDIO_CONSTANTS.SAMPLE_RATE,
                channelCount: DEFAULT_AUDIO_SETTINGS.channelCount,
                maxDuration: this.options.maxRecordingSeconds || AUDIO_CONSTANTS.MAX_RECORDING_SECONDS,
                vadEnabled: this.options.useVAD !== false,
                vadMode: this.options.useVAD !== false ? (this.options.vadMode ?? DEFAULT_VAD_SETTINGS.mode) : DEFAULT_VAD_SETTINGS.mode
            });

            // Notify initialization started
            if (this.options.onMicrophoneStatusChange) {
                this.options.onMicrophoneStatusChange('initializing');
            }

            // Get microphone access with optimized settings for transcription
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    sampleRate: AUDIO_CONSTANTS.SAMPLE_RATE,     // Optimal for speech recognition
                    channelCount: DEFAULT_AUDIO_SETTINGS.channelCount,  // Mono audio
                    echoCancellation: DEFAULT_AUDIO_SETTINGS.echoCancellation,
                    noiseSuppression: DEFAULT_AUDIO_SETTINGS.noiseSuppression,
                    autoGainControl: DEFAULT_AUDIO_SETTINGS.autoGainControl
                }
            });

            if (this.isDisposed) {
                stream.getTracks().forEach(track => track.stop());
                throw new Error('Cancelled microphone request');
            }
            this.stream = stream;
            // Monitor stream tracks for mute state
            const audioTrack = this.stream.getAudioTracks()[0];
            if (audioTrack) {
                // Check if track is initially muted (Windows often starts muted)
                if (audioTrack.muted) {
                    this.logger?.warn('Microphone track is muted, waiting for unmute...');
                }

                // Listen for mute state changes
                audioTrack.addEventListener('mute', () => {
                    this.logger?.debug('Microphone muted');
                    this.microphoneReady = false;
                    if (this.isRecording) this.options.onFailure();
                });

                audioTrack.addEventListener('unmute', () => {
                    this.logger?.debug('Microphone unmuted');
                    if (!this.microphoneReady && this.audioDataReceived) {
                        this.microphoneReady = true;
                        if (this.options.onMicrophoneStatusChange) {
                            this.options.onMicrophoneStatusChange('ready');
                        }
                    }
                });
            }

            // Setup audio processing chain with filters
            if (!audioContext) {
                throw new TranscriptionError(
                    TranscriptionErrorType.AUDIO_INITIALIZATION_FAILED,
                    'Audio context is not initialized'
                );
            }
            this.sourceNode = audioContext.createMediaStreamSource(this.stream);
            const gainNode = audioContext.createGain();
            this.gainNode = gainNode;
            gainNode.gain.value = DEFAULT_AUDIO_SETTINGS.gain;

            // Create BiquadFilters for band-limiting
            const highPassFilter = audioContext.createBiquadFilter();
            this.highPassFilter = highPassFilter;
            highPassFilter.type = 'highpass';
            highPassFilter.frequency.value = AUDIO_CONSTANTS.FILTERS.HIGH_PASS_FREQ;

            const lowPassFilter = audioContext.createBiquadFilter();
            this.lowPassFilter = lowPassFilter;
            lowPassFilter.type = 'lowpass';
            lowPassFilter.frequency.value = AUDIO_CONSTANTS.FILTERS.LOW_PASS_FREQ;

            const analyserNode = audioContext.createAnalyser();
            this.analyserNode = analyserNode;

            const processingAnalyserNode = audioContext.createAnalyser();
            processingAnalyserNode.fftSize = AUDIO_CONSTANTS.BUFFER_SIZE;
            this.processingAnalyserNode = processingAnalyserNode;

            // Connect: source -> gain -> HPF -> LPF -> analyser
            this.sourceNode.connect(gainNode);
            gainNode.connect(highPassFilter);
            highPassFilter.connect(lowPassFilter);
            lowPassFilter.connect(analyserNode);
            lowPassFilter.connect(processingAnalyserNode);

            // Connect visualizer
            if (this.visualizer) {
                this.visualizer.connect(this.analyserNode);
                this.visualizer.start();
            }

            // Setup MediaRecorder
            this.mediaRecorder = new MediaRecorder(this.stream, {
                mimeType: AUDIO_CONSTANTS.WEBM_CODEC
            });

            this.chunks = [];
            this.isRecording = true;

            // Set up maximum recording time limit
            const maxSeconds = this.options.maxRecordingSeconds || AUDIO_CONSTANTS.MAX_RECORDING_SECONDS;
            this.maxRecordingTimer = window.setTimeout(() => {
                this.requestAutoStop('max-duration');
            }, maxSeconds * 1000);

            this.mediaRecorder.onerror = () => this.options.onFailure();
            this.mediaRecorder.onstop = () => {
                this.stopped = true;
                if (this.isRecording) this.options.onFailure();
            };
            audioTrack?.addEventListener('ended', () => {
                if (this.isRecording) this.options.onFailure();
            });
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.chunks.push(event.data);
                }
            };

            this.mediaRecorder.start(AUDIO_CONSTANTS.RECORDER_TIMESLICE); // Collect data at configured interval

            // Start continuous audio processing for VAD
            this.startContinuousProcessing();

            this.logger?.debug('Recording started successfully', {
                mimeType: AUDIO_CONSTANTS.WEBM_CODEC,
                timeslice: AUDIO_CONSTANTS.RECORDER_TIMESLICE
            });

        } catch (error) {
            this.dispose();
            throw error;
        } finally {
            this.isStarting = false;
        }
    }

    private startContinuousProcessing(): void {
        if (!this.audioContext || !this.sourceNode) return;
        const lowPassFilter = this.lowPassFilter;
        if (!lowPassFilter) {
            this.logger?.warn('Low-pass filter not initialized; skipping continuous processing setup');
            return;
        }

        this.stopAnalyserProcessing();

        if (this.workletReady) {
            // Use AudioWorklet (preferred)
            try {
                this.workletNode = new AudioWorkletNode(this.audioContext, 'audio-processor-worklet', {
                    numberOfInputs: 1,
                    numberOfOutputs: 1,
                    channelCount: 1
                });

                this.workletNode.addEventListener('processorerror', this.onProcessorError);

                // Configure worklet
                this.workletNode.port.postMessage({
                    type: 'configure',
                    bufferSize: AUDIO_CONSTANTS.BUFFER_SIZE
                });

                // Start recording
                this.workletNode.port.postMessage({ type: 'start' });

                // Handle audio data from worklet
                this.workletNode.port.onmessage = (event: MessageEvent<AudioProcessorMessage>) => {
                    if (event.data.type === 'audio' && this.isRecording) {
                        try {
                            this.processAudioData(event.data.data);
                        } catch {
                            this.options.onFailure();
                        }
                    } else if (event.data.type === 'log') {
                        this.logger?.debug(event.data.message);
                    }
                };

                // Connect nodes: lowPassFilter (end of chain) -> worklet
                lowPassFilter.connect(this.workletNode);
                this.workletNode.connect(this.audioContext.destination);
            } catch (error) {
                this.logger?.warn('Failed to use AudioWorklet, falling back to analyser-based processing', error);
                this.workletReady = false;
                this.startAnalyserProcessing();
            }
        } else {
            // Fallback to analyser polling
            this.startAnalyserProcessing();
        }
    }

    private startAnalyserProcessing(): void {
        const analyser = this.processingAnalyserNode;
        if (!analyser) {
            this.logger?.warn('Processing analyser not initialized; cannot start analyser-based audio processing');
            return;
        }

        this.stopAnalyserProcessing();

        if (!this.analyserDataBuffer || this.analyserDataBuffer.length !== analyser.fftSize) {
            this.analyserDataBuffer = new Float32Array(analyser.fftSize);
        }

        let lastSample = Math.floor((this.audioContext?.currentTime ?? 0) * this.sampleRate);
        const processFrame = (): void => {
            if (!this.isRecording || !this.processingAnalyserNode || !this.analyserDataBuffer) {
                this.analyserFrameRequest = null;
                return;
            }

            const analyserBuffer = this.analyserDataBuffer as Float32Array<ArrayBuffer>;
            this.processingAnalyserNode.getFloatTimeDomainData(analyserBuffer);

            // Analyser windows overlap. Only consume samples that have arrived since the last tick.
            const current = Math.floor((this.audioContext?.currentTime ?? 0) * this.sampleRate);
            const elapsed = current - lastSample;
            if (elapsed > analyserBuffer.length || elapsed < 0) this.vadProcessor?.resetContinuity();
            const fresh = Math.min(analyserBuffer.length, elapsed);
            lastSample = current;
            try {
                if (fresh > 0) this.processAudioData(analyserBuffer.subarray(analyserBuffer.length - fresh));
            } catch {
                this.options.onFailure();
                return;
            }

            this.analyserFrameRequest = window.requestAnimationFrame(processFrame);
        };

        this.analyserFrameRequest = window.requestAnimationFrame(processFrame);
    }

    private stopAnalyserProcessing(): void {
        if (this.analyserFrameRequest !== null) {
            window.cancelAnimationFrame(this.analyserFrameRequest);
            this.analyserFrameRequest = null;
        }
        this.analyserDataBuffer = null;
    }

    private processAudioData(audioData: Float32Array): void {
        // Early return if not recording to prevent unnecessary processing
        if (!this.isRecording) {
            return;
        }

        // Check for actual audio data to confirm microphone is working
        const audioLevel = Math.max(...audioData.map(Math.abs));

        // If we haven't marked microphone as ready yet, check for non-zero audio data
        if (!this.microphoneReady && audioLevel > AUDIO_CONSTANTS.MIC_DETECTION_THRESHOLD) {
            this.audioDataReceived = true;
            const audioTrack = this.stream?.getAudioTracks()[0];

            // Check if track is not muted and we have actual audio data
            if (audioTrack && !audioTrack.muted) {
                this.microphoneReady = true;
                this.logger?.info('Microphone is now ready - audio data detected');
                if (this.options.onMicrophoneStatusChange) {
                    this.options.onMicrophoneStatusChange('ready');
                }
            }
        }
        if (this.options.useVAD && this.vadProcessor) {
            const result = this.vadProcessor.process(audioData, this.sampleRate, this.options.autoStopSilenceDuration);
            if (result === 'stop') this.requestAutoStop('vad-auto');
            else if (result) {
                this.visualizer?.setVADStatus(result);
                this.options.onVADStatusChange(result);
            }
        }

    }

    private requestAutoStop(reason: 'max-duration' | 'vad-auto'): void {
        if (!this.isRecording) return;
        const track = this.stream?.getAudioTracks()[0];
        if (!track || track.muted || track.readyState !== 'live') {
            this.options.onFailure();
            return;
        }
        this.options.onAutoStop(reason);
    }

    recoverAudio(): Blob {
        return new Blob(this.chunks, { type: 'audio/webm' });
    }

    stopRecording(): Promise<Blob | null> {
        if (this.stopping) return this.stopping;
        const recorder = this.mediaRecorder;
        if (!this.isRecording || !recorder || this.isDisposed) return Promise.resolve(null);
        this.isRecording = false;
        this.stopping = new Promise<Blob | null>((resolve, reject) => {
            // Inactive can precede the last dataavailable event. Allow it to drain.
            const timer = window.setTimeout(() => reject(new Error('Recorder did not stop')),
                recorder.state === 'inactive' ? 500 : 5000);
            this.cancelStop = () => {
                window.clearTimeout(timer);
                resolve(null);
            };
            recorder.onstop = () => {
                window.clearTimeout(timer);
                resolve(this.recoverAudio());
            };
            // An error can be followed by a final dataavailable and stop event.
            recorder.onerror = () => this.options.onFailure();
            try {
                if (this.stopped) {
                    window.clearTimeout(timer);
                    resolve(this.recoverAudio());
                } else if (recorder.state !== 'inactive') {
                    recorder.stop();
                }
            } catch (error) {
                window.clearTimeout(timer);
                reject(error instanceof Error ? error : new Error("Recorder failed"));
            } finally {
                this.stream?.getTracks().forEach(track => track.stop());
                this.stream = null;
            }
        });
        return this.stopping;
    }

    private cleanup(): void {
        this.isRecording = false;
        this.cancelStop?.();
        this.cancelStop = undefined;
        if (this.mediaRecorder) {
            this.mediaRecorder.ondataavailable = null;
            this.mediaRecorder.onerror = null;
            this.mediaRecorder.onstop = null;
            try {
                if (this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
            } catch {
                // The input track may have ended while disposing the recorder.
            }
            this.mediaRecorder = null;
        }
        if (this.maxRecordingTimer) {
            window.clearTimeout(this.maxRecordingTimer);
            this.maxRecordingTimer = null;
        }

        if (this.workletNode) {
            // Clear event handlers first
            if (this.workletNode.port) {
                this.workletNode.port.onmessage = null;
            }
            this.workletNode.removeEventListener('processorerror', this.onProcessorError);
            this.workletNode.port.postMessage({ type: 'stop' });
            this.workletNode.disconnect();
            this.workletNode = null;
        }

        this.stopAnalyserProcessing();

        if (this.visualizer) {
            this.visualizer.stop();
        }

        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        if (this.sourceNode) {
            this.sourceNode.disconnect();
            this.sourceNode = null;
        }

        if (this.gainNode) {
            this.gainNode.disconnect();
            this.gainNode = null;
        }

        if (this.highPassFilter) {
            this.highPassFilter.disconnect();
            this.highPassFilter = null;
        }

        if (this.lowPassFilter) {
            this.lowPassFilter.disconnect();
            this.lowPassFilter = null;
        }

        if (this.analyserNode) {
            this.analyserNode.disconnect();
            this.analyserNode = null;
        }

        if (this.processingAnalyserNode) {
            this.processingAnalyserNode.disconnect();
            this.processingAnalyserNode = null;
        }

        this.chunks = [];
        this.microphoneReady = false;
        this.audioDataReceived = false;
    }

    isActive(): boolean {
        return this.isRecording;
    }

    isMicrophoneReady(): boolean {
        return this.microphoneReady;
    }

    setAudioGain(gain: number): void {
        if (this.gainNode) {
            this.gainNode.gain.value = gain;
        }
    }

    protected onDispose(): void {
        this.cleanup();

        if (this.visualizer) {
            this.visualizer.dispose();
            this.visualizer = null;
        }

        if (this.audioContext) {
            this.audioContext.onstatechange = null;
            void this.audioContext.close().catch(error => {
                this.logger?.warn('Failed to close AudioContext cleanly', error);
            });
            this.audioContext = null;
        }

        // Clean up blob URL
        if (this.workletBlobURL) {
            revokeAudioWorkletBlobURL(this.workletBlobURL);
            this.workletBlobURL = null;
        }

        if (this.vadProcessor) {
            this.vadProcessor.dispose();
            this.vadProcessor = null;
        }

    }

    /** @deprecated Use dispose() instead. */
    destroy(): void {
        this.dispose();
    }
}
