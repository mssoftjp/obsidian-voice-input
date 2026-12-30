# Changelog

## [0.10.1] - 2026-12-30

### Fixed

- Refreshing settings after a dictionary import now shows only the current dictionary. Edits no longer go to an outdated copy.
- The dictionary file picker opens in the active window. Exporting a dictionary cleans up the download link even if the download fails.
- Closing the audio level meter leaves other recording controls in place. A failed waveform initialization no longer leaves a blank canvas.
- Language detection and slider labels now use APIs available in your version of Obsidian. The minimum supported desktop version remains 1.8.0.

## [0.10.0] - 2026-12-30

### Added

- Turn off **Line break** beside **Dictionary correction** to join recordings in the draft without adding spaces or line breaks. The default keeps a blank line between recordings.
- Voice activity detection now runs on your device with WebRTC VAD built into the plugin. No separate download is required.
- Use the **Stop automatically on silence** slider to send a recording after a pause following speech. Choose 0 seconds (off by default) or 0.5 to 30 seconds in half-second steps. Push-to-talk ignores pauses.
- Search for voice input settings in Obsidian 1.13 and later.

### Changed

- Settings for `gpt-4o-transcribe` and `gpt-4o-mini-transcribe` migrate automatically to `gpt-transcribe`. OpenAI [plans to retire both older models on February 26, 2027](https://developers.openai.com/api/docs/deprecations). The [estimated price of $0.0045 per minute](https://developers.openai.com/api/docs/models/gpt-transcribe) is higher than the rate for `gpt-4o-mini-transcribe`. An OpenAI API account with billing is required.
- The dictionary correction switch is now next to the settings button. The sidebar and settings no longer show a fixed transcription model.
- Automatic stopping is off by default. A previously enabled local detector stays enabled only if its file matches the bundled version. The plugin leaves old files untouched.
- On upgrade, choose whether to restore or discard an existing draft. Draft text stays in the plugin folder in plain text. New keys use OS encryption where available. Otherwise the new key lasts for the session.

### Fixed

- Closing the view stops the microphone. Reopen it to send or discard an interrupted recording. Submitted recordings keep their order. If a request fails, you can retry or discard it. Retrying after a timeout may incur a second charge.
- Inserting text preserves later recordings and concurrent edits. Drafts work on desktop Obsidian 1.8.0 and later. On 1.8.7 and later, a failed deletion can also be resolved after reopening.
- The recording language and local dictionary are captured at the start of each recording.

### Removed

- Removed the separate VAD installation step and the inactive server detection setting. Existing server detection settings migrate to off.

## [0.9.5] - 2026-05-17

### Changed

- Removed dynamic script injection from local VAD loading and improved plugin compliance checks.

## [0.9.4] - 2026-05-17

### Changed

- Updated CI actions and aligned the plugin types with Obsidian 1.8.

## [0.9.3] - 2025-12-26

### Added

- Added distribution artifact checks and manifest linting.

## [0.9.2] - 2025-12-14

### Fixed

- Refreshed the cancel button translation when changing languages.

## [0.9.1] - 2025-11-15

### Fixed

- Wait for voice detector uploads and dictionary saves to complete.

## [0.9.0] - 2025-10-04

### Changed

- Integrated transcription prompts and dictionary correction across Japanese, English, Chinese and Korean.

## [0.8.0] - 2025-08-10

### Added

- Initial release.

[0.10.1]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.10.1
[0.10.0]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.10.0
[0.9.5]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.9.5
[0.9.4]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.9.4
[0.9.3]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.9.3
[0.9.2]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.9.2
[0.9.1]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.9.1
[0.9.0]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.9.0
[0.8.0]: https://github.com/mssoftjp/obsidian-voice-input/releases/tag/0.8.0
