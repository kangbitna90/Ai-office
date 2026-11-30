# 빛나는 일본어 · 한자·예문 교차검수 (N5~N1)

> 제미나이(Gemini CLI)와 챗지피티(OpenAI API)가 **같은 한자 데이터 배치**를 각자 검수한 결과를 합쳤습니다. 두 모델이 함께 지적한 항목은 **오류 확실**, 한쪽만 지적한 항목은 **확인 필요**로 나눴습니다.

> ⚠️ **206자는 모델 응답을 받지 못했습니다** — 실패 배치는 아래에 따로 적었습니다.

## 검수 범위

| 항목 | 내용 |
| --- | --- |
| 데이터 | `kangbitna90/kanji-warrior-game` · `kanji_site/data` (main) |
| 읽은 곳 | github |
| 전체 한자 | 2,136자 — N5 103자 · N4 181자 · N3 369자 · N2 370자 · N1 1,113자 |
| 이번 검수 | **1,216자** (지시/설정에 따라 N5·N1만) |
| 예문 | 2,034개 / 예문 있는 한자 733자 |
| 검수 항목 | (a) 한자 표기 (b) 음독·훈독·후리가나 (c) 한국어 뜻·번역 (d) 예문 문법·자연스러움 |
| 배치 | 26개 (한자 50자씩) · 모델 호출 6회 |
| 소요 | 약 1분 (2026-12-01 01:01 KST 시작) |

## 결과 요약

| 모델 | 배치 완료 | 응답한 한자 | 지적 | 비고 |
| --- | --- | --- | --- | --- |
| 제미나이 | 0/3 (실패 3) | 0자 | 0건 | 중단: C:\Users\user\AppData\Roaming\npm\gemini 종료 코드 1 — 'C:\Users |
| 챗지피티 | 0/3 (실패 3) | 0자 | 0건 | 중단: OpenAI 401 {     "error": {         "message": "Incorrect AP |

- **두 모델이 함께 지적: 0건** (오류로 봐도 되는 항목)
- 한쪽 모델만 지적: 0건 (확인 필요)
- 같은 한자를 서로 다른 항목에서 지적: 0건
- 모델 지적 합계: 0건

## 두 모델이 함께 지적한 오류

없습니다. (두 모델이 같은 한자의 같은 항목을 함께 지적한 경우가 없었습니다)

## 한 모델만 지적한 항목 (확인 필요)

없습니다.

## 레벨별 집계

| 레벨 | 한자 | 예문 | 함께 지적 | 제미나이만 | 챗지피티만 |
| --- | --- | --- | --- | --- | --- |
| N5 | 103 | 372 | 0 | 0 | 0 |
| N1 | 1,113 | 1,662 | 0 | 0 | 0 |

## 규칙 기반 자동 점검 (모델 없이 확인한 구조 상태)

| 항목 | 건수 | 예시 한자 |
| --- | --- | --- |
| 예문 없음 (검수할 예문 자체가 없음) | 483 | 虜 陶 鐘 憾 畿 磁 |
| 한국어 뜻이 비어 있음 | 1 | 枠 |

## 검수하지 못한 부분

- 제미나이: "C:\Users\user\AppData\Roaming\npm\gemini 종료 코드 1 — 'C:\Users\user\AppData\Roaming\npm\gemini" "-p" "너는' is not recognize" 로 중단 — 남은 배치 23개를 검수하지 못했습니다
- 제미나이: 응답을 받지 못한 한자 103자 (3개 배치 실패)
- 챗지피티: "OpenAI 401 {     "error": {         "message": "Incorrect API key provided: key_p3k6********9qtT. You can find your API " 로 중단 — 남은 배치 23개를 검수하지 못했습니다
- 챗지피티: 응답을 받지 못한 한자 103자 (3개 배치 실패)
- 제미나이 마지막 오류: C:\Users\user\AppData\Roaming\npm\gemini 종료 코드 1 — 'C:\Users\user\AppData\Roaming\npm\gemini" "-p" "너는' is not recognized as an internal or external command, op
- 챗지피티 마지막 오류: OpenAI 401 {     "error": {         "message": "Incorrect API key provided: key_p3k6********9qtT. You can find your API key at https://platform.openai.com/accou

## 이 검수를 다시 돌리는 방법

- 사무실에서 `🔍 빛나는 일본어 교차검수` 프리셋을 누르면 같은 방식으로 다시 돕니다.
- 레벨만 좁히려면 지시에 `N1`처럼 레벨을 적습니다. (예: `빛나는 일본어 교차검수 N5 N4`)
- 배치 크기는 `배치 40자`처럼 지시문에 적거나 `KANJI_BATCH_SIZE` 환경변수로 바꿉니다 (기본 50자).
- 데이터는 로컬 클론(`KANJI_DATA_DIR`) → `bridge/cache/kanji` → GitHub raw 순으로 읽습니다.
