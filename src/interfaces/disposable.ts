import { Logger } from '../utils/Logger';

export interface IDisposable {
    /** Release resources without throwing, even on repeated calls. */
    dispose(): void;

    readonly isDisposed: boolean;
}

export interface IAsyncDisposable {
    /** Release resources without throwing, even on repeated calls. */
    disposeAsync(): Promise<void>;

    readonly isDisposed: boolean;
}

export abstract class Disposable implements IDisposable {
    private _isDisposed = false;

    get isDisposed(): boolean {
        return this._isDisposed;
    }

    dispose(): void {
        if (this._isDisposed) {
            return;
        }

        try {
            this.onDispose();
        } finally {
            this._isDisposed = true;
        }
    }

    protected abstract onDispose(): void;

    protected throwIfDisposed(): void {
        if (this._isDisposed) {
            throw new Error(`${this.constructor.name} has been disposed`);
        }
    }
}

export abstract class AsyncDisposable implements IAsyncDisposable {
    private _isDisposed = false;

    get isDisposed(): boolean {
        return this._isDisposed;
    }

    async disposeAsync(): Promise<void> {
        if (this._isDisposed) {
            return;
        }

        try {
            await this.onDisposeAsync();
        } finally {
            this._isDisposed = true;
        }
    }

    protected abstract onDisposeAsync(): Promise<void>;

    protected throwIfDisposed(): void {
        if (this._isDisposed) {
            throw new Error(`${this.constructor.name} has been disposed`);
        }
    }
}

export class CompositeDisposable implements IDisposable {
    private readonly disposables: IDisposable[] = [];
    private _isDisposed = false;
    private static logger = Logger.getLogger('CompositeDisposable');

    get isDisposed(): boolean {
        return this._isDisposed;
    }

    add(disposable: IDisposable): void {
        if (this._isDisposed) {
            disposable.dispose();
            return;
        }

        this.disposables.push(disposable);
    }

    dispose(): void {
        if (this._isDisposed) {
            return;
        }

        for (let i = this.disposables.length - 1; i >= 0; i--) {
            try {
                this.disposables[i].dispose();
            } catch (error) {
                CompositeDisposable.logger.error('Error disposing resource', error);
            }
        }

        this.disposables.length = 0;
        this._isDisposed = true;
    }
}

export const DisposableUtils = {
    fromFunction(fn: () => void): IDisposable {
        return new FunctionDisposable(fn);
    },

    /** Continue disposing the remaining resources after an error. */
    disposeAll(...disposables: (IDisposable | undefined | null)[]): void {
        for (const disposable of disposables) {
            if (disposable && !disposable.isDisposed) {
                try {
                    disposable.dispose();
                } catch (error) {
                    // Use logger for error reporting - will be controlled by debugMode in production
                    Logger.getInstance().error('Error disposing resource:', error);
                }
            }
        }
    }
};

class FunctionDisposable extends Disposable {
    constructor(private readonly fn: () => void) {
        super();
    }

    protected onDispose(): void {
        this.fn();
    }
}
