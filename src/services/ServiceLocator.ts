import { ErrorHandler } from '../errors';
import { Logger } from '../utils';
import { I18nService } from '../interfaces';

export const ServiceKeys = {
    ERROR_HANDLER: 'ErrorHandler',
    LOGGER_FACTORY: 'LoggerFactory',
    IS_DEVELOPMENT: 'IsDevelopment',
    I18N_SERVICE: 'I18nService'
} as const;

interface ServiceTypeMap {
    'ErrorHandler': ErrorHandler;
    'LoggerFactory': (component: string) => Logger;
    'IsDevelopment': boolean;
    'I18nService': I18nService;
}

/** Resolve services lazily to avoid coupling their initialization order. */
export class ServiceLocator {
    private static instance: ServiceLocator;
    private services: Map<string, unknown> = new Map();
    private serviceInitializers: Map<string, () => unknown> = new Map();

    private constructor() {
        // Private constructor for singleton pattern
    }

    static getInstance(): ServiceLocator {
        if (!ServiceLocator.instance) {
            ServiceLocator.instance = new ServiceLocator();
        }
        return ServiceLocator.instance;
    }

    register<K extends keyof ServiceTypeMap>(
        key: K,
        service: ServiceTypeMap[K]
    ): void {
        this.services.set(key, service);
    }

    registerLazy<K extends keyof ServiceTypeMap>(
        key: K,
        initializer: () => ServiceTypeMap[K]
    ): void {
        this.serviceInitializers.set(key, initializer);
    }

    get<K extends keyof ServiceTypeMap>(
        key: K
    ): ServiceTypeMap[K] {
        const keyStr = key as string;

        if (this.services.has(keyStr)) {
            return this.services.get(keyStr) as ServiceTypeMap[K];
        }

        if (this.serviceInitializers.has(keyStr)) {
            const initializer = this.serviceInitializers.get(keyStr);
            if (initializer) {
                const service = initializer();
                this.services.set(keyStr, service);
                this.serviceInitializers.delete(keyStr);
                return service as ServiceTypeMap[K];
            }
        }

        throw new Error(`Service not found: ${keyStr}`);
    }

    has<K extends keyof ServiceTypeMap>(key: K): boolean {
        const keyStr = key as string;
        return this.services.has(keyStr) || this.serviceInitializers.has(keyStr);
    }

    clear(): void {
        this.services.clear();
        this.serviceInitializers.clear();
    }

    remove<K extends keyof ServiceTypeMap>(key: K): void {
        const keyStr = key as string;
        this.services.delete(keyStr);
        this.serviceInitializers.delete(keyStr);
    }
}

export const serviceLocator = ServiceLocator.getInstance();

export function getErrorHandler(): ErrorHandler {
    return serviceLocator.get(ServiceKeys.ERROR_HANDLER);
}

export function createServiceLogger(component: string): Logger {
    const loggerFactory = serviceLocator.get(ServiceKeys.LOGGER_FACTORY);
    return loggerFactory(component);
}

export function isDevelopmentMode(): boolean {
    return serviceLocator.get(ServiceKeys.IS_DEVELOPMENT);
}

export function getI18n(): I18nService {
    return serviceLocator.get(ServiceKeys.I18N_SERVICE);
}
