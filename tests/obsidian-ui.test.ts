import { App, Notice } from 'obsidian';
import { AudioVisualizer, SimpleAudioLevelIndicator } from '../src/core/audio/AudioVisualizer';
import type VoiceInputPlugin from '../src/plugin';
import { VoiceInputSettingTab } from '../src/settings';

jest.mock('obsidian', () => ({ ...jest.requireActual('obsidian'), Notice: jest.fn() }));
jest.mock('../src/services', () => ({
  createServiceLogger: () => ({ error: jest.fn() }),
  getI18n: () => ({ t: (key: string) => key })
}));

// Simulate Obsidian's helpers in a separate document, as in a pop-out window.
const popup = document.implementation.createHTMLDocument();
Object.assign(globalThis, { activeDocument: popup });
Object.assign(Node.prototype, {
  createEl(this: Node, tag: string, info: DomElementInfo = {}) {
    const el = (this.ownerDocument ?? document).createElement(tag);
    if (typeof info.cls === 'string') el.className = info.cls;
    if (info.type) el.setAttribute('type', info.type);
    for (const [key, value] of Object.entries(info.attr ?? {})) el.setAttribute(key, String(value));
    return this.appendChild(el);
  },
  createDiv(this: Node, cls: string) { return this.createEl('div', { cls }); }
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('the waveform and level meter use their own container and release only their own nodes', () => {
  const container = document.createElement('div');
  const context = {
    clearRect: jest.fn(), beginPath: jest.fn(), setLineDash: jest.fn(),
    moveTo: jest.fn(), lineTo: jest.fn(), stroke: jest.fn()
  };
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
  const waveform = new AudioVisualizer(container);
  const canvas = container.querySelector('canvas.voice-input-audio-visualizer-canvas');
  expect(canvas).toMatchObject({ width: 200, height: 56 });
  expect(context.stroke).toHaveBeenCalled();
  const meter = new SimpleAudioLevelIndicator(container);
  expect(container.querySelector('.voice-input-audio-level-container > .voice-input-audio-level-bar')).not.toBeNull();
  meter.setVADStatus('speech');
  expect(container.querySelector('.voice-input-audio-level-indicator > .voice-input-audio-vad-indicator.speech')).not.toBeNull();
  meter.dispose();
  expect([...container.children]).toEqual([canvas]);
  waveform.dispose();
  expect(container.childElementCount).toBe(0);
});

test('failed canvas initialization leaves no empty waveform behind', () => {
  const container = document.createElement('div');
  jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  expect(() => new AudioVisualizer(container)).toThrow('canvas context');
  expect(container.childElementCount).toBe(0);
});

function dictionaryTab() {
  const settings = { customDictionary: { definiteCorrections: [{ from: ['before'], to: 'after' }] } };
  const saveSettings = jest.fn().mockResolvedValue(undefined);
  const plugin = { settings, saveSettings } as unknown as VoiceInputPlugin;
  const tab = new VoiceInputSettingTab(new App(), plugin);
  const update = jest.fn();
  Object.assign(tab, { update });
  return { tab, settings, saveSettings, update };
}

test.each([false, true])('dictionary export cleans up its link and URL (click fails=%s)', fails => {
  jest.useFakeTimers();
  const { tab } = dictionaryTab();
  const revokeObjectURL = jest.fn();
  Object.assign(URL, { createObjectURL: () => 'blob:dictionary', revokeObjectURL });
  const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    if (fails) throw new Error('download unavailable');
  });
  tab['exportDictionary']();
  const link = click.mock.contexts[0];
  expect(link).toMatchObject({ ownerDocument: popup, href: 'blob:dictionary', isConnected: false });
  expect(link.download).toMatch(/^voice-input-dictionary-\d{4}-\d{2}-\d{2}\.json$/);
  expect(Notice).toHaveBeenCalledTimes(fails ? 1 : 0);
  expect(revokeObjectURL).not.toHaveBeenCalled();
  jest.advanceTimersByTime(100);
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:dictionary');
});

test('the detached dictionary picker ignores cancellation and imports JSON in the active window', async () => {
  const { tab, settings, update, saveSettings } = dictionaryTab();
  const click = jest.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
  tab['importDictionary']();
  const input = click.mock.contexts[0];
  expect(input).toMatchObject({ type: 'file', accept: '.json', ownerDocument: popup, isConnected: false });
  input.dispatchEvent(new Event('change'));
  expect(saveSettings).not.toHaveBeenCalled();
  const text = async () => JSON.stringify({ definiteCorrections: [{ from: 'source', to: 'target' }] });
  Object.defineProperty(input, 'files', { value: [{ text }] });
  input.dispatchEvent(new Event('change'));
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(settings.customDictionary.definiteCorrections).toEqual([{ from: ['source'], to: 'target' }]);
  expect(saveSettings).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledTimes(1);
});
