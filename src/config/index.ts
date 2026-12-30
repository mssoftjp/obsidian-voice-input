import { isSilenceDuration } from './constants';
export * from './constants';
export {
    AUDIO_CONSTANTS,
    VAD_CONSTANTS,
    VISUALIZATION_CONSTANTS,
    API_CONSTANTS,
    FILE_CONSTANTS,
    UI_CONSTANTS
} from './constants';

export * from './defaults';
export {
    DEFAULT_AUDIO_SETTINGS,
    DEFAULT_VAD_SETTINGS,
    DEFAULT_TRANSCRIPTION_SETTINGS,
    DEFAULT_USER_SETTINGS
} from './defaults';

// Message constants have been migrated to i18n system
// See src/i18n/ for translations

export * from './costs';
export {
    TRANSCRIPTION_MODEL_COSTS,
    CostCalculator,
    COST_DISPLAY
} from './costs';

const mergeSettingsWithDefaults = <T extends Record<string, unknown>>(
    userSettings: Partial<T>,
    defaults: T
): T => {
    return {
        ...defaults,
        ...userSettings,
        ...Object.keys(defaults).reduce((acc, key) => {
            if (
                typeof defaults[key] === 'object' &&
                defaults[key] !== null &&
                !Array.isArray(defaults[key]) &&
                userSettings[key]
            ) {
                (acc as Record<string, unknown>)[key] = mergeSettingsWithDefaults(
                    userSettings[key] as Record<string, unknown>,
                    defaults[key] as Record<string, unknown>
                );
            }
            return acc;
        }, {} as Partial<T>)
    };
};

/** @deprecated Retained for compatibility. */
export const ConfigHelper = {
    mergeWithDefaults<T extends Record<string, unknown>>(
        userSettings: Partial<T>,
        defaults: T
    ): T {
        return mergeSettingsWithDefaults(userSettings, defaults);
    },

    validateNumber(value: number, min: number, max: number): number {
        if (isNaN(value)) {
            throw new Error('Value must be a number');
        }
        return Math.max(min, Math.min(max, value));
    },

    validateSettings(settings: Record<string, unknown>): string[] {
        const errors: string[] = [];

        if (settings.autoStopSilenceDuration !== undefined) {
            if (!isSilenceDuration(settings.autoStopSilenceDuration)) {
                errors.push('Use 0 to 30000 ms in 500 ms steps for auto-stop (0 is off)');
            }
        }

        if (settings.minSpeechDuration !== undefined) {
            const value = settings.minSpeechDuration as number;
            if (typeof value === 'number' && (value < 50 || value > 5000)) {
                errors.push('Minimum speech duration must be between 50ms and 5000ms');
            }
        }

        return errors;
    },

    loadFromEnv(envPrefix = 'VOICE_TRANSCRIPTION_'): Record<string, unknown> {
        const config: Record<string, unknown> = {};

        if (typeof process === 'undefined' || !process.env) {
            return config;
        }

        Object.keys(process.env).forEach(key => {
            if (key.startsWith(envPrefix)) {
                const configKey = key
                    .substring(envPrefix.length)
                    .toLowerCase()
                    .replace(/_/g, '.');

                let value: string | number | boolean = process.env[key] || '';

                if (value === 'true') {
                    value = true;
                } else if (value === 'false') {
                    value = false;
                } else if (!isNaN(Number(value))) {
                    value = Number(value);
                }

                const keys = configKey.split('.');
                let current: Record<string, unknown> = config;

                for (let i = 0; i < keys.length - 1; i++) {
                    if (!current[keys[i]]) {
                        current[keys[i]] = {};
                    }
                    current = current[keys[i]] as Record<string, unknown>;
                }

                current[keys[keys.length - 1]] = value;
            }
        });

        return config;
    }
} as const;
