# Voice Input for Obsidian

Dictate notes in Japanese, English, Chinese or Korean. Voice Input records on the desktop and sends the recording to OpenAI for transcription when you stop.

[日本語](#日本語)

[Changelog](CHANGELOG.md)

## Installation

Use Obsidian desktop 1.8.0 or later with a microphone, an internet connection and an OpenAI API account with billing and transcription access. Install the community plugin or copy `main.js`, `manifest.json` and `styles.css` from the release into your vault’s plugin directory (normally `.obsidian/plugins/voice-input/`). Restart Obsidian and enable Voice Input, then enter your API key in the plugin settings.

Voice Input uses OpenAI’s `gpt-transcribe` model. OpenAI bills for transcription at its current rate, [about $0.0045 per minute](https://developers.openai.com/api/docs/models/gpt-transcribe). The connection test checks access to the model list. Transcription permissions and credits are checked when you send audio.

### Upgrading from 0.9.5

- OpenAI plans to [retire `gpt-4o-transcribe` and `gpt-4o-mini-transcribe` on February 26, 2027](https://developers.openai.com/api/docs/deprecations). Both settings switch automatically to `gpt-transcribe`, so the model selector is gone. If you used `gpt-4o-mini-transcribe`, the estimated cost per minute increases.
- The old server-side voice detection setting had no effect and migrates to Off.
- If the plugin finds a draft from an earlier version, choose whether to restore it or permanently discard it.

## Recording and editing

1. Click the microphone icon in the ribbon or run the **Open view** command (`open-view`).
2. Click **Start voice input** to begin and click again to stop and send. For push-to-talk, hold the button and release to send. Releasing during microphone setup cancels the start. **Cancel** discards a recording without sending it.
3. Edit the text, copy it, insert it at the caret or append it to the end. Insertion uses the current or last focused open Markdown note. Switch a reading view to editing mode first, or select a note if the target is ambiguous. With no Markdown note open, the plugin creates a timestamped `Voice-Memo-*.md` note. Successful insertion clears the inserted text from the draft.
4. Closing the view during recording stops the microphone. Reopen the view to send or discard the audio. Previously submitted recordings finish in order, even with the view closed. A failed recording blocks the queue until you retry or discard it. A timeout can occur after OpenAI receives the audio, so retrying could incur a second charge. The plugin never retries automatically.

**Line break** and **Dictionary correction** are next to the gear icon and in settings. By default, a blank line separates recordings in the draft. Turn off **Line break** to join the text without adding spaces or line breaks. This leaves existing text and the spacing used by **Append to end** unchanged. Dictionary corrections run on your device.

The recognition language follows the plugin’s display language by default. Turn off linking in settings to choose a different language. Each recording uses the language, line break and dictionary settings in effect when it starts. The maximum recording duration defaults to 5 minutes and can be set from 30 seconds to 10 minutes.

The **Stop automatically on silence** slider defaults to **0 seconds (off)**. Choose a pause from 0.5 to 30 seconds in half-second steps. Once you’ve spoken, a pause of that length stops the recording and sends the audio to OpenAI. Changes apply to the next recording. The recording limit still applies. Push-to-talk ignores pauses until you release the button or reach the limit.

WebRTC voice activity detection is built into the plugin and runs on your device, with no separate download required. During migration, automatic stopping stays enabled only if the previously enabled `fvad.wasm` matches the bundled version. The old file is never executed or removed. If you sync plugin settings, the migration result can apply to other devices too.

## Privacy and recovery

- Audio stays in memory until processed or discarded. Disabling the plugin or exiting Obsidian discards pending audio. An upload already in progress cannot be withdrawn.
- Audio and the language hint go to `https://api.openai.com/v1/audio/transcriptions`. The connection test calls `https://api.openai.com/v1/models`. Both use authenticated HTTPS through Obsidian. See [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data). The plugin sends no telemetry or ads.
- A plain text draft is saved in the plugin directory as `draft.txt` after edits and on blur. Clearing it removes the file. On Obsidian 1.8.7 or later, if deletion fails, a vault-local marker records the pending deletion without copying the text, so you can retry or restore the file on reopening. On older versions, retry before closing to avoid reopening a stale draft. If a save fails, copy the text or retry before exiting. Sync or backup tools may copy this file and plugin settings.
- New keys are saved using OS-backed Electron safeStorage when available. Otherwise the new key lasts only until the plugin unloads, and any earlier saved key remains in place. Older obfuscated or plain keys remain readable. Re-enter them on a supported system to encrypt them. Use the remove button to delete a saved key, including one that cannot be decrypted on this device.
- Only the Copy button writes to the clipboard. Insertion failures leave the draft available.

## Build and verify

Use Node.js 22.13 or later in the 22.x line, or Node.js 24 or later. From a clean checkout, run the following commands.

```sh
npm ci --ignore-scripts
npm audit --audit-level=high
npm run check:prepr
```

The checks run lint, TypeScript, tests, a production build and a local detector smoke test. The installable files are `main.js`, `manifest.json` and `styles.css` in `build/latest/`. No vault, microphone or API key is needed. The local deployment and unused-code analysis commands rely on optional maintainer scripts outside the distribution.

## 日本語

Voice Inputは、日本語、英語、中国語、韓国語の音声をObsidianで録音し、停止後にOpenAIで文字起こしするデスクトップ用プラグインです。

### インストール

Obsidianデスクトップ版1.8.0以降、マイク、インターネット接続、課金設定と文字起こし権限のあるOpenAI APIアカウントが必要です。コミュニティプラグインから導入するか、リリースの`main.js`、`manifest.json`、`styles.css`をVault内のプラグインフォルダ（通常は`.obsidian/plugins/voice-input/`）に配置します。Obsidianを再起動してプラグインを有効にし、設定画面にAPIキーを入力してください。

文字起こしにはOpenAIの`gpt-transcribe`を使用します。API利用料はOpenAIの最新料金に基づき、[目安は1分あたり約0.0045米ドル](https://developers.openai.com/api/docs/models/gpt-transcribe)です。接続テストで確認できるのはモデル一覧へのアクセスのみで、文字起こしの権限と利用残高は音声の送信時に確認されます。

### 0.9.5からの移行

- OpenAIは`gpt-4o-transcribe`と`gpt-4o-mini-transcribe`の提供を[2027年2月26日に終了する予定](https://developers.openai.com/api/docs/deprecations)です。どちらを使っていた場合も`gpt-transcribe`へ自動で移行し、モデルの選択欄はなくなります。`gpt-4o-mini-transcribe`を使っていた場合は、1分あたりの料金が上がります。
- 動作に影響していなかった従来のサーバー無音検出設定はオフへ移行します。
- 旧版の下書きが見つかった場合は、復元するか完全に削除するかを選びます。

### 録音と編集

1. リボンのマイクアイコンか、コマンド「ビューを開く」（`open-view`）でビューを開きます。
2. 「音声入力開始」をクリックして録音を始め、もう一度クリックすると停止して送信します。長押しで録音し、離すと送信します。マイクの準備中に離した場合は録音を取り消します。「キャンセル」は送信せずに録音を破棄します。
3. 文字起こし結果を編集し、コピー、カーソル位置への挿入、末尾への挿入ができます。挿入先は現在または直前に選択した開いているMarkdownノートです。閲覧モードのノートは編集モードに切り替えてください。挿入先が特定できない場合はノートを先に選択します。Markdownノートを開いていない場合は日時付きの`Voice-Memo-*.md`を作成します。挿入に成功すると、挿入した分だけ下書きから消えます。
4. 録音中にビューを閉じるとマイクが止まります。再度開いて「送信」か「破棄」を選びます。すでに送信した録音はビューを閉じた後も順番に処理されます。通信に失敗した場合は「再試行」か「破棄」を選ぶまで後続の処理を保留します。タイムアウトはOpenAI側で音声を受信した後に起きる場合があり、再試行で重複課金される可能性があるため、自動再試行はしません。

「改行」と「辞書補正」は歯車アイコンの左側か、設定画面で切り替えられます。「改行」は初期設定でオンです。下書きでは録音ごとに空行が1行入ります。オフにすると改行や空白を加えずに続けて入力します。入力済みの文章や「末尾に挿入」でノートに追加する際の区切りは変わりません。辞書補正は端末内で行います。

認識言語は初期設定でプラグインの表示言語に連動します。設定画面で連動をオフにすると別の言語を指定できます。認識言語、改行、辞書補正には録音開始時の設定を使います。最大録音時間は初期値が5分で、30秒から10分まで変更できます。

「無音で自動停止」のスライダーは初期値が「オフ（0秒）」です。待ち時間は0.5〜30秒の範囲で0.5秒刻みに設定できます。話した後に指定した秒数だけ無音が続くと、録音を停止して音声をOpenAIに送信します。変更は次の録音から反映されます。無音での停止がオフでも「最大録音時間」は有効です。長押し中は無音で停止せず、ボタンを離すか録音上限に達すると送信します。

音声検出にはプラグイン内蔵のWebRTC VADを使用し、端末内で処理します。追加のダウンロードは不要です。旧版でローカル検出を選んでいた場合は、移行時に一度だけ`fvad.wasm`を内蔵版と照合し、一致した場合のみオンで引き継ぎます。旧ファイルの実行や削除は行いません。設定を同期している場合、移行結果はほかの端末にも反映されることがあります。

### プライバシーと復旧

- 録音は処理または破棄するまでメモリ内にのみ保持します。プラグインの無効化やObsidianの終了で保留中の音声は消えます。すでに開始した送信は撤回できません。
- 音声と認識言語を`https://api.openai.com/v1/audio/transcriptions`に送信します。接続テストでは`https://api.openai.com/v1/models`を利用します。どちらもObsidian経由の認証付きHTTPS通信です。[OpenAIのデータ管理](https://developers.openai.com/api/docs/guides/your-data)もご確認ください。利用状況の収集や広告配信は行いません。
- 下書きは編集後や入力欄から離れたときにプラグインフォルダの`draft.txt`へ平文で保存し、クリアすると削除します。Obsidian 1.8.7以降で削除に失敗した場合は本文を複製せず、削除待ちの印だけを端末内にVault別に記録するため、再表示時に削除の再試行か本文の復元を選べます。1.8.6以前では古い下書きが再表示されることがあるため、終了前に削除を再試行してください。保存に失敗した場合は終了前に再試行するかコピーしてください。同期やバックアップの設定によっては下書きや設定もコピーされます。
- 新しいAPIキーはOSの暗号化機能が使える場合に保存します。使えない場合はプラグインの終了まで有効で、以前の保存値は維持します。旧形式の難読化キーや平文キーは引き続き読み込めます。暗号化に対応した端末で再入力すると暗号化されます。復号できないキーも削除ボタンで消せます。
- クリップボードへの書き込みは「コピー」を押したときだけです。挿入に失敗した場合も下書きは残ります。

## ライセンス

MIT License - 詳細は[LICENSE](LICENSE)ファイルをご確認ください。

詳細なライセンス情報については [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) をご覧ください。

## 作者

**Musashino Software**

- GitHub: [@mssoftjp](https://github.com/mssoftjp)
- 支援: [Buy Me a Coffee](https://buymeacoffee.com/mssoft)

## 貢献

バグ報告や機能要望は[Issues](https://github.com/mssoftjp/obsidian-voice-input/issues)でお願いします。
