import { Notice } from 'obsidian';
import { TranscriptionError, TranscriptionErrorType } from './TranscriptionError';
import type { IDisposable } from '../interfaces';
import { getI18n } from '../services';
import type { I18nService } from '../interfaces';
import { Logger } from '../utils';

export enum ErrorSeverity {
    FATAL = 'fatal',
    ERROR = 'error',
    WARNING = 'warning',
    INFO = 'info'
}

export interface ErrorContext {
    component: string;
    operation: string;
    metadata?: Record<string, unknown>;
    timestamp: Date;
}

export interface ErrorHandlerOptions {
    isDevelopment: boolean;
    maxErrorLogs: number;
    maxRetries: number;
    /** Initial retry delay in milliseconds. */
    retryBaseDelay: number;
}

interface ErrorLogEntry {
    error: Error;
    context: ErrorContext;
    severity: ErrorSeverity;
    timestamp: Date;
    handled: boolean;
}

export interface RetryableOperation<T> {
    operation: () => Promise<T>;
    isRetryable?: (error: Error) => boolean;
    onRetry?: (attempt: number, error: Error) => Promise<void>;
}

export class ErrorHandler implements IDisposable {
    private static instance: ErrorHandler;
    private errorLogs: ErrorLogEntry[] = [];
    private options: ErrorHandlerOptions;
    private _isDisposed = false;
    private i18n?: I18nService;
    private logger: Logger;

    private constructor(options: Partial<ErrorHandlerOptions> = {}) {
        this.options = {
            isDevelopment: false,
            maxErrorLogs: 100,
            maxRetries: 3,
            retryBaseDelay: 1000,
            ...options
        };
        this.logger = Logger.getLogger('ErrorHandler');

        // i18n service might not be available yet during initialization
        try {
            this.i18n = getI18n();
        } catch {
            // i18n service will be available later
        }

    }

    static getInstance(options?: Partial<ErrorHandlerOptions>): ErrorHandler {
        if (!ErrorHandler.instance || ErrorHandler.instance.isDisposed) {
            ErrorHandler.instance = new ErrorHandler(options);
        }
        return ErrorHandler.instance;
    }

    handleError(
        error: Error,
        context: ErrorContext,
        severity: ErrorSeverity = ErrorSeverity.ERROR
    ): void {
        if (this._isDisposed) {
            return;
        }

        const logEntry: ErrorLogEntry = {
            error,
            context,
            severity,
            timestamp: new Date(),
            handled: true
        };

        this.addErrorLog(logEntry);

        this.logError(error, context, severity);

        if (severity !== ErrorSeverity.INFO) {
            this.notifyUser(error, severity);
        }
    }

    async executeWithRetry<T>(
        retryableOp: RetryableOperation<T>,
        context: ErrorContext
    ): Promise<T> {
        let lastError: Error | null = null;

        for (let attempt = 0; attempt < this.options.maxRetries; attempt++) {
            try {
                return await retryableOp.operation();
            } catch (error) {
                lastError = error instanceof Error ? error : new Error(String(error));

                const isRetryable = retryableOp.isRetryable?.(lastError) ?? true;
                if (!isRetryable || attempt === this.options.maxRetries - 1) {
                    throw lastError;
                }

                if (retryableOp.onRetry) {
                    await retryableOp.onRetry(attempt + 1, lastError);
                }

                const delay = this.options.retryBaseDelay * Math.pow(2, attempt);
                await this.delay(delay);

                this.logRetry(attempt + 1, lastError, context);
            }
        }

        let contextSummary: string;
        try {
            contextSummary = JSON.stringify(context);
        } catch {
            contextSummary = '[Unserializable context]';
        }
        throw lastError || new Error(`Retry operation failed after ${this.options.maxRetries} attempts in context: ${contextSummary}`);
    }

    private addErrorLog(entry: ErrorLogEntry): void {
        this.errorLogs.push(entry);

        if (this.errorLogs.length > this.options.maxErrorLogs) {
            this.errorLogs = this.errorLogs.slice(-this.options.maxErrorLogs);
        }
    }

    private logError(error: Error, context: ErrorContext, severity: ErrorSeverity): void {
        const logData = {
            severity,
            component: context.component,
            operation: context.operation,
            message: error.message,
            metadata: context.metadata,
            timestamp: context.timestamp.toISOString()
        };

        const detailedLog = {
            ...logData,
            stack: error.stack,
            name: error.name
        };

        if (this.options.isDevelopment) {
            this.logger.debug(
                `[${severity.toUpperCase()}] ${context.component}.${context.operation}`,
                detailedLog
            );
            return;
        }

        switch (severity) {
            case ErrorSeverity.FATAL:
            case ErrorSeverity.ERROR:
                console.error(`[${context.component}] ${error.message}`, logData);
                break;
            case ErrorSeverity.WARNING:
                this.logger.warn(`[${context.component}] ${error.message}`, logData);
                break;
            case ErrorSeverity.INFO:
                this.logger.debug(`[${context.component}] ${error.message}`, logData);
                break;
        }
    }

    private logRetry(attempt: number, error: Error, context: ErrorContext): void {
        if (this.options.isDevelopment) {
            this.logger.warn(
                `[RETRY] Attempt ${attempt}/${this.options.maxRetries} for ${context.component}.${context.operation}`,
                { error: error.message }
            );
        }
    }

    private notifyUser(error: Error, severity: ErrorSeverity): void {
        let message: string;

        if (error instanceof TranscriptionError) {
            message = error.getLocalizedMessage();
        } else {
            message = this.getGenericErrorMessage(severity);
        }

        new Notice(message, severity === ErrorSeverity.FATAL ? 0 : 5000);
    }

    private getGenericErrorMessage(severity: ErrorSeverity): string {
        // Try to get i18n service if not available yet
        if (!this.i18n) {
            try {
                this.i18n = getI18n();
            } catch {
                // Fallback to English messages
                switch (severity) {
                    case ErrorSeverity.FATAL:
                        return 'A fatal error occurred';
                    case ErrorSeverity.ERROR:
                        return 'An error occurred';
                    case ErrorSeverity.WARNING:
                        return 'Warning';
                    default:
                        return 'Unknown error';
                }
            }
        }

        switch (severity) {
            case ErrorSeverity.FATAL:
                return this.i18n.t('error.general.fatal');
            case ErrorSeverity.ERROR:
                return this.i18n.t('error.general.error');
            case ErrorSeverity.WARNING:
                return this.i18n.t('error.general.warning');
            default:
                return this.i18n.t('error.general.default');
        }
    }

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => window.setTimeout(resolve, ms));
    }

    getErrorLogs(): ReadonlyArray<ErrorLogEntry> {
        return [...this.errorLogs];
    }

    clearErrorLogs(): void {
        this.errorLogs = [];
    }

    dispose(): void {
        if (this._isDisposed) {
            return;
        }

        this.errorLogs = [];
        this._isDisposed = true;
    }

    get isDisposed(): boolean {
        return this._isDisposed;
    }
}

export const ErrorHandlerUtils = {
    toTranscriptionError(
        error: unknown,
        defaultType: TranscriptionErrorType = TranscriptionErrorType.TRANSCRIPTION_FAILED
    ): TranscriptionError {
        if (error instanceof TranscriptionError) {
            return error;
        }

        return TranscriptionError.fromError(error, defaultType);
    },

    isErrorType(error: unknown, type: TranscriptionErrorType): boolean {
        return error instanceof TranscriptionError && error.type === type;
    },

    isNetworkError(error: unknown): boolean {
        if (error instanceof TranscriptionError) {
            return error.type === TranscriptionErrorType.NETWORK_ERROR;
        }

        if (error instanceof Error) {
            return error.message.toLowerCase().includes('network') ||
                   error.message.toLowerCase().includes('fetch');
        }

        return false;
    },

    isApiError(error: unknown): boolean {
        if (error instanceof TranscriptionError) {
            return [
                TranscriptionErrorType.API_ERROR,
                TranscriptionErrorType.API_QUOTA_EXCEEDED,
                TranscriptionErrorType.INVALID_API_KEY
            ].includes(error.type);
        }

        return false;
    }
};
