/**
 * English translation resource
 */
import { TranslationResource } from '../interfaces';

export const en: TranslationResource = {
    session: {
        clearFailed: 'A cleared draft remains on disk. Retry deletion or restore the saved text.',
        interrupted: 'Recording was interrupted. Any recovered audio will be held for review.',
        pending: 'Reopen the voice input view to review pending audio before exiting.',
        invalidDictionary: 'The saved dictionary is invalid. Repair the dictionary in data.json and reload the plugin. No data was overwritten.',
        optionSaveFailed: 'Could not save the setting. The change may be lost after restarting.',
        keySaveFailed: 'Could not save this key change. Check write access before restarting.',
        chooseNote: 'Select the destination note first. Your draft is intact.',
        focusFailed: 'The text was inserted but the editor could not be focused.',
        settingsUnavailable: 'Cannot open the settings panel.',
        forbidden: 'Access denied. Check project and key permissions.',
        removeKey: 'Remove saved key',
        temporaryKey: 'This key is temporary. After restart, any previously saved key will apply.',
        lockedKey: 'Cannot decrypt the saved key on this device. The saved value is intact.',
        legacy: 'A draft from an earlier version was found. Restore it or delete it permanently?',
        restore: 'Restore',
        discard: 'Discard',
        readError: 'Cannot load the draft. Check folder access and retry.',
        writeError: 'Draft changes are unsaved. Retry before quitting.',
        retry: 'Retry',
        send: 'Send',
        closed: 'Recording stopped. Choose whether to send it. Unsent audio is lost on restart or disable.',
        failed: 'Audio is kept in memory only. Retrying may incur another charge.',
        keyChanged: 'The API key changed. Send this recording using the current key?',
        editMode: 'Switch the target note to editing mode to insert text.',
        insertFailed: 'Could not insert text. Your draft is intact.',
        openFailed: 'Note created but could not be opened.',
    },
    error: {
        api: {
            noKey: 'OpenAI API key is not set',
            invalidKey: 'Invalid API key format',
            invalidKeyDetail: 'Invalid API key format. Please enter an API key starting with sk-',
            connectionFailed: 'Failed to connect to API',
            quotaExceeded: 'API quota exceeded',
            rateLimited: 'API rate limit reached. Please wait and try again.',
            unauthorized: 'Invalid API key. Please check your settings.'
        },
        audio: {
            micPermission: 'Microphone access permission required',
            micNotFound: 'Microphone not found',
            micInitFailed: 'Failed to initialize microphone',
            recordingFailed: 'Failed to start recording',
            audioContextFailed: 'Failed to create audio context'
        },
        transcription: {
            failed: 'Transcription failed',
            emptyResult: 'Transcription result is empty',
            serviceInitFailed: 'Failed to initialize service'
        },
        file: {
            createFailed: 'Failed to create file',
            notFound: 'File not found',
            wasmLoadFailed: 'Failed to load WebAssembly module'
        },
        general: {
            unknown: 'An unknown error occurred',
            network: 'Network error occurred',
            timeout: 'Request timed out',
            error: 'An error occurred',
            fatal: 'A fatal error occurred in the plugin. Please restart.',
            warning: 'Warning',
            default: 'A problem occurred during processing.'
        }
    },
    status: {
        idle: 'Status: idle',
        memoCleared: 'Status: memo cleared',
        clipboardCopied: 'Status: copied to clipboard',
        noteInserted: 'Status: inserted into note',
        noteAppended: 'Status: appended to end of note',
        cleanupInProgress: 'Status: processing...',
        cleanupCompleted: 'Status: processing completed',
        draftRestored: 'Status: previous draft restored',
        recording: {
            preparing: 'Status: preparing to record...',
            micInit: 'Status: initializing microphone...',
            recording: 'Status: recording...',
            stopped: 'Status: stopped',
            cancelled: 'Status: cancelled',
            vadSpeech: 'Status: speech detected',
            vadSilence: 'Status: silence detected'
        },
        processing: {
            transcribing: 'Status: transcribing...',
            correcting: 'Status: correcting...',
            completed: 'Status: completed',
            waiting: 'Status: waiting'
        },
        transcription: {
            vadAutoStopped: 'Status: auto-stopped due to silence',
            maxDurationReached: 'Status: maximum duration reached',
            audioTooShort: 'Status: audio is too short',
            noAudioDetected: 'Status: no audio detected'
        },
        warning: {
            noTextToClear: 'Status: no text to clear',
            noTextToCopy: 'Status: no text to copy',
            noTextToCleanup: 'Status: no text to process',
            noTextToInsert: 'Status: no text to insert',
            clearConfirm: 'Status: press again to clear'
        },
        error: 'Status: error'
    },
    notification: {
        success: {
            copied: 'Copied to clipboard',
            inserted: 'Text inserted into note',
            cleared: 'Memo cleared',
            cleanupDone: 'Processing completed',
            newNoteCreated: 'New note created',
            dictionaryExported: 'Dictionary exported successfully',
            dictionaryImported: 'Dictionary imported successfully',
            apiKeyValid: 'Connected to the model list. Transcription access is untested.'
        },
        warning: {
            noTextToCopy: 'No text to copy',
            noTextToInsert: 'No text to insert',
            noTextToClear: 'No text to clear',
            noTextToCleanup: 'No text to process',
            enterApiKey: 'Please enter an API key',
            serviceInitFailed: 'Service initialization failed',
            audioTooShort: 'Audio is too short',
            noAudioDetected: 'No audio detected',
            vadMigration: 'Auto-stop remains off because speech detection was previously unavailable. You can enable it in settings.',
            vadFailed: 'Speech detection failed. Turn off automatic stopping and try recording again.'
        },
        error: {
            clipboardFailed: 'Failed to copy to clipboard',
            apiKeyInvalid: 'Error: API key validation failed',
            testError: 'Error occurred during test',
            cleanupFailed: 'Processing failed: {error}',
            dictionaryParseFailed: 'Failed to parse dictionary: {error}',
            dictionaryImportFailed: 'Import failed: ',
            noDictionaryData: 'No dictionary data to export',
            dictionaryExportFailed: 'Failed to export dictionary'
        }
    },
    ui: {
        help: {
            dictionaryFromComma: 'Enter multiple source patterns separated by commas (e.g., "pattern 1, pattern 2").'
        },
        commands: {
            openView: 'Open view'
        },
        buttons: {
            recordStart: 'Start voice input',
            recordStop: 'Stop voice input',
            recordPushToTalk: 'Keep speaking...',
            recordStopPushToTalk: 'Release to stop',
            recordPreparing: 'Preparing mic...',
            cleanup: 'Clean up',
            copy: 'Copy',
            insert: 'Insert to note',
            insertAtCursor: 'Insert at caret',
            append: 'Append to end',
            clear: 'Clear',
            cancel: 'Cancel',
            connectionTest: 'Test connection',
            testing: 'Testing...',
            testSuccess: 'Success',
            testFailed: 'Failed',
            reset: 'Reset to default',
            export: 'Export',
            import: 'Import'
        },
        placeholders: {
            textarea: 'Voice transcription will appear here...',
            apiKey: 'Starts with sk-...',
            language: 'Example: en'
        },
        titles: {
            main: 'Voice input',
            settings: 'Voice input'
        },
        settings: {
            apiKey: 'OpenAI API key',
            apiKeyDesc: 'OpenAI charges for transcription.',
            lineBreak: 'Line break',
            lineBreakDesc: 'Separate recordings with a blank line. Turn off to join them without adding spaces or line breaks.',
            dictionaryCorrection: 'Dictionary correction',
            dictionaryCorrectionDesc: 'Apply your custom dictionary to transcribed text.',
            maxRecordingDuration: 'Max recording duration',
            maxRecordingDurationDesc: 'Set the limit for each recording ({min} seconds to {max} minutes).',
            pluginLanguage: 'Plugin display language',
            pluginLanguageDesc: 'Choose the language for menus and buttons.',
            // Advanced settings
            languageLinking: 'Link UI and recognition languages',
            languageLinkingDesc: 'Turn this off to choose a recognition language different from the display language.',
            advancedTranscriptionLanguage: 'Recognition language',
            advancedTranscriptionLanguageDesc: 'Set the language for voice recognition independently.',
            customDictionary: 'Custom dictionary',
            customDictionaryDesc: 'Manage local dictionary replacements.',
            dictionaryDefinite: 'Definite corrections (max {max})',
            dictionaryImportExport: 'Dictionary import/export',
            dictionaryImportExportDesc: 'Import or export your correction dictionary as JSON',
            vadMode: 'Stop automatically on silence',
            vadModeDesc: 'After speech, a pause of this length stops recording and sends the audio to OpenAI. Set to 0 to turn off, or choose up to {max} seconds in {step}-second steps. Push-to-talk ignores pauses.',
            silenceValue: '{seconds} s',
            silenceOff: 'Off (0 s)'
        },
        options: {
            languageAuto: 'Auto',
            languageJa: 'Japanese',
            languageEn: 'English',
            languageZh: 'Chinese',
            languageKo: 'Korean'
        },
        tooltips: {
            copy: 'Copy to clipboard',
            insert: 'Insert at caret',
            insertAtCursor: 'Insert at caret position',
            append: 'Append to end of note',
            clear: 'Press twice to clear text area',
            settingsButton: 'Open settings'
        },
        units: {
            seconds: 'Seconds',
            minutes: 'Minutes'
        },
        labels: {
            from: 'From',
            fromMultiple: 'From (comma-separated)',
            to: 'To',
            context: 'Context keywords'
        }
    }
};
