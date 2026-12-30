import { TextEncoder } from 'util';
import { requestUrl } from 'obsidian';
import { TranscriptionService } from '../../../../src/core/transcription/TranscriptionService';

const send = requestUrl as jest.Mock;
const audio = new Blob(['synthetic'], { type: 'audio/webm' });
const service = new TranscriptionService('test-only');
beforeAll(() => {
  Object.defineProperty(globalThis, 'TextEncoder', { value: TextEncoder });
  Object.defineProperty(File.prototype, 'arrayBuffer', {
    value: () => Promise.resolve(new TextEncoder().encode('synthetic').buffer)
  });
});
beforeEach(() => send.mockReset());

test.each(['ja', 'en', 'zh', 'ko'])('serializes a single %s hint without legacy fields', async lang => {
  send.mockResolvedValue({ status: 200, json: { text: 'hello', languages: [{ code: lang }] } });
  const result = await service.transcribeAudio(audio, lang);
  expect(result).toMatchObject({ language: lang, model: 'gpt-transcribe', text: 'hello' });
  expect(send).toHaveBeenCalledTimes(1);
  const [request] = send.mock.calls[0];
  expect(request).toMatchObject({ url: 'https://api.openai.com/v1/audio/transcriptions', method: 'POST', throw: false });
  const body = Buffer.from(request.body).toString();
  expect(body.match(/\bname="[^"]+"/gu)).toEqual(['name="file"', 'name="model"', 'name="response_format"', 'name="languages[]"']);
  expect(body).toContain('filename="audio.webm"\r\nContent-Type: audio/webm\r\n\r\nsynthetic');
  expect(body).toContain('name="model"\r\n\r\ngpt-transcribe\r\n');
  expect(body).toContain('name="response_format"\r\n\r\njson\r\n');
  expect(body).toContain('name="languages[]"\r\n\r\n' + lang + '\r\n');
});

test('cancellation while building the request prevents upload', async () => {
  const controller = new AbortController();
  const work = service.transcribeAudio(audio, 'en', controller.signal);
  controller.abort();
  await expect(work).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});

test.each([
  [401, {}, 'INVALID_API_KEY'], [403, {}, 'FORBIDDEN'],
  [429, {}, 'RATE_LIMITED'],
  [429, { error: { code: 'insufficient_quota' } }, 'API_QUOTA_EXCEEDED'],
  [429, { error: { code: 'rate_limit_exceeded' } }, 'RATE_LIMITED'],
  [503, {}, 'NETWORK_ERROR'], [200, {}, 'TRANSCRIPTION_FAILED'],
  [200, { text: 0 }, 'TRANSCRIPTION_FAILED'], [200, null, 'TRANSCRIPTION_FAILED']
])('classifies HTTP %i with %j', async (status, json, type) => {
  send.mockResolvedValue({ status, json });
  await expect(service.transcribeAudio(audio, 'ja')).rejects.toMatchObject({ type });
});

test('retains HTTP status when the provider returns HTML', async () => {
  send.mockResolvedValue({ status: 403, get json() { throw new SyntaxError(); } });
  await expect(service.transcribeAudio(audio, 'ja')).rejects.toMatchObject({ type: 'FORBIDDEN' });
});
