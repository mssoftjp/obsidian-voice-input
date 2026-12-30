// Mock Obsidian API for tests
export class TFile {
  constructor(public path: string) {}
}

export class Vault {
  async read(): Promise<string> {
    return '';
  }
  
  async create(): Promise<TFile> {
    return new TFile('mock.md');
  }
}

export class App {
  vault = new Vault();
}

export const Platform = {
  isMobileApp: false,
  isDesktopApp: true,
};

export class Plugin {
  app = new App();
  
  async loadData(): Promise<any> {
    return null;
  }
  
  async saveData(): Promise<void> {
    // Mock implementation
  }
}

export class Component {
  // Mock component
}

export class ItemView {
  // Mock item view
}

export class WorkspaceLeaf {
  // Mock workspace leaf
}

export class PluginSettingTab {}
export class MarkdownView {}
export class Modal {}
export class Notice {}
export const setIcon = jest.fn();

export class ToggleComponent {
  readonly toggleEl = document.createElement('label');
  private readonly input = document.createElement('input');
  private change?: (value: boolean) => void;

  constructor(container: HTMLElement) {
    this.toggleEl.className = 'checkbox-container';
    this.toggleEl.tabIndex = 0;
    this.input.type = 'checkbox';
    this.input.tabIndex = -1;
    this.input.onchange = () => this.change?.(this.input.checked);
    this.toggleEl.appendChild(this.input);
    container.appendChild(this.toggleEl);
  }

  setTooltip(text: string) {
    this.toggleEl.setAttribute('aria-label', text);
    return this;
  }

  setValue(value: boolean) {
    this.input.checked = value;
    this.change?.(value);
    return this;
  }

  onChange(change: (value: boolean) => void) {
    this.change = change;
    return this;
  }
}

export const requireApiVersion = jest.fn((_version: string) => true);
export const normalizePath = (path: string) => path.replace(/\/{2,}/gu, '/');
export const requestUrl = jest.fn();
