import VoiceInputPlugin from '../src/plugin/VoiceInputPlugin';
import { getObsidianLocale } from '../src/types';
import { SafeStorageService } from '../src/security';
import { Notice, Setting, ToggleComponent, WorkspaceLeaf, requireApiVersion, type App, type PluginManifest } from 'obsidian';
import { VoiceInputSettingTab } from '../src/settings';
import { VoiceInputView } from '../src/views/VoiceInputView';
import { VoiceInputViewUI } from '../src/views/VoiceInputViewUI';

jest.mock('obsidian', () => ({ ...jest.requireActual('obsidian'), Notice: jest.fn(), Setting: jest.fn() }));
jest.mock('@echogarden/fvad-wasm', () => jest.fn());
jest.mock('@echogarden/fvad-wasm/fvad.wasm', () => new Uint8Array([0, 97, 115, 109]));
jest.mock('../src/services', () => ({
  ...jest.requireActual('../src/services'),
  createServiceLogger: () => ({ error: jest.fn() }),
  getI18n: () => ({
    t: (key: string, params?: { seconds: number }) => key === 'ui.settings.silenceValue' ? params?.seconds + ' s' : key
  }),
  getI18nService: () => ({ setLocale: jest.fn(), t: (key: string) => key })
}));
jest.mock('../src/types', () => ({ ...jest.requireActual('../src/types'), getObsidianLocale: jest.fn() }));

type LegacyVad = boolean | 'corrupt' | 'empty' | 'folder' | 'stat-error' | 'read-error';

async function load(data: object, locale = 'en', installed: LegacyVad = false) {
  const plugin = new VoiceInputPlugin({} as App, {} as PluginManifest);
  const stat = jest.fn().mockResolvedValue(installed ? {
    type: installed === 'folder' ? 'folder' : 'file', size: installed === 'empty' ? 0 : 4
  } : null);
  if (installed === 'stat-error') stat.mockRejectedValue(new Error('unavailable'));
  Object.assign(plugin, { manifest: { id: 'voice-input', dir: '.custom/plugins/voice-input' } });
  Object.assign(plugin.app, { workspace: { trigger: jest.fn() } });
  const readBinary = jest.fn().mockResolvedValue(new Uint8Array([0, 97, 115, installed === 'corrupt' ? 0 : 109]).buffer);
  if (installed === 'read-error') readBinary.mockRejectedValue(new Error('unreadable'));
  Object.assign(plugin.app.vault, { adapter: { stat, readBinary } });
  jest.mocked(getObsidianLocale).mockReturnValue(locale);
  jest.spyOn(plugin, 'loadData').mockResolvedValue(data);
  const write = jest.spyOn(plugin, 'saveData').mockResolvedValue(undefined);
  await plugin.loadSettings();
  return { plugin, write, stat, readBinary };
}

afterEach(() => jest.restoreAllMocks());

test.each([['ja-JP','ja'], ['zh-TW','zh'], ['ko','ko'], ['en-US','en'], ['de','en']])(
  'uses %s to select the initial locale', async (locale, expected) => {
    const { plugin } = await load({}, locale);
    expect(plugin.getResolvedLanguage()).toBe(expected);
  });

test.each(['gpt-4o-mini-transcribe', 'gpt-4o-transcribe'])('migrates %s once without losing an unreadable key', async model => {
  const stored = 'SAFE_V1::unavailable';
  const { plugin, write } = await load({
    pluginLanguage: 'ja', transcriptionModel: model, openaiApiKey: stored,
    vadMode: 'server', customDictionary: { definiteCorrections: [{ from: 'old', to: 'new' }] },
    advanced: { languageLinkingEnabled: false, transcriptionLanguage: 'ko' }
  });
  expect(plugin.lockedKey).toBe(true);
  expect(plugin.getResolvedLanguage()).toBe('ko');
  expect(write).toHaveBeenCalledWith(expect.objectContaining({
    openaiApiKey: stored, transcriptionModel: 'gpt-transcribe', vadMode: 'disabled',
    customDictionary: { definiteCorrections: [{ from: ['old'], to: 'new' }] }
  }));
  plugin.settings.advanced.languageLinkingEnabled = true;
  await plugin.saveSettings();
  expect(plugin.settings.transcriptionLanguage).toBe('ja');
  const restored = await load(write.mock.calls[1][0]);
  expect(restored.write).not.toHaveBeenCalled();
  expect(restored.plugin.getResolvedLanguage()).toBe('ja');
  await plugin.changeApiKey('');
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ openaiApiKey: '' }));
});

test('temporary keys do not replace a saved credential', async () => {
  const { plugin, write } = await load({ openaiApiKey: 'SAFE_V1::old', vadMode: 'local' }, 'en', true);
  jest.spyOn(SafeStorageService, 'encryptForStore').mockReturnValue('');
  const key = 'sk-' + 'x'.repeat(44);
  await plugin.changeApiKey(key);
  expect(plugin.sessionKey).toBe(true);
  expect(plugin.settings.openaiApiKey).toBe(key);
  expect(JSON.stringify(write.mock.calls)).not.toContain(key);
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ openaiApiKey: 'SAFE_V1::old', vadMode: 'local' }));
});

test('retains an independent recognition language from before linking existed', async () => {
  const { plugin } = await load({ pluginLanguage: 'ja', transcriptionLanguage: 'en' });
  expect(plugin.getResolvedLanguage()).toBe('en');
  expect(plugin.settings.advanced.languageLinkingEnabled).toBe(false);
});

test('explicit linking takes effect even if the old language fell out of sync', async () => {
  const { plugin } = await load({
    pluginLanguage: 'zh', transcriptionLanguage: 'en', advanced: { languageLinkingEnabled: true }
  });
  expect(plugin.getResolvedLanguage()).toBe('zh');
});

test('preserves the legacy language when the UI locale is stored separately', async () => {
  const { plugin } = await load({ pluginLanguage: 'ja', language: 'en' });
  expect(plugin.getResolvedLanguage()).toBe('en');
  expect(plugin.settings.advanced.languageLinkingEnabled).toBe(false);
});

test('two failed key updates restore the last accepted credential', async () => {
  const original = 'sk-' + 'A'.repeat(44);
  const { plugin, write } = await load({ openaiApiKey: 'PLAIN::' + original });
  jest.spyOn(SafeStorageService, 'encryptForStore').mockReturnValue('SAFE_V1::test');
  write.mockRejectedValueOnce(new Error('first')).mockRejectedValueOnce(new Error('second'));
  const first = plugin.changeApiKey('sk-' + 'B'.repeat(44));
  const second = plugin.changeApiKey('sk-' + 'C'.repeat(44));
  const other = plugin.saveSettings();
  await Promise.all([expect(first).rejects.toThrow('first'), expect(second).rejects.toThrow('second'), other]);
  expect(plugin.settings.openaiApiKey).toBe(original);
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ openaiApiKey: 'PLAIN::' + original }));
});

test('the next plugin instance reads the queued deletion before migrating', async () => {
  const { plugin, write } = await load({ openaiApiKey: 'SAFE_V1::prior' });
  let stored = write.mock.calls[0][0];
  let release = (): void => undefined;
  const delay = new Promise<void>(done => { release = done; });
  write.mockImplementationOnce(async data => { await delay; stored = data; });
  write.mockImplementation(async data => { stored = data; });
  const earlier = plugin.saveSettings();
  const deletion = plugin.changeApiKey('');
  plugin.onunload();
  const next = new VoiceInputPlugin(plugin.app, {} as PluginManifest);
  next.app = plugin.app;
  const read = jest.spyOn(next, 'loadData').mockImplementation(async () => stored);
  const opening = next.loadSettings();
  await Promise.resolve();
  expect(read).not.toHaveBeenCalled();
  release();
  await Promise.all([earlier, deletion, opening]);
  expect(next.lockedKey).toBe(false);
  expect(next.settings.openaiApiKey).toBe('');
  expect(stored.openaiApiKey).toBe('');
});

test.each([true, false])('migrates the previous effective VAD state once (installed=%s)', async installed => {
  const { plugin, stat, write } = await load({ vadMode: 'local', autoStopSilenceDuration: 500 }, 'ja', installed);
  expect(stat).toHaveBeenCalledWith('.custom/plugins/voice-input/fvad.wasm');
  expect(plugin.settings.vadMode).toBe(installed ? 'local' : 'disabled');
  expect(plugin.settings.autoStopSilenceDuration).toBe(installed ? 10000 : 0);
  await plugin.changeAutoStopDelay(3500);
  const next = await load(write.mock.calls[1][0]);
  expect(next.stat).not.toHaveBeenCalled();
  expect(next.write).not.toHaveBeenCalled();
  expect(next.plugin.settings).toMatchObject({ vadMode: 'local', autoStopSilenceDuration: 3500 });
});

test.each([undefined, 0, -1000, 750, 30500, '500', NaN, Infinity])(
  'keeps auto-stop off for a zero, missing or invalid delay (%s)', async delay => {
    const { plugin, stat } = await load({ vadMigrated: true, vadMode: 'local', autoStopSilenceDuration: delay });
    expect(stat).not.toHaveBeenCalled();
    expect(plugin.settings).toMatchObject({ vadMode: 'disabled', autoStopSilenceDuration: 0 });
  });

test('ignores the inactive delay on upgrade without requiring a writable vault', async () => {
  const { plugin, write } = await load({ draftMigrated: true });
  expect(plugin.settings).toMatchObject({ vadMode: 'disabled', autoStopSilenceDuration: 0 });
  const previous = { ...write.mock.calls[0][0], autoStopSilenceDuration: 10000 };
  jest.mocked(plugin.loadData).mockResolvedValue(previous);
  write.mockClear().mockRejectedValue(new Error('read-only'));
  await plugin.loadSettings();
  expect(plugin.settings).toMatchObject({ vadMode: 'disabled', autoStopSilenceDuration: 0 });
  expect(write).not.toHaveBeenCalled();
  write.mockResolvedValue(undefined);
  await plugin.saveSettings();
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ autoStopSilenceDuration: 0 }));
});

test.each([500, 2000, 10000, 10500, 29500, 30000])('preserves a saved silence delay of %i ms', async delay => {
  const { plugin } = await load({ vadMigrated: true, vadMode: 'local', autoStopSilenceDuration: delay });
  expect(plugin.settings).toMatchObject({ vadMode: 'local', autoStopSilenceDuration: delay });
});

test.each<LegacyVad>([false, 'corrupt', 'empty', 'folder', 'stat-error', 'read-error'])(
  'disables auto-stop and warns only once for an unusable legacy file (%s)', async state => {
    jest.mocked(Notice).mockClear();
    const { plugin, readBinary, write } = await load({ vadMode: 'local' }, 'en', state);
    expect(plugin.settings.vadMode).toBe('disabled');
    expect(readBinary).toHaveBeenCalledTimes(state === 'corrupt' || state === 'read-error' ? 1 : 0);
    expect(Notice).toHaveBeenCalledWith('notification.warning.vadMigration');
    const next = await load(write.mock.calls[0][0]);
    expect(next.stat).not.toHaveBeenCalled();
    expect(Notice).toHaveBeenCalledTimes(1);
  });

async function delaySlider(modern: boolean) {
  const { plugin, write } = await load({});
  write.mockClear();
  const save = jest.spyOn(plugin, 'changeAutoStopDelay');
  const tab = new VoiceInputSettingTab(plugin.app, plugin);
  const row = tab.getSettingDefinitions().find(item => item.name === 'ui.settings.vadMode');
  const input = document.createElement('input');
  input.type = 'range';
  let changed: ((value: number) => void) | undefined;
  let reset = (): void => undefined;
  let display: ((value: number) => string) | undefined;
  const label = document.createElement('span');
  Object.assign(label, { setText: (text: string) => { label.textContent = text; } });
  const slider = {
    sliderEl: input,
    setInstant: jest.fn().mockReturnThis(),
    setLimits(min: number, max: number, step: number) {
      Object.assign(input, { min, max, step });
      return this;
    },
    setValue(value: number) {
      input.valueAsNumber = value;
      changed?.(value);
      return this;
    },
    getValue: () => input.valueAsNumber,
    onChange(listener: (value: number) => void) { changed = listener; },
    setDisplayFormat(format: (value: number) => string) { display = format; }
  };
  input.addEventListener('change', () => changed?.(input.valueAsNumber));
  const button = {
    setIcon: jest.fn().mockReturnThis(), setTooltip: jest.fn().mockReturnThis(),
    onClick(listener: () => void) { reset = listener; }
  };
  const setting = new Setting(document.createElement('div'));
  Object.assign(setting, {
    nameEl: { textContent: row?.name }, controlEl: { createSpan: () => label },
    addSlider(configure: (control: typeof slider) => void) { configure(slider); return setting; },
    addExtraButton(configure: (control: typeof button) => void) { configure(button); return setting; }
  });
  jest.mocked(requireApiVersion).mockReturnValueOnce(modern);
  row?.render(setting);
  expect(requireApiVersion).toHaveBeenLastCalledWith('1.13.0');
  expect(Boolean(display)).toBe(modern);
  const move = (seconds: number, commit = true) => {
    input.valueAsNumber = seconds;
    input.dispatchEvent(new Event('input'));
    if (commit) input.dispatchEvent(new Event('change'));
  };
  const text = () => modern ? display?.(input.valueAsNumber) : label.textContent;
  return { plugin, save, write, slider, input, move, text, reset };
}

test.each([true, false])('previews the slider and saves only committed values (modern=%s)', async modern => {
  const { plugin, save, write, slider, input, move, text, reset } = await delaySlider(modern);
  expect(slider.setInstant).toHaveBeenCalledWith(false);
  expect([input.min, input.max, input.step, input.value]).toEqual(['0', '30', '0.5', '0']);
  expect(text()).toBe('ui.settings.silenceOff');
  move(2.5, false);
  expect(text()).toBe('2.5 s');
  expect(input.getAttribute('aria-valuetext')).toBe('2.5 s');
  expect(save).not.toHaveBeenCalled();
  move(0.5);
  await save.mock.results[0].value;
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ vadMode: 'local', autoStopSilenceDuration: 500 }));
  move(30);
  await save.mock.results[1].value;
  expect(plugin.settings.autoStopSilenceDuration).toBe(30000);
  reset();
  await save.mock.results[2].value;
  expect(text()).toBe('ui.settings.silenceOff');
  expect(input.value).toBe('0');
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ vadMode: 'disabled', autoStopSilenceDuration: 0 }));
  expect(save).toHaveBeenCalledTimes(3);
});

test('a reset takes precedence over rapid changes and failed saves restore the last position', async () => {
  const { plugin, save, write, input, move, text, reset } = await delaySlider(true);
  move(0.5);
  move(30);
  reset();
  await Promise.all(save.mock.results.map(result => result.value));
  expect(input.value).toBe('0');
  expect(plugin.settings.autoStopSilenceDuration).toBe(0);
  write.mockRejectedValueOnce(new Error('full'));
  move(29.5);
  await expect(save.mock.results[3].value).rejects.toThrow('full');
  expect(text()).toBe('ui.settings.silenceOff');
  expect(input.getAttribute('aria-valuetext')).toBe('ui.settings.silenceOff');
  expect(write).toHaveBeenCalledTimes(4);
});

test('accepts exactly the half-second steps between 0 and 30 seconds', async () => {
  const { plugin, write } = await load({});
  write.mockClear();
  for (let ms = 0; ms <= 30000; ms += 500) {
    await plugin.changeAutoStopDelay(ms);
    expect(plugin.settings.autoStopSilenceDuration).toBe(ms);
    expect(plugin.settings.vadMode).toBe(ms === 0 ? 'disabled' : 'local');
  }
  for (const ms of [-500, 250, 29999, 30500, Infinity, NaN]) {
    await expect(plugin.changeAutoStopDelay(ms)).rejects.toThrow(RangeError);
  }
  expect(write).toHaveBeenCalledTimes(61);
});

test('does not apply failed auto-stop settings or leak them through queued saves', async () => {
  const { plugin, write } = await load({});
  write.mockRejectedValueOnce(new Error('full'));
  const update = plugin.changeAutoStopDelay(500);
  const later = plugin.saveSettings();
  await expect(update).rejects.toThrow('full');
  await later;
  const previous = { vadMode: 'disabled', autoStopSilenceDuration: 0 };
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining(previous));
  expect(plugin.settings).toMatchObject(previous);
  await Promise.all([
    plugin.changeAutoStopDelay(30000),
    plugin.changeAutoStopDelay(3500),
    plugin.saveSettings()
  ]);
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({
    vadMode: 'local', autoStopSilenceDuration: 3500
  }));
});

test.each([{}, { lineBreakBetweenRecordings: null }, { lineBreakBetweenRecordings: 'false' }])(
  'uses the original blank line for missing or invalid settings %j', async data => {
    const { plugin } = await load(data);
    expect(plugin.settings.lineBreakBetweenRecordings).toBe(true);
  });

test('a missing line break preference alone does not require a writable vault', async () => {
  const { plugin, write } = await load({ draftMigrated: true });
  const previous = { ...write.mock.calls[0][0] };
  delete previous.lineBreakBetweenRecordings;
  jest.mocked(plugin.loadData).mockResolvedValue(previous);
  write.mockClear().mockRejectedValue(new Error('read-only'));
  await plugin.loadSettings();
  expect(plugin.settings.lineBreakBetweenRecordings).toBe(true);
  expect(write).not.toHaveBeenCalled();
  write.mockResolvedValue(undefined);
  await plugin.saveSettings();
  expect(write).toHaveBeenCalledWith(expect.objectContaining({ lineBreakBetweenRecordings: true }));
});

test('the settings switch applies immediately and reports a failed save', async () => {
  const { plugin, write } = await load({});
  const tab = new VoiceInputSettingTab(plugin.app, plugin);
  const row = tab.getSettingDefinitions().find(item => item.name === 'ui.settings.lineBreak');
  const container = document.createElement('div');
  const toggle = new ToggleComponent(container);
  const setting = new Setting(container);
  Object.assign(setting, { addToggle: (configure: (control: ToggleComponent) => void) => configure(toggle) });
  row?.render(setting);
  const save = jest.spyOn(plugin, 'saveSettings');
  write.mockRejectedValueOnce(new Error('read-only'));
  toggle.setValue(false);
  expect(plugin.settings.lineBreakBetweenRecordings).toBe(false);
  expect(plugin.app.workspace.trigger).toHaveBeenCalledWith('voice-input:settings-changed');
  await expect(save.mock.results[0].value).rejects.toThrow('read-only');
  expect(Notice).toHaveBeenCalledWith('session.optionSaveFailed');
});

test('the sidebar groups line break and dictionary correction with the gear', async () => {
  type Options = string | { cls?: string; text?: string };
  function element(tag: string, options: Options = {}): HTMLElement {
    const el = document.createElement(tag);
    el.className = typeof options === 'string' ? options : options.cls ?? '';
    if (typeof options !== 'string') el.textContent = options.text ?? '';
    const createEl = (name: string, info: Options) => el.appendChild(element(name, info));
    Object.assign(el, {
      createEl,
      createDiv: (info: Options) => createEl('div', info),
      createSpan: (info: Options) => createEl('span', info)
    });
    return el;
  }
  const { plugin, write } = await load({ enableTranscriptionCorrection: false });
  const setting = { open: jest.fn(), openTabById: jest.fn() };
  Object.assign(plugin.app, { setting });
  const view = new VoiceInputView(new WorkspaceLeaf(), plugin);
  Object.assign(view, { app: plugin.app });
  const save = jest.spyOn(plugin, 'saveSettings');
  const root = document.body.appendChild(element('div'));
  const ui = new VoiceInputViewUI(view, root);
  ui.createUI();
  jest.mocked(plugin.app.workspace.trigger).mockImplementation(() => ui.updateSettingsUI());
  const header = root.querySelector('.voice-input-title-bar');
  const toggles = header?.querySelectorAll('input');
  expect(toggles).toHaveLength(2);
  const lineBreak = toggles?.[0];
  const toggle = toggles?.[1];
  const gear = header?.querySelector<HTMLButtonElement>('.voice-input-settings-button');
  expect(root.textContent).not.toMatch(/transcriptionModel|gpt-transcribe/);
  expect(root.querySelector('.voice-input-settings-panel')).toBeNull();
  expect(header?.textContent).toContain('ui.settings.dictionaryCorrection');
  for (const [input, key] of [[lineBreak, 'lineBreak'], [toggle, 'dictionaryCorrection']] as const) {
    const wrapper = input?.parentElement;
    const id = input?.getAttribute('aria-labelledby');
    expect(id).toMatch(/^voice-input-toggle-label-/);
    expect(document.getElementById(id ?? '')?.textContent).toBe('ui.settings.' + key);
    expect(wrapper?.getAttribute('aria-labelledby')).toBe(id);
    expect(wrapper?.getAttribute('aria-label')).toBe('ui.settings.' + key + 'Desc');
  }
  const correctionGroup = toggle?.closest('.voice-input-quick-toggle');
  expect(lineBreak?.closest('.voice-input-quick-toggle')?.nextElementSibling).toBe(correctionGroup);
  expect(correctionGroup?.nextElementSibling).toBe(gear);
  expect(lineBreak?.checked).toBe(true);
  expect(toggle?.checked).toBe(false);
  toggle?.click();
  expect(save).toHaveBeenCalledTimes(1);
  await save.mock.results[0].value;
  expect(write).toHaveBeenLastCalledWith(expect.objectContaining({ enableTranscriptionCorrection: true }));
  expect(setting.open).not.toHaveBeenCalled();
  lineBreak?.click();
  await save.mock.results[1].value;
  const stored = write.mock.calls[write.mock.calls.length - 1][0];
  expect(stored).toMatchObject({ enableTranscriptionCorrection: true, lineBreakBetweenRecordings: false });
  const reopened = await load(stored);
  expect(reopened.plugin.settings.lineBreakBetweenRecordings).toBe(false);
  plugin.settings.enableTranscriptionCorrection = false;
  plugin.settings.lineBreakBetweenRecordings = true;
  ui.updateSettingsUI();
  expect(toggle?.checked).toBe(false);
  expect(lineBreak?.checked).toBe(true);
  gear?.click();
  expect(setting.openTabById).toHaveBeenCalledWith(plugin.manifest.id);
  expect(save).toHaveBeenCalledTimes(2);
  ui.destroy();
  root.remove();
});

test('legacy and searchable settings group both sliders above dictionary correction', async () => {
  const { plugin } = await load({});
  const tab = new VoiceInputSettingTab(plugin.app, plugin);
  const names: string[] = [];
  const container = document.createElement('div');
  Object.assign(container, { empty: () => { names.length = 0; } });
  Object.assign(tab, { containerEl: container });
  const definitions = tab.getSettingDefinitions();
  expect(definitions.map(row => row.name)).not.toContain('ui.settings.transcriptionModel');
  jest.spyOn(tab, 'getSettingDefinitions').mockReturnValue(definitions.map(({ name, visible }) => ({
    name, visible, render: jest.fn()
  })));
  jest.mocked(Setting).mockImplementation(() => ({
    setName(name: string) { names.push(name); return this; }
  }) as unknown as Setting);
  const update = jest.fn();
  Object.assign(tab, { update });
  tab['refreshSettings']();
  expect(update).toHaveBeenCalledTimes(1);
  expect(names).toHaveLength(0);
  jest.mocked(requireApiVersion).mockReturnValueOnce(false);
  tab['refreshSettings']();
  expect(update).toHaveBeenCalledTimes(1);
  expect(names).toContain('ui.settings.dictionaryCorrection');
  expect(names).toContain('ui.settings.lineBreak');
  expect(names).not.toContain('ui.settings.transcriptionModel');
  expect(names).toContain('ui.settings.vadMode');
  expect(names).not.toContain('ui.settings.silenceDuration');
  expect(names).not.toContain('ui.settings.advancedTranscriptionLanguage');
  const index = names.indexOf('ui.settings.vadMode');
  expect(names.slice(index, index + 4)).toEqual([
    'ui.settings.vadMode', 'ui.settings.maxRecordingDuration',
    'ui.settings.dictionaryCorrection', 'ui.settings.customDictionary'
  ]);
});
