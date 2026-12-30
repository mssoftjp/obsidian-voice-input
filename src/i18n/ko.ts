/**
 * Korean translation resource
 */
import { TranslationResource } from '../interfaces';

export const ko: TranslationResource = {
    session: {
        clearFailed: '지운 초안이 디스크에 남아 있습니다. 삭제를 다시 시도하거나 저장된 내용을 복원하세요.',
        interrupted: '녹음이 중단되었습니다. 복구된 오디오는 전송하지 않고 보관합니다.',
        pending: '종료하기 전에 음성 입력 화면을 다시 열어 보류 중인 녹음을 확인하세요.',
        invalidDictionary: '저장된 사전이 잘못되었습니다. data.json의 사전을 수정하고 플러그인을 다시 불러오세요. 기존 데이터는 유지됩니다.',
        optionSaveFailed: '설정을 저장하지 못했습니다. 다시 시작하면 변경 사항이 사라질 수 있습니다.',
        keySaveFailed: '키 변경을 저장하지 못했습니다. 다시 시작하기 전에 쓰기 권한을 확인하세요.',
        chooseNote: '대상 노트를 먼저 선택하세요. 초안은 유지됩니다.',
        focusFailed: '텍스트를 삽입했지만 커서를 옮기거나 노트로 전환하지 못했습니다.',
        settingsUnavailable: '설정 화면을 열 수 없습니다.',
        forbidden: '접근이 거부되었습니다. 프로젝트 및 키 권한을 확인하세요.',
        removeKey: '저장된 키 삭제',
        temporaryKey: '이 키는 이번에만 사용됩니다. 재시작하면 기존에 저장된 키가 적용됩니다.',
        lockedKey: '이 기기에서 키를 해독할 수 없습니다. 저장된 값은 유지됩니다.',
        legacy: '이전 버전의 초안이 있습니다. 복원하거나 영구 삭제하세요.',
        restore: '복원',
        discard: '삭제',
        readError: '초안을 불러올 수 없습니다. 폴더 권한을 확인하세요.',
        writeError: '초안 변경 사항을 저장하지 못했습니다. 종료 전에 다시 시도하세요.',
        retry: '다시 시도',
        send: '전송',
        closed: '전송하지 않은 녹음은 재시작하거나 플러그인을 끄면 사라집니다.',
        failed: '녹음은 메모리에만 저장됩니다. 다시 시도하면 추가 요금이 발생할 수 있습니다.',
        keyChanged: 'API 키가 변경되었습니다. 현재 키로 이 녹음을 전송할까요?',
        editMode: '대상 노트를 편집 모드로 전환하세요.',
        insertFailed: '텍스트 삽입에 실패했습니다. 초안은 유지됩니다.',
        openFailed: '노트를 만들었지만 열지 못했습니다.',
    },
    error: {
        api: {
            noKey: 'OpenAI API 키가 설정되지 않았습니다',
            invalidKey: '유효하지 않은 API 키 형식입니다',
            invalidKeyDetail: '유효하지 않은 API 키 형식입니다. sk-로 시작하는 API 키를 입력해주세요.',
            connectionFailed: 'API 연결에 실패했습니다',
            quotaExceeded: 'API 사용량 한도에 도달했습니다',
            rateLimited: 'API 요청 제한에 도달했습니다. 잠시 후 다시 시도해주세요.',
            unauthorized: 'API 키가 유효하지 않습니다. 설정을 확인해주세요.'
        },
        audio: {
            micPermission: '마이크 액세스 권한이 필요합니다',
            micNotFound: '마이크를 찾을 수 없습니다',
            micInitFailed: '마이크 초기화에 실패했습니다',
            recordingFailed: '녹음 시작에 실패했습니다',
            audioContextFailed: '오디오 컨텍스트 생성에 실패했습니다'
        },
        transcription: {
            failed: '음성 텍스트 변환에 실패했습니다',
            emptyResult: '음성 텍스트 변환 결과가 비어있습니다',
            serviceInitFailed: '서비스 초기화에 실패했습니다'
        },
        file: {
            createFailed: '파일 생성에 실패했습니다',
            notFound: '파일을 찾을 수 없습니다',
            wasmLoadFailed: 'WebAssembly 모듈 로드에 실패했습니다'
        },
        general: {
            unknown: '알 수 없는 오류가 발생했습니다',
            network: '네트워크 오류가 발생했습니다',
            timeout: '요청 시간이 초과되었습니다',
            error: '오류가 발생했습니다',
            fatal: '플러그인에서 치명적인 오류가 발생했습니다. 재시작해주세요.',
            warning: '경고',
            default: '처리 중 문제가 발생했습니다.'
        }
    },
    status: {
        idle: '상태: 대기 중',
        memoCleared: '상태: 메모를 지웠습니다',
        clipboardCopied: '상태: 클립보드에 복사했습니다',
        noteInserted: '상태: 노트에 삽입했습니다',
        noteAppended: '상태: 노트 끝에 추가했습니다',
        cleanupInProgress: '상태: 처리 중...',
        cleanupCompleted: '상태: 처리 완료',
        draftRestored: '상태: 이전 초안을 복원했습니다',
        recording: {
            preparing: '상태: 녹음 준비 중...',
            micInit: '상태: 마이크 초기화 중...',
            recording: '상태: 녹음 중...',
            stopped: '상태: 중지됨',
            cancelled: '상태: 취소됨',
            vadSpeech: '상태: 음성을 감지했습니다',
            vadSilence: '상태: 무음을 감지했습니다'
        },
        processing: {
            transcribing: '상태: 음성 텍스트 변환 중...',
            correcting: '상태: 텍스트 정리 중...',
            completed: '상태: 완료',
            waiting: '대기 중'
        },
        transcription: {
            vadAutoStopped: '상태: 무음 감지로 자동 중지됨',
            maxDurationReached: '상태: 최대 녹음 시간에 도달했습니다',
            audioTooShort: '상태: 오디오가 너무 짧습니다',
            noAudioDetected: '상태: 오디오가 감지되지 않았습니다'
        },
        warning: {
            noTextToClear: '상태: 지울 텍스트가 없습니다',
            noTextToCopy: '상태: 복사할 텍스트가 없습니다',
            noTextToCleanup: '상태: 처리할 텍스트가 없습니다',
            noTextToInsert: '상태: 삽입할 텍스트가 없습니다',
            clearConfirm: '상태: 다시 눌러서 지우기'
        },
        error: '상태: 오류'
    },
    notification: {
        success: {
            copied: '클립보드에 복사했습니다',
            inserted: '텍스트를 노트에 삽입했습니다',
            cleared: '메모를 지웠습니다',
            cleanupDone: '처리가 완료되었습니다',
            newNoteCreated: '새 노트를 생성했습니다',
            dictionaryExported: '사전을 성공적으로 내보냈습니다',
            dictionaryImported: '사전을 성공적으로 가져왔습니다',
            apiKeyValid: '모델 목록에 연결했습니다. 전사 권한은 확인하지 않았습니다.'
        },
        warning: {
            noTextToCopy: '복사할 텍스트가 없습니다',
            noTextToInsert: '삽입할 텍스트가 없습니다',
            noTextToClear: '지울 텍스트가 없습니다',
            noTextToCleanup: '처리할 텍스트가 없습니다',
            enterApiKey: 'API 키를 입력해주세요',
            serviceInitFailed: '서비스 초기화에 실패했습니다',
            audioTooShort: '오디오가 너무 짧습니다',
            noAudioDetected: '오디오가 감지되지 않았습니다',
            vadMigration: '이전에 음성 감지를 사용할 수 없어 자동 중지는 꺼진 상태로 유지됩니다. 설정에서 켤 수 있습니다.',
            vadFailed: '음성 감지에 실패하여 녹음을 시작하지 않았습니다. ‘무음 시 자동 중지’를 끄고 다시 시도하세요.'
        },
        error: {
            clipboardFailed: '클립보드 복사에 실패했습니다',
            apiKeyInvalid: '오류: API 키 검증 실패',
            testError: '테스트 중 오류가 발생했습니다',
            cleanupFailed: '처리에 실패했습니다: {error}',
            dictionaryParseFailed: '사전 파싱에 실패했습니다: {error}',
            dictionaryImportFailed: '가져오기에 실패했습니다: ',
            noDictionaryData: '내보낼 사전 데이터가 없습니다',
            dictionaryExportFailed: '사전 내보내기에 실패했습니다'
        }
    },
    ui: {
        help: {
            dictionaryFromComma: '입력어는 쉼표로 여러 패턴을 지정할 수 있습니다(예: 패턴1, 패턴2).'
        },
        commands: {
            openView: '뷰 열기'
        },
        buttons: {
            recordStart: '음성 입력 시작',
            recordStop: '음성 입력 중지',
            recordPushToTalk: '계속 말해주세요...',
            recordStopPushToTalk: '놓으면 중지',
            recordPreparing: '마이크 준비 중...',
            cleanup: '텍스트 정리',
            copy: '복사',
            insert: '노트에 삽입',
            insertAtCursor: '커서 위치에 삽입',
            append: '끝에 추가',
            clear: '지우기',
            cancel: '취소',
            connectionTest: '연결 테스트',
            testing: '테스트 중...',
            testSuccess: '성공',
            testFailed: '실패',
            reset: '기본값으로 재설정',
            export: '내보내기',
            import: '가져오기'
        },
        placeholders: {
            textarea: '음성 텍스트 변환 결과가 여기에 표시됩니다...',
            apiKey: 'sk-...',
            language: 'ko'
        },
        titles: {
            main: 'Voice Input',
            settings: 'Voice Input 설정'
        },
        settings: {
            apiKey: 'OpenAI API 키',
            apiKeyDesc: '음성을 텍스트로 변환할 때 OpenAI API 사용 요금이 부과됩니다.',
            lineBreak: '줄바꿈',
            lineBreakDesc: '녹음 사이에 빈 줄을 넣습니다. 끄면 공백이나 줄바꿈 없이 바로 이어 씁니다.',
            dictionaryCorrection: '사전 교정',
            dictionaryCorrectionDesc: '변환된 텍스트에 사용자 사전의 교정 규칙을 적용합니다.',
            maxRecordingDuration: '최대 녹음 시간',
            maxRecordingDurationDesc: '한 번에 녹음할 수 있는 시간을 {min}초에서 {max}분 사이로 설정합니다.',
            pluginLanguage: '플러그인 표시 언어',
            pluginLanguageDesc: '메뉴와 버튼에 표시할 언어를 선택합니다.',
            languageLinking: 'UI 언어와 인식 언어 연동',
            languageLinkingDesc: '활성화하면 인식 언어가 UI 언어를 따릅니다. 비활성화하면 인식 언어를 독립적으로 설정할 수 있습니다.',
            advancedTranscriptionLanguage: '음성 인식 언어',
            advancedTranscriptionLanguageDesc: '음성 인식 언어를 독립적으로 설정합니다.',
            customDictionary: '사용자 정의 사전',
            customDictionaryDesc: '텍스트 변환 후 적용할 단어 교체 규칙을 관리합니다.',
            dictionaryDefinite: '고정 교정 (최대 {max}개)',
            dictionaryImportExport: '사전 가져오기/내보내기',
            dictionaryImportExportDesc: '교정 사전을 JSON 파일로 가져오기 또는 내보내기',
            vadMode: '무음 시 자동 중지',
            vadModeDesc: '말을 마친 뒤 설정한 시간 동안 무음이 이어지면 녹음을 멈추고 오디오를 OpenAI로 전송합니다. 0초로 설정하면 꺼지며 {step}초 단위로 최대 {max}초까지 조절할 수 있습니다. 버튼을 길게 누르는 동안에는 적용되지 않습니다.',
            silenceValue: '{seconds}초',
            silenceOff: '꺼짐(0초)'
        },
        options: {
            languageAuto: '자동',
            languageJa: '일본어',
            languageEn: '영어',
            languageZh: '중국어',
            languageKo: '한국어'
        },
        tooltips: {
            copy: '클립보드에 복사',
            insert: '커서 위치에 삽입',
            insertAtCursor: '커서 위치에 삽입',
            append: '노트 끝에 추가',
            clear: '두 번 눌러서 텍스트 영역 지우기',
            settingsButton: '설정 화면 열기'
        },
        units: {
            seconds: '초',
            minutes: '분'
        },
        labels: {
            from: '입력어',
            fromMultiple: '입력어（쉼표구분）',
            to: '교정어',
            context: '문맥 키워드'
        }
    }
};
