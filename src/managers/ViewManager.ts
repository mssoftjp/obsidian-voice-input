import { App, MarkdownView, WorkspaceLeaf, TFile } from 'obsidian';
import { VIEW_TYPE_VOICE_INPUT } from '../views';
import { Disposable } from '../interfaces';
import { Logger } from '../utils';
import { createServiceLogger } from '../services';
import { DeferredViewHelper } from '../utils';

export class ViewManager extends Disposable {
    private app: App;
    private lastFile: TFile | null = null;
    private lastLeaf = new WeakSet<WorkspaceLeaf>();
    private logger: Logger;

    constructor(app: App) {
        super();
        this.app = app;

        try {
            this.logger = createServiceLogger('ViewManager');
        } catch {
            this.logger = Logger.getLogger('ViewManager');
            this.logger.warn('ServiceLocator not initialized, using fallback logger');
        }
    }

    recordActiveMarkdownView(): void {
        const currentActiveView = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (currentActiveView?.file) {
            this.lastFile = currentActiveView.file;
            this.lastLeaf = new WeakSet([currentActiveView.leaf]);
        }
    }

    async activateVoiceInputView(): Promise<void> {
        const { workspace } = this.app;

        this.recordActiveMarkdownView();

        let leaf: WorkspaceLeaf | null = null;
        const leaves = workspace.getLeavesOfType(VIEW_TYPE_VOICE_INPUT);

        if (leaves.length > 0) {
            leaf = leaves[0];
            if (leaves.length > 1) {
                this.logger.warn('Multiple Voice Input views detected, using the first one', {
                    viewCount: leaves.length
                });
            }
        } else {
            const rightLeaf = workspace.getRightLeaf(false);
            if (rightLeaf) {
                leaf = rightLeaf;
                await leaf.setViewState({ type: VIEW_TYPE_VOICE_INPUT, active: true });
            }
        }

        if (leaf) {
            await DeferredViewHelper.safeRevealLeaf(leaf, workspace);
        }
    }

    // null means no open Markdown note. undefined means the target is ambiguous.
    findTargetMarkdownView(): MarkdownView | null | undefined {
        const workspace = this.app.workspace;
        const current = workspace.getActiveViewOfType(MarkdownView);
        if (current?.file) return current;
        const leaves = workspace.getLeavesOfType('markdown');
        if (!leaves.length) return null;
        const file = workspace.activeEditor?.file ?? this.lastFile ?? workspace.getActiveFile();
        if (!file) return undefined;
        const views = leaves
            .map(leaf => leaf.view)
            .filter((view): view is MarkdownView => view instanceof MarkdownView && view.file === file);
        return views.find(view => view.editor === workspace.activeEditor?.editor)
            ?? views.find(view => this.lastLeaf.has(view.leaf))
            ?? (views.length === 1 ? views[0] : undefined);
    }

    cleanupVoiceInputViews(): void {
        // Following Obsidian plugin guidelines - we don't detach leaves in cleanup
        // Individual views will handle their own cleanup in their onClose methods
        // This method is kept for consistency but doesn't perform detachment
    }

    protected onDispose(): void {
        // Clean up references to existing views without detaching them
        // (following Obsidian plugin guidelines - don't detach leaves in onunload)
        this.cleanupVoiceInputViews();

        this.lastFile = null;

        this.logger?.info('ViewManager disposed');
    }

    /** @deprecated Use dispose() instead. */
    destroy(): void {
        this.dispose();
    }
}
