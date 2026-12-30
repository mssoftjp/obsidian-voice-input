import { Platform } from 'obsidian';
import { getLogger, Logger } from '../utils';

const PREFIX = 'SAFE_V1::';
const LEGACY_XOR = 'XOR_V1::';
const LEGACY_PLAIN = 'PLAIN::';
const FIXED_KEY = 'voice-input-obsidian-2025';

interface ElectronSafeStorage {
    isEncryptionAvailable(): boolean;
    getSelectedStorageBackend?(): string;
    encryptString(plainText: string): Buffer;
    decryptString(encrypted: Buffer): string;
}

interface ElectronRemote {
    safeStorage?: ElectronSafeStorage;
}

interface ElectronRenderer {
    safeStorage?: ElectronSafeStorage;
    remote?: ElectronRemote;
}

interface ElectronWindow extends Window {
    require?: (moduleName: string) => ElectronRenderer;
    electron?: ElectronRenderer;
}

interface ElectronGlobal {
    electron?: ElectronRenderer;
}

const isElectronWindow = (win: Window): win is ElectronWindow => {
    return 'require' in win && typeof (win as ElectronWindow).require === 'function';
};

const resolveElectronRenderer = (): ElectronRenderer | null => {
    if (isElectronWindow(window)) {
        const electronWindow = window as ElectronWindow;
        const requireFn = electronWindow.require;
        if (typeof requireFn === 'function') {
            return requireFn('electron') ?? null;
        }
        if (electronWindow.electron) {
            return electronWindow.electron ?? null;
        }
    }
    const windowElectron = (window as ElectronWindow).electron;
    if (windowElectron) {
        return windowElectron ?? null;
    }
    return (window as ElectronGlobal).electron ?? null;
};

export class SafeStorageService {
    private static safeStorage: ElectronSafeStorage | null = null;
    private static logger: Logger = getLogger('SafeStorageService');

    private static getSafeStorage() {
        if (!this.safeStorage) {
            try {
                if (Platform.isMobileApp) {
                    this.logger.debug('Running on mobile, safeStorage not available');
                    return null;
                }

                this.logger.debug('Checking for Electron environment');
                this.logger.debug(`window.require exists: ${String('require' in window)}`);
                this.logger.debug(`window.require is function: ${String(typeof (window as ElectronWindow).require === 'function')}`);

                const electron = resolveElectronRenderer();

                if (!electron) {
                    this.logger.debug('Electron renderer not available');
                } else {
                    this.logger.debug(`Electron object exists: ${String(!!electron)}`);
                    this.logger.debug(`Electron.remote exists: ${String(!!electron?.remote)}`);
                    this.logger.debug(`Electron.safeStorage exists: ${String(!!electron?.safeStorage)}`);
                    this.logger.debug(`Electron.remote.safeStorage exists: ${String(!!electron?.remote?.safeStorage)}`);

                    this.safeStorage = electron?.remote?.safeStorage || electron?.safeStorage || null;
                }

                this.logger.debug(`SafeStorage initialized: ${String(!!this.safeStorage)}`);
            } catch (e) {
                this.logger.error('Error during safeStorage initialization', e instanceof Error ? e : new Error(String(e)));
            }
        }
        return this.safeStorage;
    }

    static encryptForStore(apiKey: string): string {
        if (!apiKey) {
            return '';
        }

        // Trim the API key before storing
        const trimmedKey = apiKey.trim();
        if (!trimmedKey) {
            return '';
        }

        const storage = this.getSafeStorage();
        try {
            if (storage?.isEncryptionAvailable() && storage.getSelectedStorageBackend?.() !== 'basic_text') {
                return PREFIX + storage.encryptString(trimmedKey).toString('base64');
            }
        } catch {
            this.logger.warn('OS encryption unavailable');
        }
        return '';
    }

    static decryptFromStore(stored: string): string {
        if (!stored) {
            return '';
        }

        this.logger.debug('Decrypting stored API key');

        if (stored.startsWith(PREFIX)) {
            const safeStorage = this.getSafeStorage();
            if (safeStorage?.decryptString) {
                const b64 = stored.slice(PREFIX.length);
                try {
                    const decrypted = safeStorage.decryptString(Buffer.from(b64, 'base64'));
                    this.logger.debug('API key decrypted using SafeStorage');
                    return decrypted;
                } catch (e) {
                    this.logger.error('SafeStorage decryption failed', e instanceof Error ? e : new Error(String(e)));
                    return '';
                }
            }
        }

        if (stored.startsWith(LEGACY_XOR)) {
            const encrypted = stored.substring(LEGACY_XOR.length);
            try {
                const decrypted = this.xorDecrypt(encrypted, FIXED_KEY);
                this.logger.debug('API key decrypted using XOR fallback');
                return decrypted;
            } catch (e) {
                this.logger.error('XOR decryption failed', e instanceof Error ? e : new Error(String(e)));
                return '';
            }
        }

        if (stored.startsWith(LEGACY_PLAIN)) {
            return stored.replace(LEGACY_PLAIN, '');
        }

        if (stored.startsWith('sk-') && stored.length > 40) {
            return stored;
        }

        return '';
    }

    private static decodeBinaryString(encoded: string): string {
        return Buffer.from(encoded, 'base64').toString('latin1');
    }

    private static xorDecrypt(encoded: string, key: string): string {
        try {
            const text = this.decodeBinaryString(encoded);
            let result = '';
            for (let i = 0; i < text.length; i++) {
                result += String.fromCharCode(
                    text.charCodeAt(i) ^ key.charCodeAt(i % key.length)
                );
            }
            return result;
        } catch (e) {
            this.logger.error('XOR decryption failed', e instanceof Error ? e : new Error(String(e)));
            return '';
        }
    }
}
