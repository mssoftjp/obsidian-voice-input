/**
 * Chinese translation resource
 */
import { TranslationResource } from '../interfaces';

export const zh: TranslationResource = {
    session: {
        clearFailed: '已清除的草稿仍在磁盘上。请重试删除或恢复已保存的文本。',
        interrupted: '录音中断，已恢复的音频将保留，等待确认。',
        pending: '请在退出前重新打开语音输入视图，检查待处理的录音。',
        invalidDictionary: '保存的词典无效。请修复data.json中的词典并重新加载插件。未覆盖已保存的数据。',
        optionSaveFailed: '无法保存设置。重启后可能会丢失本次更改。',
        keySaveFailed: '无法保存密钥更改，请在重启前检查写入权限。',
        chooseNote: '请先选择目标笔记，草稿已保留。',
        focusFailed: '已插入文本，但未能移动光标或切换到笔记。',
        settingsUnavailable: '无法打开设置面板。',
        forbidden: '访问被拒绝，请检查项目和密钥权限。',
        removeKey: '删除已保存的密钥',
        temporaryKey: '此密钥仅本次有效。重启后将恢复之前保存的密钥（如有）。',
        lockedKey: '此设备无法解密密钥，已保留保存的值。',
        legacy: '发现旧版本草稿。要恢复还是永久删除？',
        restore: '恢复',
        discard: '丢弃',
        readError: '无法读取草稿，请检查文件夹权限。',
        writeError: '草稿更改未保存。请在退出前重试。',
        retry: '重试',
        send: '发送',
        closed: '有未发送的录音，重启或禁用插件后将丢失。',
        failed: '录音仅保存在内存中。重试可能重复收费。',
        keyChanged: '密钥已更改。使用当前密钥发送此录音吗？',
        editMode: '请将目标笔记切换为编辑模式。',
        insertFailed: '无法插入文本，草稿已保留。',
        openFailed: '笔记已创建，但无法打开。',
    },
    error: {
        api: {
            noKey: 'OpenAI API密钥未设置',
            invalidKey: 'API密钥格式无效',
            invalidKeyDetail: 'API密钥格式无效。请输入以sk-开头的API密钥。',
            connectionFailed: '连接API失败',
            quotaExceeded: 'API配额已达上限',
            rateLimited: 'API请求频率受限。请稍后重试。',
            unauthorized: 'API密钥无效。请检查设置。'
        },
        audio: {
            micPermission: '需要麦克风访问权限',
            micNotFound: '未找到麦克风',
            micInitFailed: '麦克风初始化失败',
            recordingFailed: '录音启动失败',
            audioContextFailed: '音频上下文创建失败'
        },
        transcription: {
            failed: '语音转文字失败',
            emptyResult: '语音转文字结果为空',
            serviceInitFailed: '服务初始化失败'
        },
        file: {
            createFailed: '文件创建失败',
            notFound: '文件未找到',
            wasmLoadFailed: 'WebAssembly模块加载失败'
        },
        general: {
            unknown: '发生未知错误',
            network: '发生网络错误',
            timeout: '请求超时',
            error: '发生错误',
            fatal: '插件发生致命错误。请重启。',
            warning: '警告',
            default: '处理过程中发生问题。'
        }
    },
    status: {
        idle: '状态：待机中',
        memoCleared: '状态：备忘录已清除',
        clipboardCopied: '状态：已复制到剪贴板',
        noteInserted: '状态：已插入到笔记',
        noteAppended: '状态：已添加到笔记末尾',
        cleanupInProgress: '状态：处理中...',
        cleanupCompleted: '状态：处理完成',
        draftRestored: '状态：已恢复上次草稿',
        recording: {
            preparing: '状态：录音准备中...',
            micInit: '状态：麦克风初始化中...',
            recording: '状态：录音中...',
            stopped: '状态：已停止',
            cancelled: '状态：已取消',
            vadSpeech: '状态：检测到语音',
            vadSilence: '状态：检测到静音'
        },
        processing: {
            transcribing: '状态：语音转文字中...',
            correcting: '状态：文本处理中...',
            completed: '状态：完成',
            waiting: '等待中'
        },
        transcription: {
            vadAutoStopped: '状态：检测到静音自动停止',
            maxDurationReached: '状态：已达最大录音时间',
            audioTooShort: '状态：音频过短',
            noAudioDetected: '状态：未检测到音频'
        },
        warning: {
            noTextToClear: '状态：没有要清除的文本',
            noTextToCopy: '状态：没有要复制的文本',
            noTextToCleanup: '状态：没有要处理的文本',
            noTextToInsert: '状态：没有要插入的文本',
            clearConfirm: '状态：再次按下以清除'
        },
        error: '状态：错误'
    },
    notification: {
        success: {
            copied: '已复制到剪贴板',
            inserted: '文本已插入到笔记',
            cleared: '备忘录已清除',
            cleanupDone: '处理完成',
            newNoteCreated: '新笔记已创建',
            dictionaryExported: '词典导出成功',
            dictionaryImported: '词典导入成功',
            apiKeyValid: '已连接模型列表，尚未验证转录权限。'
        },
        warning: {
            noTextToCopy: '没有要复制的文本',
            noTextToInsert: '没有要插入的文本',
            noTextToClear: '没有要清除的文本',
            noTextToCleanup: '没有要处理的文本',
            enterApiKey: '请输入API密钥',
            serviceInitFailed: '服务初始化失败',
            audioTooShort: '音频过短',
            noAudioDetected: '未检测到音频',
            vadMigration: '由于此前语音检测不可用，自动停止仍处于关闭状态。您可以在设置中启用。',
            vadFailed: '语音检测失败，录音未开始。请关闭“静音时自动停止”后重试。'
        },
        error: {
            clipboardFailed: '复制到剪贴板失败',
            apiKeyInvalid: '错误：API密钥验证失败',
            testError: '测试过程中发生错误',
            cleanupFailed: '处理失败：{error}',
            dictionaryParseFailed: '词典解析失败：{error}',
            dictionaryImportFailed: '导入失败：',
            noDictionaryData: '没有要导出的词典数据',
            dictionaryExportFailed: '词典导出失败'
        }
    },
    ui: {
        help: {
            dictionaryFromComma: '“来源词”支持用逗号分隔的多个模式（例如：模式1, 模式2）。'
        },
        commands: {
            openView: '打开视图'
        },
        buttons: {
            recordStart: '开始语音输入',
            recordStop: '停止语音输入',
            recordPushToTalk: '请继续说话...',
            recordStopPushToTalk: '松开停止',
            recordPreparing: '麦克风准备中...',
            cleanup: '文本整理',
            copy: '复制',
            insert: '插入到笔记',
            insertAtCursor: '在光标处插入',
            append: '添加到末尾',
            clear: '清除',
            cancel: '取消',
            connectionTest: '连接测试',
            testing: '测试中...',
            testSuccess: '成功',
            testFailed: '失败',
            reset: '重置为默认值',
            export: '导出',
            import: '导入'
        },
        placeholders: {
            textarea: '语音转文字结果将显示在这里...',
            apiKey: 'sk-...',
            language: 'zh'
        },
        titles: {
            main: 'Voice Input',
            settings: 'Voice Input 设置'
        },
        settings: {
            apiKey: 'OpenAI API 密钥',
            apiKeyDesc: 'OpenAI会对语音转文字服务收费。',
            lineBreak: '换行',
            lineBreakDesc: '每次录音之间留一个空行。关闭后直接拼接，不添加空格或换行。',
            dictionaryCorrection: '词典校正',
            dictionaryCorrectionDesc: '使用自定义词典替换转录文本中的词语。',
            maxRecordingDuration: '最大录音时长',
            maxRecordingDurationDesc: '设置单次录音的时长上限（{min}秒至{max}分钟）。',
            pluginLanguage: '插件显示语言',
            pluginLanguageDesc: '选择菜单和按钮的显示语言。',
            languageLinking: '关联UI语言与识别语言',
            languageLinkingDesc: '启用时，识别语言跟随UI语言。禁用时，可独立设置识别语言。',
            advancedTranscriptionLanguage: '语音识别语言',
            advancedTranscriptionLanguageDesc: '独立设置语音识别的语言。',
            customDictionary: '自定义词典',
            customDictionaryDesc: '管理转录后的本地替换规则。',
            dictionaryDefinite: '固定校正（最多{max}个）',
            dictionaryImportExport: '词典导入/导出',
            dictionaryImportExportDesc: '将校正词典作为JSON文件导入或导出',
            vadMode: '静音时自动停止',
            vadModeDesc: '说话后静音达到设定时长时，停止录音并将音频发送到OpenAI。设为0秒可关闭，最长{max}秒，步长为{step}秒。长按录音时不生效。',
            silenceValue: '{seconds}秒',
            silenceOff: '关闭（0秒）'
        },
        options: {
            languageAuto: '自动',
            languageJa: '日语',
            languageEn: '英语',
            languageZh: '中文',
            languageKo: '韩语'
        },
        tooltips: {
            copy: '复制到剪贴板',
            insert: '在光标处插入',
            insertAtCursor: '在光标处插入',
            append: '添加到笔记末尾',
            clear: '按两次清除文本区域',
            settingsButton: '打开设置'
        },
        units: {
            seconds: '秒',
            minutes: '分钟'
        },
        labels: {
            from: '输入词',
            fromMultiple: '输入词（逗号分隔）',
            to: '校正词',
            context: '语境关键词'
        }
    }
};
