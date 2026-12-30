import createFvadModule from '@echogarden/fvad-wasm';
import { type App, MarkdownView, requestUrl, requireApiVersion } from 'obsidian';
import { ViewManager } from '../../../../src/managers/ViewManager';
import { VoiceInputViewUI } from '../../../../src/views/VoiceInputViewUI';
import { DraftManager } from '../../../../src/managers/DraftManager';
import { VoiceSession } from '../../../../src/managers/VoiceSession';
import { VoiceInputViewActions } from '../../../../src/views/VoiceInputViewActions';
import { AudioRecorder } from '../../../../src/core/audio/AudioRecorder';
import { VADProcessor } from '../../../../src/core/audio/VADProcessor';
import { ObsidianHttpClient } from '../../../../src/utils/ObsidianHttpClient';
import { DEFAULT_SETTINGS, type RecordingOptions } from '../../../../src/interfaces';

jest.mock('@echogarden/fvad-wasm', () => jest.fn());
jest.mock('@echogarden/fvad-wasm/fvad.wasm', () => new Uint8Array([0, 97, 115, 109]));
jest.mock('../../../../src/services', () => ({
  createServiceLogger: () => ({ info: jest.fn(), debug: jest.fn(), warn: jest.fn(), error: jest.fn() }),
  getI18n: () => ({ t: (key: string) => key })
}));

const blob = new Blob(['synthetic']);
const options: RecordingOptions = {
  correction: false, lineBreakBetweenRecordings: true, language: 'ja', keyVersion: 1, dictionary: { definiteCorrections: [] }
};
const key = 'sk-' + 'x'.repeat(44);
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
function fixture(previous = '', migrated = true) {
  const adapter = {
    exists: jest.fn(async () => !!previous),
    read: jest.fn(async () => previous),
    write: jest.fn(async (_path: string, value: string) => { previous = value; }),
    remove: jest.fn(async () => { previous = ''; })
  };
  const mark = jest.fn(async () => undefined);
  const draft = new DraftManager(adapter, '.custom/plugins/voice-input', migrated, mark, () => undefined);
  const credentials = { key, version: 1 };
  const onPending = jest.fn();
  const session = new VoiceSession(draft, () => credentials, onPending);
  const plugin = {
    session, keyVersion: 1, getResolvedLanguage: () => 'ja', settings: { ...DEFAULT_SETTINGS, openaiApiKey: key },
    getViewManager: () => ({ findTargetMarkdownView: () => null })
  };
  const ui = {
    showCancelButton: jest.fn(), statusEl: { setText: jest.fn() },
    recordButton: { setText: jest.fn(), addClass: jest.fn(), removeClass: jest.fn() }
  };
  const view = { ui, afterRecording: jest.fn(), app: { vault: { create: jest.fn() } } };
  const actions = new VoiceInputViewActions(view as never, plugin as never);
  return { adapter, mark, draft, credentials, session, ui, actions, view, plugin, onPending };
}
const response = (text: string) => ({ status: 200, json: { text } });
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each([true, false])('requires a decision for old drafts (restore=%s)', async restore => {
  const { adapter, draft, mark, session } = fixture('legacy', false);
  await Promise.all([draft.load(), draft.load()]);
  draft.replace('unwanted', true);
  expect(adapter.read).toHaveBeenCalledTimes(1);
  expect(session.available).toBe(false);
  expect(mark).not.toHaveBeenCalled();
  await draft.resolveLegacy(restore);
  expect(draft.text).toBe(restore ? 'legacy' : '');
  expect(adapter.remove).toHaveBeenCalledTimes(restore ? 0 : 1);
  expect(mark).toHaveBeenCalledTimes(1);
  expect(session.available).toBe(true);
});

test('protects failed reads and retries a failed write without another edit', async () => {
  const { draft, adapter } = fixture('old');
  adapter.read.mockRejectedValueOnce(new Error());
  await draft.load();
  draft.replace('invalid', true);
  expect(adapter.write).not.toHaveBeenCalled();
  await draft.load();
  expect(draft.text).toBe('old');
  adapter.write.mockRejectedValueOnce(new Error());
  draft.replace('new');
  await draft.flush();
  expect(draft.saveFailed).toBe(true);
  await draft.flush();
  expect(draft.saveFailed).toBe(false);
  expect(adapter.write).toHaveBeenLastCalledWith('.custom/plugins/voice-input/draft.txt', 'new');
});

test('orders a delayed save before a clear', async () => {
  const { draft, adapter } = fixture('old');
  await draft.load();
  const delay = deferred<void>();
  adapter.write.mockReturnValueOnce(delay.promise);
  draft.replace('new', true);
  await Promise.resolve();
  draft.replace('');
  expect(adapter.remove).not.toHaveBeenCalled();
  delay.resolve();
  await draft.flush();
  expect(adapter.remove).toHaveBeenCalledTimes(1);
});

test('finishes confirmed recordings in order without an open view', async () => {
  const { session, draft, actions } = fixture();
  await draft.load();
  const first = deferred<ReturnType<typeof response>>();
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData')
    .mockReturnValueOnce(first.promise).mockResolvedValueOnce(response('second'));
  session.enqueue(blob, options, false);
  session.enqueue(blob, options, false);
  actions.close();
  draft.replace('typed');
  expect(post).toHaveBeenCalledTimes(1);
  first.resolve(response('first'));
  await jest.advanceTimersByTimeAsync(1);
  expect(draft.text).toBe('typed\n\nfirst\n\nsecond');
  expect(session.count).toBe(0);
});

test('captures the separator at recording start and keeps it through retry and queued audio', async () => {
  const { actions, plugin, draft, session } = fixture('before');
  await draft.load();
  jest.spyOn(AudioRecorder.prototype, 'startRecording').mockResolvedValue();
  jest.spyOn(AudioRecorder.prototype, 'isActive').mockReturnValue(true);
  jest.spyOn(AudioRecorder.prototype, 'stopRecording').mockResolvedValue(blob);
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData')
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(response('first')).mockResolvedValueOnce(response('second'));
  plugin.settings.lineBreakBetweenRecordings = false;
  await actions.startRecording();
  plugin.settings.lineBreakBetweenRecordings = true;
  await actions.stopRecording();
  await jest.advanceTimersByTimeAsync(1);
  const held = session.pending;
  if (!held) throw new Error('Expected a retryable recording');
  session.enqueue(blob, options, false);
  session.resolve(held, true);
  await jest.advanceTimersByTimeAsync(1);
  expect(post).toHaveBeenCalledTimes(3);
  expect(draft.text).toBe('beforefirst\n\nsecond');
});

test('joins without changing manual whitespace or line breaks inside transcripts', async () => {
  const { draft, adapter } = fixture();
  await draft.load();
  draft.appendTranscript('first', false);
  draft.appendTranscript('', true);
  draft.appendTranscript('second\nthird', false);
  expect(draft.text).toBe('firstsecond\nthird');
  draft.replace('typed\n  ');
  draft.appendTranscript('next', false);
  await draft.flush();
  expect(await adapter.read()).toBe('typed\n  next');
});

test.each([true, false])('preserves the full first joined result during insertion (success=%s)', async success => {
  const { draft } = fixture('before');
  await draft.load();
  expect(draft.beginInsertion()).toBe(true);
  draft.appendTranscript('', true);
  draft.appendTranscript('あ', false);
  draft.appendTranscript('next', true);
  draft.appendTranscript('!', false);
  draft.finishInsertion(success);
  expect(draft.text).toBe((success ? '' : 'before') + 'あ\n\nnext!');
});

test('discards on unload and ignores an in-flight result', async () => {
  const { session, draft } = fixture('old');
  await draft.load();
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData').mockResolvedValue(response('late'));
  session.enqueue(blob, options, false);
  session.enqueue(blob, options, false);
  session.dispose();
  await jest.advanceTimersByTimeAsync(1);
  expect(post).toHaveBeenCalledTimes(1);
  expect(draft.text).toBe('old');
  expect(session.count).toBe(0);
});

test('times out without auto-retry and ignores a late original response', async () => {
  const { draft, session } = fixture();
  await draft.load();
  const late = deferred<ReturnType<typeof response>>();
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData')
    .mockReturnValueOnce(late.promise).mockResolvedValueOnce(response('retried'));
  session.enqueue(blob, options, false);
  await jest.advanceTimersByTimeAsync(130000);
  expect(session.pending?.error).toBe('error.general.timeout');
  expect(post).toHaveBeenCalledTimes(1);
  const held = session.pending;
  if (!held) throw new Error('Missing pending recording');
  session.resolve(held, true);
  await jest.advanceTimersByTimeAsync(1);
  late.resolve(response('late'));
  await jest.advanceTimersByTimeAsync(1);
  expect(draft.text).toBe('retried');
  expect(post).toHaveBeenCalledTimes(2);
});

test('requires confirmation when credentials change before dispatch', async () => {
  const { session, draft, credentials } = fixture();
  await draft.load();
  credentials.version++;
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData').mockResolvedValue(response(''));
  session.enqueue(blob, options, false);
  expect(session.pending?.hold).toBe('keyChanged');
  expect(post).not.toHaveBeenCalled();
  const held = session.pending;
  if (!held) throw new Error('Missing pending recording');
  session.resolve(held, false);
  expect(session.available).toBe(true);
});

test('releases a stream obtained after push-to-talk was released', async () => {
  const { actions, session, draft } = fixture();
  await draft.load();
  const stream = deferred<MediaStream>();
  const track = { stop: jest.fn() };
  const getUserMedia = jest.fn(() => stream.promise);
  const close = jest.fn(async () => undefined);
  Object.defineProperty(window, 'AudioContext', { configurable: true, value: class { sampleRate = 16000; close = close; } });
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  const start = actions.startRecording(true);
  await jest.advanceTimersByTimeAsync(1);
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  await actions.stopRecording();
  stream.resolve({ getTracks: () => [track] } as unknown as MediaStream);
  await start;
  expect(track.stop).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledTimes(1);
  expect(session.available).toBe(true);
  expect(session.count).toBe(0);
});

test.each(['manual','cancel','hold'] as const)('serializes simultaneous auto-stop and %s', async reason => {
  const { draft, actions, session } = fixture();
  await draft.load();
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData').mockResolvedValue(response('ok'));
  jest.spyOn(AudioRecorder.prototype, 'startRecording').mockResolvedValue();
  jest.spyOn(AudioRecorder.prototype, 'isActive').mockReturnValue(true);
  const stop = jest.spyOn(AudioRecorder.prototype, 'stopRecording').mockResolvedValue(blob);
  await actions.startRecording();
  if (reason === 'hold') actions.close();
  await Promise.all([actions.stopRecording(reason), actions.stopRecording('vad-auto')]);
  await jest.advanceTimersByTimeAsync(1);
  expect(stop).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledTimes(reason === 'manual' ? 1 : 0);
  expect(session.count).toBe(reason === 'hold' ? 1 : 0);
  expect(actions.busy).toBe(false);
});

test('turning off line breaks does not change the paragraph added at the end of a note', async () => {
  const { actions, view, plugin, draft } = fixture('new text');
  await draft.load();
  plugin.settings.lineBreakBetweenRecordings = false;
  const editor = {
    lastLine: () => 0, getLine: () => 'old', posToOffset: () => 3, replaceRange: jest.fn(),
    offsetToPos: (ch: number) => ({ line: 0, ch }), setCursor: jest.fn()
  };
  const target = { editor, file: {}, leaf: {}, getMode: () => 'source' };
  Object.assign(plugin, { getViewManager: () => ({ findTargetMarkdownView: () => target }) });
  Object.assign(view.app, { workspace: { setActiveLeaf: jest.fn() } });
  await actions.appendToNote();
  expect(editor.replaceRange).toHaveBeenCalledWith('\n\nnew text', { line: 0, ch: 3 });
  expect(draft.text).toBe('');
});

test('keeps text received during creation of a note', async () => {
  const { actions, view, draft } = fixture('initial');
  await draft.load();
  const created = deferred<object>();
  view.app.vault.create.mockReturnValue(created.promise);
  const writing = actions.insertToNote();
  draft.appendTranscript('late', true);
  actions.close();
  created.resolve({});
  await writing;
  expect(draft.text).toBe('late');
});

test.each([16000, 44100, 48000])('consumes continuous 30 ms frames at %i Hz and resets silence on speech', rate => {
  const vad = new VADProcessor();
  let speech = 1;
  const process = jest.fn(() => speech);
  Object.assign(vad, { bufferPtr: 2, vadInstance: 1, fvadModule: {
    HEAP16: new Int16Array(481), _fvad_process: process, _fvad_set_mode: () => 0
  } });
  const samples = (ms: number) => new Float32Array(rate * ms / 1000);
  expect(vad.process(samples(10), rate, 2000)).toBeNull();
  expect(vad.process(samples(110), rate, 2000)).toBe('speech');
  expect(process).toHaveBeenCalledTimes(4);
  speech = 0;
  expect(vad.process(samples(1980), rate, 2000)).toBe('silence');
  speech = 1;
  expect(vad.process(samples(120), rate, 2000)).toBe('speech');
  speech = 0;
  expect(vad.process(samples(1980), rate, 2000)).toBe('silence');
  expect(vad.process(samples(30), rate, 2000)).toBe('stop');
});

test.each(['cancel', 'hold'] as const)('honors %s while auto-stop waits for the last chunk', async reason => {
  const { draft, session, actions, onPending } = fixture();
  await draft.load();
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData').mockResolvedValue(response('unexpected'));
  jest.spyOn(AudioRecorder.prototype, 'startRecording').mockResolvedValue();
  jest.spyOn(AudioRecorder.prototype, 'isActive').mockReturnValue(true);
  const chunks = deferred<Blob>();
  const stop = jest.spyOn(AudioRecorder.prototype, 'stopRecording').mockReturnValue(chunks.promise);
  await actions.startRecording();
  const stopped = actions.stopRecording('max-duration');
  if (reason === 'cancel') void actions.cancelRecording();
  actions.close();
  chunks.resolve(blob);
  await stopped;
  session.notify();
  expect(stop).toHaveBeenCalledTimes(1);
  expect(post).not.toHaveBeenCalled();
  expect(session.count).toBe(reason === 'hold' ? 1 : 0);
  expect(onPending).toHaveBeenCalledTimes(reason === 'hold' ? 1 : 0);
});

test('retains partial audio on recorder failure without uploading', async () => {
  const { draft, session, actions } = fixture();
  await draft.load();
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData');
  jest.spyOn(AudioRecorder.prototype, 'startRecording').mockResolvedValue();
  jest.spyOn(AudioRecorder.prototype, 'isActive').mockReturnValue(true);
  jest.spyOn(AudioRecorder.prototype, 'stopRecording').mockRejectedValue(new Error('interrupted'));
  jest.spyOn(AudioRecorder.prototype, 'recoverAudio').mockReturnValue(blob);
  await actions.startRecording();
  await actions.stopRecording();
  expect(session.pending?.blob).toBe(blob);
  expect(post).not.toHaveBeenCalled();
});

test('does not send with a key removed during multipart encoding', async () => {
  const { draft, session, credentials } = fixture();
  await draft.load();
  const encoding = deferred<ArrayBuffer>();
  const encoder = ObsidianHttpClient as unknown as { formDataToArrayBuffer(): Promise<ArrayBuffer> };
  jest.spyOn(encoder, 'formDataToArrayBuffer').mockReturnValue(encoding.promise);
  session.enqueue(blob, options, false);
  credentials.version++;
  credentials.key = '';
  encoding.resolve(new ArrayBuffer(0));
  await jest.advanceTimersByTimeAsync(1);
  expect(requestUrl).not.toHaveBeenCalled();
  expect(session.pending?.hold).toBe('keyChanged');
});

test('shares the migration decision while reopening a draft', async () => {
  const { draft, mark, adapter } = fixture('old', false);
  await draft.load();
  const saved = deferred<undefined>();
  mark.mockReturnValue(saved.promise);
  const decision = draft.resolveLegacy(true);
  const reopening = draft.load();
  saved.resolve(undefined);
  await Promise.all([decision, reopening]);
  expect(adapter.read).toHaveBeenCalledTimes(1);
  expect(draft.state).toBe('ready');
});

test('a new plugin instance waits for the final draft save', async () => {
  const { adapter, draft } = fixture('old');
  await draft.load();
  const saved = deferred<void>();
  adapter.write.mockImplementationOnce(async () => {
    await saved.promise;
    adapter.read.mockResolvedValue('recent');
  });
  draft.replace('recent');
  draft.dispose();
  const reopened = new DraftManager(adapter, '.custom/plugins/voice-input', true, jest.fn(), jest.fn());
  const loading = reopened.load();
  await jest.advanceTimersByTimeAsync(1);
  expect(adapter.read).toHaveBeenCalledTimes(1);
  saved.resolve();
  await loading;
  expect(reopened.text).toBe('recent');
});

test('prevents a second insertion and leaves manually edited text alone', async () => {
  const { draft, view, actions, plugin } = fixture('initial');
  await draft.load();
  const create = deferred<object>();
  view.app.vault.create.mockReturnValue(create.promise);
  const first = actions.insertToNote();
  actions.close();
  const second = new VoiceInputViewActions(view as never, plugin as never);
  await second.insertToNote();
  draft.replace('initial\n\nmanual edit');
  create.resolve({});
  await first;
  expect(view.app.vault.create).toHaveBeenCalledTimes(1);
  expect(draft.text).toBe('initial\n\nmanual edit');
});

test('remembers the last split editor across rename and refuses a replacement file', () => {
  const file = { path: 'same.md' };
  const views = [0, 1].map(() => Object.assign(new MarkdownView({} as never), { file, leaf: {}, editor: {} }));
  const workspace = {
    getActiveViewOfType: jest.fn().mockReturnValue(views[1]),
    getLeavesOfType: () => views.map(view => ({ view }))
  };
  const manager = new ViewManager({ workspace } as unknown as App);
  manager.recordActiveMarkdownView();
  workspace.getActiveViewOfType.mockReturnValue(null);
  file.path = 'renamed.md';
  expect(manager.findTargetMarkdownView()).toBe(views[1]);
  for (const view of views) Object.assign(view, { file: { path: 'same.md' } });
  expect(manager.findTargetMarkdownView()).toBeUndefined();
});

test('a click targeting an automatically stopped capture cannot start another recording', () => {
  const { view, actions, plugin } = fixture();
  const ui = new VoiceInputViewUI({ ...view, actions, plugin } as never, document.createElement('div'));
  const button = document.createElement('button');
  ui.recordButton = button;
  const recording = jest.spyOn(actions, 'recordingId', 'get').mockReturnValueOnce({});
  const toggle = jest.spyOn(actions, 'toggleRecording').mockResolvedValue();
  ui['setupRecordButtonHandlers']();
  button.dispatchEvent(new MouseEvent('pointerdown', { button: 0 }));
  recording.mockReturnValue(undefined);
  button.dispatchEvent(new MouseEvent('click', { detail: 1 }));
  expect(toggle).not.toHaveBeenCalled();
  ui.destroy();
});

test('pointer release cancels preparation and suppresses the subsequent click', async () => {
  const { view, actions, plugin } = fixture();
  const ui = new VoiceInputViewUI({ ...view, actions, plugin } as never, document.createElement('div'));
  const button = document.createElement('button');
  button.setPointerCapture = jest.fn();
  ui.recordButton = button;
  const start = jest.spyOn(actions, 'startRecording').mockResolvedValue();
  const stop = jest.spyOn(actions, 'stopRecording').mockResolvedValue();
  const toggle = jest.spyOn(actions, 'toggleRecording').mockResolvedValue();
  ui['setupRecordButtonHandlers']();
  button.dispatchEvent(Object.assign(new MouseEvent('pointerdown'), { pointerId: 1 }));
  await jest.advanceTimersByTimeAsync(350);
  button.dispatchEvent(Object.assign(new MouseEvent('pointerup'), { pointerId: 1 }));
  button.dispatchEvent(new MouseEvent('click', { detail: 1 }));
  expect(start).toHaveBeenCalledWith(true);
  expect(stop).toHaveBeenCalledWith('manual');
  expect(toggle).not.toHaveBeenCalled();
  ui.destroy();
});

test('reports a failed request and unsaved changes even with a hidden subscriber', async () => {
  const { draft, adapter, session, onPending } = fixture();
  await draft.load();
  const listener = jest.fn();
  session.subscribe(listener, () => false);
  adapter.write.mockRejectedValueOnce(new Error('permission'));
  draft.replace('preserve');
  await draft.flush();
  session.notify();
  session.notify();
  expect(onPending).toHaveBeenCalledTimes(1);
  expect(onPending).toHaveBeenCalledWith('session.writeError');
  jest.spyOn(ObsidianHttpClient, 'postFormData').mockRejectedValue(new Error('offline'));
  session.enqueue(blob, options, false);
  await jest.advanceTimersByTimeAsync(1);
  expect(onPending).toHaveBeenCalledTimes(2);
  expect(onPending).toHaveBeenLastCalledWith('session.pending');
  expect(session.pending?.hold).toBe('failed');
  expect(listener).toHaveBeenCalled();
});

test.each([true, false])('reload waits for pending note creation (success=%s)', async success => {
  const { draft, session, adapter, actions, view } = fixture('waiting');
  await draft.load();
  const created = deferred<object>();
  view.app.vault.create.mockReturnValue(created.promise);
  const inserting = actions.insertToNote();
  actions.close();
  session.dispose();
  const reopened = new DraftManager(adapter, '.custom/plugins/voice-input', true, jest.fn(), jest.fn());
  const loading = reopened.load();
  await jest.advanceTimersByTimeAsync(1);
  expect(reopened.state).toBe('loading');
  created.resolve(success ? {} : Promise.reject(new Error('create failed')));
  await Promise.all([inserting, loading]);
  expect(reopened.text).toBe(success ? '' : 'waiting');
});

test.each([true, false])('handles a short press outside the button (capture=%s)', captured => {
  const { view, actions, plugin } = fixture();
  const ui = new VoiceInputViewUI({ ...view, actions, plugin } as never, document.createElement('div'));
  const button = document.createElement('button');
  button.setPointerCapture = jest.fn(() => {
    if (!captured) throw new DOMException('No pointer');
  });
  ui.recordButton = button;
  const toggle = jest.spyOn(actions, 'toggleRecording').mockResolvedValue();
  ui['setupRecordButtonHandlers']();
  button.dispatchEvent(Object.assign(new MouseEvent('pointerdown'), { pointerId: 1 }));
  if (captured) button.dispatchEvent(Object.assign(new MouseEvent('pointerup', { clientX: 55 }), { pointerId: 1 }));
  button.dispatchEvent(new MouseEvent('click', { detail: 1 }));
  expect(toggle).toHaveBeenCalledTimes(captured ? 0 : 1);
  ui.destroy();
});

test('waits for final data from an inactive recorder before resolving', async () => {
  const audio = new AudioRecorder({ useVAD: false, onFailure: jest.fn(), onAutoStop: jest.fn() });
  const device = { state: 'inactive', onstop: jest.fn(), stop: jest.fn() };
  const chunks = [blob];
  Object.assign(audio, { isRecording: true, mediaRecorder: device, chunks });
  const pending = audio.stopRecording();
  expect(audio.stopRecording()).toBe(pending);
  chunks.push(blob);
  device.onstop();
  expect((await pending)?.size).toBe(blob.size * 2);
  expect(device.stop).not.toHaveBeenCalled();
  audio.dispose();
  expect(jest.getTimerCount()).toBe(0);
});

test('disposing while waiting for a stop event settles the operation and frees its timer', async () => {
  const audio = new AudioRecorder({ useVAD: false, onFailure: jest.fn(), onAutoStop: jest.fn() });
  Object.assign(audio, { isRecording: true, mediaRecorder: { state: 'inactive', stop: jest.fn() } });
  const pending = audio.stopRecording();
  audio.dispose();
  expect(await pending).toBeNull();
  expect(jest.getTimerCount()).toBe(0);
});

test.each([false, true])('a failed deletion during disable requires a decision after reload (restore=%s)', async restore => {
  const { adapter } = fixture('already inserted');
  let marker: unknown = null;
  const local = {
    loadLocalStorage: () => marker,
    saveLocalStorage: jest.fn((_name: string, value: unknown) => { marker = value; })
  };
  const open = () => new DraftManager(adapter, '.custom/plugins/voice-input', true, jest.fn(), jest.fn(), local);
  const old = open();
  await old.load();
  expect(old.beginInsertion()).toBe(true);
  old.dispose();
  adapter.remove.mockRejectedValueOnce(new Error('permission'));
  const next = open();
  const reading = next.load();
  old.finishInsertion(true);
  await reading;
  expect(next.state).toBe('clearFailed');
  expect(next.saveFailed).toBe(true);
  expect(next.text).toBe('');
  expect(next.beginInsertion()).toBe(false);
  expect(marker).toBe('.custom/plugins/voice-input/draft.txt');
  await next.resolveLegacy(restore);
  expect(marker).toBeNull();
  expect(next.state).toBe('ready');
  expect(next.text).toBe(restore ? 'already inserted' : '');
  const last = open();
  await last.load();
  expect(last.text).toBe(next.text);
});

test.each([500, 1500, 2000, 3500, 10000, 10500, 29500, 30000])('stops only after speech and %i ms of silence', ms => {
  const vad = new VADProcessor();
  let speech = 0;
  const mode = jest.fn();
  Object.assign(vad, { bufferPtr: 2, vadInstance: 1, fvadModule: {
    HEAP16: new Int16Array(481), _fvad_process: () => speech, _fvad_set_mode: mode
  } });
  const process = (frames: number) => vad.process(new Float32Array(480 * frames), 16000, ms);
  expect(process(350)).toBeNull();
  speech = 1;
  expect(process(4)).toBe('speech');
  speech = 0;
  for (let frame = 1; frame < Math.ceil(ms / 30); frame++) {
    expect(process(1)).not.toBe('stop');
  }
  expect(process(1)).toBe('stop');
  expect(mode).not.toHaveBeenCalled();
});

test('uses the bundled VAD and locks the selected delay at recording start', async () => {
  const { actions, plugin, draft } = fixture();
  await draft.load();
  plugin.settings.vadMode = 'local';
  plugin.settings.autoStopSilenceDuration = 3500;
  const setMode = jest.fn(() => 0);
  jest.mocked(createFvadModule).mockResolvedValueOnce({
    _fvad_new: () => 1, _fvad_set_mode: setMode, _fvad_set_sample_rate: () => 0,
    _malloc: () => 2, _free: jest.fn(), _fvad_free: jest.fn(), _fvad_process: () => 0,
    HEAP16: new Int16Array(481)
  });
  const start = jest.spyOn(AudioRecorder.prototype, 'startRecording').mockResolvedValue();
  await actions.startRecording();
  const recorder = start.mock.instances[0] as unknown as AudioRecorder;
  plugin.settings.autoStopSilenceDuration = 500;
  const vad = Reflect.get(recorder, 'vadProcessor') as VADProcessor;
  await vad.initialize();
  expect(createFvadModule).toHaveBeenCalledWith(expect.objectContaining({
    wasmBinary: new Uint8Array([0, 97, 115, 109]), locateFile: expect.any(Function)
  }));
  expect(setMode).toHaveBeenCalledWith(1, 2);
  const process = jest.spyOn(vad, 'process').mockReturnValue(null);
  Object.assign(recorder, { isRecording: true, sampleRate: 16000 });
  Reflect.get(recorder, 'processAudioData').call(recorder, new Float32Array(480));
  Object.assign(recorder, { isRecording: false });
  expect(process).toHaveBeenCalledWith(expect.any(Float32Array), expect.any(Number), 3500);
  await actions.cancelRecording();
});

test('on VAD initialization failure neither opens the microphone nor sends a recording', async () => {
  const { actions, plugin, draft, session } = fixture();
  await draft.load();
  plugin.settings.vadMode = 'local';
  plugin.settings.autoStopSilenceDuration = 500;
  const getUserMedia = jest.fn();
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  jest.mocked(createFvadModule).mockClear().mockRejectedValueOnce(new Error('Unavailable'));
  const post = jest.spyOn(ObsidianHttpClient, 'postFormData');
  await actions.startRecording();
  expect(createFvadModule).toHaveBeenCalled();
  expect(getUserMedia).not.toHaveBeenCalled();
  expect(post).not.toHaveBeenCalled();
  expect(session.count).toBe(0);
  expect(session.available).toBe(true);
});

test.each([
  { pushToTalk: false, delay: 0 },
  { pushToTalk: true, delay: 30000 }
])('skips silence detection when off or during push-to-talk (%p)', async ({ pushToTalk, delay }) => {
  const { actions, plugin, draft } = fixture();
  await draft.load();
  plugin.settings.vadMode = 'local';
  plugin.settings.autoStopSilenceDuration = delay;
  const start = jest.spyOn(AudioRecorder.prototype, 'startRecording').mockResolvedValue();
  await actions.startRecording(pushToTalk);
  const recorder = start.mock.instances[0] as unknown as AudioRecorder;
  expect(Reflect.get(recorder, 'vadProcessor')).toBeNull();
  await actions.cancelRecording();
});

test('requires continuous silence after a gap in analyser samples', () => {
  const vad = new VADProcessor();
  let speech = 1;
  Object.assign(vad, { bufferPtr: 2, vadInstance: 1, fvadModule: {
    HEAP16: new Int16Array(481), _fvad_process: () => speech
  } });
  const process = (ms: number) => vad.process(new Float32Array(ms * 16), 16000, 500);
  expect(process(120)).toBe('speech');
  speech = 0;
  expect(process(495)).not.toBe('stop');
  vad.resetContinuity();
  expect(process(495)).not.toBe('stop');
  expect(process(15)).toBe('stop');
});

test.each([
  { muted: true, readyState: 'live' },
  { muted: false, readyState: 'ended' },
  undefined
])('holds an automatic stop when the microphone is unavailable (%p)', track => {
  const onAutoStop = jest.fn();
  const onFailure = jest.fn();
  const audio = new AudioRecorder({ useVAD: false, onFailure, onAutoStop });
  Object.assign(audio, { isRecording: true, stream: { getAudioTracks: () => [track] } });
  Reflect.get(audio, 'requestAutoStop').call(audio, 'max-duration');
  expect(onAutoStop).not.toHaveBeenCalled();
  expect(onFailure).toHaveBeenCalledTimes(1);
});

test('draft edits still work before the vault-local storage API was introduced', async () => {
  const { adapter } = fixture('draft');
  const local = { loadLocalStorage: jest.fn(), saveLocalStorage: jest.fn() };
  const draft = new DraftManager(adapter, '.custom/plugins/voice-input', true, jest.fn(), jest.fn(), local);
  const api = jest.mocked(requireApiVersion);
  api.mockImplementation(version => version !== '1.8.7');
  try {
    await draft.load();
    expect(draft.text).toBe('draft');
    draft.replace('edited');
    await draft.flush();
    expect(draft.saveFailed).toBe(false);
    expect(adapter.write).toHaveBeenCalledWith('.custom/plugins/voice-input/draft.txt', 'edited');
    draft.replace('');
    await draft.flush();
    expect(adapter.remove).toHaveBeenCalled();
    expect(local.loadLocalStorage).not.toHaveBeenCalled();
    expect(local.saveLocalStorage).not.toHaveBeenCalled();
  } finally {
    api.mockReturnValue(true);
  }
});
