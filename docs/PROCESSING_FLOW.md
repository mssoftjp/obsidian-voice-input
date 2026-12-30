# Voice Input processing flow

1. Capture the microphone stream with MediaRecorder (WebM/Opus). Snapshot the language, dictionary, line break setting, recording limit and silence delay when recording starts.
2. For optional automatic stopping, feed a separate Web Audio analysis stream to WebRTC VAD. The build embeds the pinned binary in the plugin. The detector processes 30 ms frames at 16 kHz and does not trim the recording.
3. A delay of 0 seconds (the default) disables silence detection. Otherwise, stop after speech followed by the selected pause (0.5–30 seconds in half-second steps). Push-to-talk ignores pauses. Manual stops and the maximum recording duration still apply. Cancellation discards the audio. An interruption holds recovered audio for a user decision.
4. Queue completed recordings in order. Send each confirmed recording to OpenAI Audio Transcriptions with `gpt-transcribe` through Obsidian's `requestUrl`.
5. Apply optional dictionary corrections locally and add the result to the draft. Separate recordings with a blank line by default, or concatenate them directly when **Line break** is off. The user can copy the draft, insert it at the cursor, or append it to a note.
