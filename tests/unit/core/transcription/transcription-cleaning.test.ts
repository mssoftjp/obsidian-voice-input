import { TranscriptionService } from '../../../../src/core/transcription/TranscriptionService';
import { ObsidianHttpClient } from '../../../../src/utils/ObsidianHttpClient';

const post = jest.spyOn(ObsidianHttpClient, 'postFormData');
const service = new TranscriptionService('test');
const audio = new Blob(['synthetic']);

test.each([
  'One. Two. Repeat this word. After some time, repeat this word.',
  'yes yes yes yes yes yes', '2026 12 30 123456789 123456789',
  '「文字起こし開始」\n第一段落\n\n第二段落。', '你好，世界！你好，世界！',
  '첫째 문장. 둘째 문장.', 'A', '始', ' ', ''
])('preserves spoken content %j', async text => {
  post.mockResolvedValue({ status: 200, json: { text, languages: [] } });
  expect(await service.transcribe(audio, 'ja')).toMatchObject({ text: text.trim(), language: undefined });
});

test('only applies explicit dictionary rules and treats replacement tokens literally', async () => {
  post.mockResolvedValue({ status: 200, json: { text: 'a+b hello', languages: [{ code: 'ja' }, { code: 'en' }] } });
  const configured = new TranscriptionService('test', { definiteCorrections: [{ from: ['', 'a+b'], to: '$&' }] });
  expect(await configured.transcribe(audio, 'en')).toMatchObject({ text: '$& hello', language: undefined });
  configured.setTranscriptionCorrection(false);
  expect((await configured.transcribe(audio, 'en')).text).toBe('a+b hello');
});
