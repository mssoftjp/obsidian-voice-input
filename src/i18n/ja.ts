import { TranslationResource } from '../interfaces';

export const ja: TranslationResource = {
    session: {
        clearFailed: '消去した下書きがディスクに残っています。削除を再試行するか、保存された本文を復元してください。',
        interrupted: '録音が中断されました。回収できた音声は未送信で保留します。',
        pending: '終了前に音声入力ビューを開き、保留中の録音をご確認ください。',
        invalidDictionary: '保存した辞書に不正な項目があります。data.jsonの辞書を修正し、再読み込みしてください。保存内容は上書きしていません。',
        optionSaveFailed: '設定を保存できませんでした。今回の変更は再起動後に失われることがあります。',
        keySaveFailed: 'APIキーの変更を保存できません。再起動前に書き込み権限をご確認ください。',
        chooseNote: '挿入先のノートを選んでください。下書きは残っています。',
        focusFailed: '挿入は完了しましたが、カーソルか表示位置を移動できませんでした。',
        settingsUnavailable: '設定画面を開けません。',
        forbidden: 'アクセスが拒否されました。プロジェクトとキーの権限を確認してください。',
        removeKey: '保存したキーを削除',
        temporaryKey: 'このキーは今回のみ有効です。再起動後は以前の保存キーがあればそちらに戻ります。',
        lockedKey: 'この端末では保存したキーを復号できません。保存値は維持されています。',
        legacy: '旧版の下書きがあります。復元しますか？破棄すると元に戻せません。',
        restore: '復元',
        discard: '破棄',
        readError: '下書きを読み込めません。フォルダの権限を確認してください。',
        writeError: '下書きの変更を保存できませんでした。終了前に再試行してください。',
        retry: '再試行',
        send: '送信',
        closed: '未送信の録音があります。再起動やプラグインの無効化で消えます。',
        failed: '音声はメモリ内にのみ保持しています。再試行で重複課金される場合があります。',
        keyChanged: 'APIキーが変わりました。現在のキーでこの録音を送信しますか？',
        editMode: '挿入先のノートを編集モードにしてください。',
        insertFailed: '挿入できませんでした。下書きは残っています。',
        openFailed: 'ノートは作成されましたが、開けませんでした。',
    },
    error: {
        api: {
            noKey: 'OpenAI APIキーが設定されていません',
            invalidKey: '無効なAPIキー形式です',
            invalidKeyDetail: '無効なAPIキー形式です。sk-で始まるAPIキーを入力してください。',
            connectionFailed: 'APIへの接続に失敗しました',
            quotaExceeded: 'APIの利用上限に達しました',
            rateLimited: 'APIのレート制限に達しました。しばらく待ってから再試行してください。',
            unauthorized: 'APIキーが無効です。設定を確認してください。'
        },
        audio: {
            micPermission: 'マイクへのアクセス許可が必要です',
            micNotFound: 'マイクが見つかりません',
            micInitFailed: 'マイクの初期化に失敗しました',
            recordingFailed: '録音の開始に失敗しました',
            audioContextFailed: 'オーディオコンテキストの作成に失敗しました'
        },
        transcription: {
            failed: '文字起こしに失敗しました',
            emptyResult: '文字起こし結果が空です',
            serviceInitFailed: 'サービスの初期化に失敗しました'
        },
        file: {
            createFailed: 'ファイルの作成に失敗しました',
            notFound: 'ファイルが見つかりません',
            wasmLoadFailed: 'WebAssemblyモジュールの読み込みに失敗しました'
        },
        general: {
            unknown: '不明なエラーが発生しました',
            network: 'ネットワークエラーが発生しました',
            timeout: 'タイムアウトしました',
            error: 'エラーが発生しました',
            fatal: 'プラグインで致命的なエラーが発生しました。再起動してください。',
            warning: '警告',
            default: '処理中に問題が発生しました。'
        }
    },
    status: {
        idle: 'ステータス: 待機中',
        memoCleared: 'ステータス: メモをクリアしました',
        clipboardCopied: 'ステータス: クリップボードにコピーしました',
        noteInserted: 'ステータス: ノートに挿入しました',
        noteAppended: 'ステータス: ノートの末尾に挿入しました',
        cleanupInProgress: 'ステータス: 処理中...',
        cleanupCompleted: 'ステータス: 処理完了',
        draftRestored: 'ステータス: 前回の下書きを復元しました',
        recording: {
            preparing: 'ステータス: 録音準備中...',
            micInit: 'ステータス: マイク初期化中...',
            recording: 'ステータス: 録音中...',
            stopped: 'ステータス: 停止済み',
            cancelled: 'ステータス: キャンセルされました',
            vadSpeech: 'ステータス: 発話を検出',
            vadSilence: 'ステータス: 無音を検出'
        },
        processing: {
            transcribing: 'ステータス: 文字起こし中...',
            correcting: 'ステータス: 清書中...',
            completed: 'ステータス: 完了',
            waiting: '待機中'
        },
        transcription: {
            vadAutoStopped: 'ステータス: 無音検出により自動停止しました',
            maxDurationReached: 'ステータス: 最大録音時間に達しました',
            audioTooShort: 'ステータス: 音声が短すぎます',
            noAudioDetected: 'ステータス: 音声が検出されませんでした'
        },
        warning: {
            noTextToClear: 'ステータス: クリアするテキストがありません',
            noTextToCopy: 'ステータス: コピーするテキストがありません',
            noTextToCleanup: 'ステータス: 処理するテキストがありません',
            noTextToInsert: 'ステータス: 挿入するテキストがありません',
            clearConfirm: 'ステータス: もう一度押してクリア'
        },
        error: 'ステータス: エラー'
    },
    notification: {
        success: {
            copied: 'クリップボードにコピーしました',
            inserted: 'テキストをノートに挿入しました',
            cleared: 'メモをクリアしました',
            cleanupDone: '処理が完了しました',
            newNoteCreated: '新しいノートを作成しました',
            dictionaryExported: '辞書を正常にエクスポートしました',
            dictionaryImported: '辞書を正常にインポートしました',
            apiKeyValid: 'モデル一覧に接続できました。文字起こしの権限は未確認です。'
        },
        warning: {
            noTextToCopy: 'コピーするテキストがありません',
            noTextToInsert: '挿入するテキストがありません',
            noTextToClear: 'クリアするテキストがありません',
            noTextToCleanup: '処理するテキストがありません',
            enterApiKey: 'APIキーを入力してください',
            serviceInitFailed: 'サービスの初期化に失敗しました',
            audioTooShort: '音声が短すぎます',
            noAudioDetected: '音声が検出されませんでした',
            vadMigration: 'これまで無音検出を利用できなかったため、自動停止はオフのままです。設定から有効にできます。',
            vadFailed: '無音検出を開始できなかったため、録音を開始しませんでした。「無音で自動停止」をオフにして再度お試しください。'
        },
        error: {
            clipboardFailed: 'クリップボードへのコピーに失敗しました',
            apiKeyInvalid: 'エラー: APIキーの検証に失敗しました',
            testError: 'テスト中にエラーが発生しました',
            cleanupFailed: '処理に失敗しました: {error}',
            dictionaryParseFailed: '辞書の読み込みに失敗しました: {error}',
            dictionaryImportFailed: 'インポートに失敗しました: ',
            noDictionaryData: 'エクスポートする辞書データがありません',
            dictionaryExportFailed: '辞書のエクスポートに失敗しました'
        }
    },
    ui: {
        help: {
            dictionaryFromComma: '入力語はカンマ区切りで複数指定できます（例: パターン1, パターン2）。'
        },
        commands: {
            openView: 'ビューを開く'
        },
        buttons: {
            recordStart: '音声入力開始',
            recordStop: '音声入力停止',
            recordPushToTalk: '話し続けてください...',
            recordStopPushToTalk: '離すと停止',
            recordPreparing: 'マイク準備中...',
            cleanup: '清書',
            copy: 'コピー',
            insert: 'ノートに挿入',
            insertAtCursor: 'カーソル位置に挿入',
            append: '末尾に挿入',
            clear: 'クリア',
            cancel: 'キャンセル',
            connectionTest: '接続テスト',
            testing: 'テスト中...',
            testSuccess: '成功',
            testFailed: '失敗',
            reset: 'デフォルトに戻す',
            export: 'エクスポート',
            import: 'インポート'
        },
        placeholders: {
            textarea: 'ここに音声の文字起こしが表示されます...',
            apiKey: 'sk-...',
            language: 'ja'
        },
        titles: {
            main: 'Voice Input',
            settings: 'Voice Input 設定'
        },
        settings: {
            apiKey: 'OpenAI APIキー',
            apiKeyDesc: '文字起こしにはOpenAIのAPI利用料がかかります。',
            lineBreak: '改行',
            lineBreakDesc: '録音ごとに空行で区切ります。オフにすると、改行や空白を加えずに続けて入力します。',
            dictionaryCorrection: '辞書補正',
            dictionaryCorrectionDesc: '文字起こし結果にカスタム辞書の置換ルールを適用します。',
            maxRecordingDuration: '最大録音時間',
            maxRecordingDurationDesc: '1回の録音時間の上限（{min}秒〜{max}分）',
            pluginLanguage: 'プラグインの表示言語',
            pluginLanguageDesc: 'メニューやボタンに使う言語を選びます。',
            languageLinking: '認識言語を表示言語に合わせる',
            languageLinkingDesc: 'オフにすると、音声認識に使う言語を個別に選べます。',
            advancedTranscriptionLanguage: '音声認識言語',
            advancedTranscriptionLanguageDesc: '音声認識の言語を個別に設定します。',
            customDictionary: 'カスタム辞書',
            customDictionaryDesc: '文字起こし後の置換ルールを管理します。',
            dictionaryDefinite: '固定補正（最大{max}個）',
            dictionaryImportExport: '辞書のインポート/エクスポート',
            dictionaryImportExportDesc: '補正辞書をJSONファイルとしてインポート・エクスポート',
            vadMode: '無音で自動停止',
            vadModeDesc: '話した後に指定した秒数だけ無音が続くと、録音を停止して音声をOpenAIに送信します。0秒でオフ、最長{max}秒（{step}秒刻み）。長押し中は無効です。',
            silenceValue: '{seconds}秒',
            silenceOff: 'オフ（0秒）'
        },
        options: {
            languageAuto: '自動',
            languageJa: '日本語',
            languageEn: '英語',
            languageZh: '中国語',
            languageKo: '韓国語'
        },
        tooltips: {
            copy: 'クリップボードにコピー',
            insert: 'カーソル位置に挿入',
            insertAtCursor: 'カーソル位置に挿入',
            append: 'ノートの末尾に挿入',
            clear: '2回押してテキストエリアをクリア',
            settingsButton: '設定画面を開く'
        },
        units: {
            seconds: '秒',
            minutes: '分'
        },
        labels: {
            from: '入力語',
            fromMultiple: '入力語（カンマ区切り）',
            to: '修正語',
            context: '文脈キーワード'
        }
    }
};
