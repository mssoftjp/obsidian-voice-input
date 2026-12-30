import createFvadModule from '@echogarden/fvad-wasm';
import { VAD_CONSTANTS, DEFAULT_VAD_SETTINGS } from '../../config';
import { Disposable } from '../../interfaces';
import { FvadModule } from '../../types';
import { createServiceLogger } from '../../services';
import { Logger } from '../../utils';

export interface VADProcessorOptions {
    vadMode?: 0 | 1 | 2 | 3;
    minSpeechDuration?: number;
    minSilenceDuration?: number;
}

export class VadInitializationError extends Error {}

export class VADProcessor extends Disposable {
    private fvadModule: FvadModule | null = null;
    private vadInstance: number | null = null;
    private bufferPtr: number | null = null;
    private readonly frameSize: number = VAD_CONSTANTS.FRAME_SIZE; // 30ms at 16kHz (WebRTC VAD requirement)
    private readonly sampleRate: number = VAD_CONSTANTS.SAMPLE_RATE; // WebRTC VAD requires 16kHz
    private logger: Logger;

    private readonly vadMode: 0 | 1 | 2 | 3;
    private readonly minSpeechDuration: number; // ms
    private readonly minSilenceDuration: number; // ms
    private frame = new Int16Array(this.frameSize);
    private offset = 0;
    private phase = 0;
    private speechSamples = 0;
    private quietSamples = 0;
    private speaking = false;

    constructor(options: VADProcessorOptions = {}) {
        super();
        this.logger = createServiceLogger('VADProcessor');
        this.vadMode = options.vadMode ?? DEFAULT_VAD_SETTINGS.mode;
        this.minSpeechDuration = options.minSpeechDuration ?? DEFAULT_VAD_SETTINGS.minSpeechDuration;
        this.minSilenceDuration = options.minSilenceDuration ?? DEFAULT_VAD_SETTINGS.minSilenceDuration;
    }

    async initialize(): Promise<void> {
        this.throwIfDisposed();

        try {
            // esbuild embeds these bytes in main.js. Decode only when auto-stop is on.
            const { default: wasmBinary } = await import('@echogarden/fvad-wasm/fvad.wasm');
            this.throwIfDisposed();
            const module = await createFvadModule({
                // Avoid resolving import.meta.url in Obsidian's CommonJS bundle.
                locateFile: name => name,
                wasmBinary
            });
            this.throwIfDisposed();
            this.fvadModule = module;
            this.createAndConfigureVAD();
        } catch (error) {
            if (this.isDisposed) throw error;
            this.logger.error('WebRTC VAD initialization error', error);
            this.dispose();
            throw new VadInitializationError('Cannot start automatic silence detection');
        }
    }

    private createAndConfigureVAD(): void {
        if (!this.fvadModule) {
            throw new Error('fvad module not initialized');
        }

        this.vadInstance = this.fvadModule._fvad_new();
        if (!this.vadInstance) {
            throw new Error('Failed to create VAD instance');
        }
        this.logger.debug('VAD instance created');

        const sampleRateResult = this.fvadModule._fvad_set_sample_rate(this.vadInstance, this.sampleRate);
        if (sampleRateResult !== 0) {
            throw new Error('Failed to set sample rate');
        }

        const modeResult = this.fvadModule._fvad_set_mode(this.vadInstance, this.vadMode);
        if (modeResult !== 0) {
            throw new Error(`Failed to set VAD mode: ${this.vadMode}`);
        }

        this.bufferPtr = this.fvadModule._malloc(this.frameSize * 2); // 2 bytes per sample (Int16)
        if (!this.bufferPtr) {
            throw new Error('Failed to allocate buffer');
        }
    }

    // A gap may contain speech. Keep the detector armed but do not combine
    // silence or partial frames from opposite sides of the gap.
    resetContinuity(): void {
        this.offset = 0;
        this.phase = 0;
        this.speechSamples = 0;
        this.quietSamples = 0;
    }

    // Keep the resampling phase, partial 30 ms frame and speech history across worklet blocks.
    process(samples: Float32Array, inputRate: number, timeoutMs: number): 'speech' | 'silence' | 'stop' | null {
        this.throwIfDisposed();
        const module = this.fvadModule;
        if (!module || !this.vadInstance || !this.bufferPtr || inputRate <= 0) throw new Error('Invalid VAD state');
        const frameMs = 1000 * this.frameSize / this.sampleRate;
        let state: 'speech' | 'silence' | 'stop' | null = null;
        for (const value of samples) {
            this.phase += this.sampleRate;
            while (this.phase >= inputRate) {
                this.phase -= inputRate;
                this.frame[this.offset++] = Math.max(-32768, Math.min(32767, value * 32768));
                if (this.offset !== this.frameSize) continue;
                this.offset = 0;
                new Int16Array(module.HEAP16.buffer, this.bufferPtr, this.frameSize).set(this.frame);
                const result = module._fvad_process(this.vadInstance, this.bufferPtr, this.frameSize);
                if (result < 0) throw new Error('Invalid VAD frame');
                if (result === 1) {
                    this.quietSamples = 0;
                    this.speechSamples++;
                    if (this.speechSamples * frameMs >= this.minSpeechDuration) this.speaking = true;
                    if (this.speaking) state = 'speech';
                } else {
                    this.speechSamples = 0;
                    if (!this.speaking) continue;
                    const quiet = ++this.quietSamples * frameMs;
                    if (timeoutMs > 0 && quiet >= timeoutMs) return 'stop';
                    if (quiet >= this.minSilenceDuration) state = 'silence';
                }
            }
        }
        return state;
    }

    protected onDispose(): void {
        if (this.fvadModule) {
            if (this.bufferPtr !== null) {
                this.fvadModule._free(this.bufferPtr);
                this.bufferPtr = null;
            }

            if (this.vadInstance !== null) {
                this.fvadModule._fvad_free(this.vadInstance);
                this.vadInstance = null;
            }

            this.fvadModule = null;
        }
    }
}
