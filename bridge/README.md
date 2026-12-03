# 빛나님 AI 사무실 · 로컬 브릿지 (Windows)

사무실 화면에서 내린 지시를 **이 PC의 진짜 AI CLI**로 실행해 주는 작은 서버입니다.
추가 설치 패키지는 없고, Node.js **20 이상**만 있으면 됩니다. (최신 Gemini CLI 가 Node 20+ 를 요구합니다)

```
빛나님 (브라우저)  →  빛나님 AI 사무실 화면  →  이 브릿지 (localhost:3456)
                                                   ├─ Claude Code  (claude -p)   ← 대본·집필
                                                   ├─ Gemini CLI   (gemini -p)   ← 자료·영상 분석
                                                   └─ OpenAI API   (선택)        ← 제목·후킹
```

---

## 1. 준비물 (한 번만 설치)

### ① Node.js LTS
<https://nodejs.org> 에서 **LTS** 버전을 받아 설치합니다. 설치 후 새 터미널에서 확인:

```bat
node -v
npm -v
```

### ② Claude Code (Claude Max 구독)
```bat
npm install -g @anthropic-ai/claude-code
claude
```
처음 실행하면 브라우저로 로그인합니다. Claude **Max** 플랜이면 그대로 사용할 수 있습니다.
확인: `claude -p "안녕"` → 한국어/영어 답이 나오면 성공.

### ③ Gemini (API 키 권장 — CLI 없이 바로 동작)

**Google AI Studio 에서 받은 키만 있으면 됩니다.** 키가 있으면 브릿지가 `gemini.cmd` 를 부르지 않고
Gemini REST API(`generativelanguage.googleapis.com`)를 Node `fetch` 로 직접 호출합니다.
→ 윈도우의 `256-color support not detected` · 종료 코드 1 · 터미널 대기 문제가 없고, 46개 배치도 훨씬 빠릅니다.

```bat
setx GEMINI_API_KEY "AIza...발급받은키"
rem Vertex Express 키(AQ. 로 시작)도 같은 자리에 넣으면 됩니다
```

`setx` 후에는 **새 터미널**에서 브릿지를 실행하세요. 시작 화면에 `Gemini    Gemini API (gemini-3.8-flash)` 로 나오면 연결된 것입니다.
모델을 바꾸려면 `setx GEMINI_MODEL "gemini-2.5-pro"`.

> 기본 모델은 `gemini-3.8-flash` 입니다. 구글이 모델을 내리면(`404 NOT_FOUND: ... is no longer available`,
> 또는 모델 이름이 없어 오는 `400 ... models/… is not found for API version v1beta`) 브릿지가
> `gemini-3.6-flash` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3-flash-preview` 순서로 다음 후보를 시도합니다.
> 후보는 2026-12-02 에 Google AI Studio 문서로 확인한, 지금 살아 있는 모델만 담았습니다.
> `gemini-2.0-flash`·`gemini-2.0-flash-lite` 는 2026-06-01 에 종료되어 부르면 404 만 돌아옵니다(후보에서 뺐습니다).
> `GEMINI_MODEL` 로 직접 지정했다면 그 모델만 씁니다(단, 이미 종료된 모델을 지정했을 때는 후보 순환으로 되돌립니다).
> 후보가 전부 막히면 마지막 모델의 404 대신 `후보 모델 전부 막힘: 3.8-flash 429(한도) · …` 처럼 어느 모델이 왜 막혔는지 한 줄로 남깁니다.

> **429(무료 티어 한도) · 503(서버 과부하)는 기다렸다 다시 부릅니다.** 구글이 본문에 `"retryDelay": "23s"`
> 또는 `Retry-After` 헤더로 알려 준 시간만큼 **실제로 기다린 뒤**(최대 65초) 같은 모델을 다시 부릅니다.
> 하루/모델 할당량처럼 기다려도 안 풀리는 경우(60초 넘는 대기 요구, `per day` 할당량)는 기다리지 않고
> 위 후보 모델로 넘어갑니다. 그래서 46개 배치를 도는 중에 잠깐 429·503 이 나도 제미나이가 통째로 멈추지 않습니다.
> 한 번 일일 한도가 끝난 모델은 그날(태평양 자정까지)은 건너뛰고, 후보 전체가 일일 한도면 다음 배치를 돌지 않고 바로 멈춥니다.
>
> **무료 티어는 모델마다 하루 요청 수가 있습니다**(`gemini-3.8-flash` 는 하루 20회로 관측됨).
> 한자 2,136자 교차검수(46배치)나 연상그림 653자(109배치)는 모델 하나로는 하루에 다 못 돌기 때문에,
> 후보 5개를 다 써도 100회 안큼입니다. 하루에 둘 다 돌리려면 결제를 켜거나 날을 나누세요.
>
> | 환경변수 | 기본값 | 설명 |
> | --- | --- | --- |
> | `GEMINI_RETRY_ATTEMPTS` | `3` | 같은 모델로 다시 불러 볼 횟수 (1~6) |
> | `GEMINI_RETRY_MAX_MS` | `65000` | 한 번에 기다릴 수 있는 최대 시간(ms). 이보다 긴 대기를 요구하면 다음 모델로 넘어갑니다 |
> | `GEMINI_MIN_INTERVAL_MS` | `4000` | 배치 호출 사이 최소 간격(ms). 무료 티어 분당 한도(RPM)에 걸리지 않게 4초를 둡니다. `0` 이면 끕니다 |

> `AQ.` 로 시작하는 Vertex Express 키가 AI Studio 주소에서 403(`API_KEY_SERVICE_BLOCKED`)으로 막히면
> 브릿지가 Vertex 주소(`aiplatform.googleapis.com`)로 한 번 더 부릅니다. 둘 다 실패하면 두 응답 본문을 그대로 보여 줍니다.

CLI 로 쓰고 싶을 때만(키가 없을 때의 예비 경로):
```bat
npm install -g @google/gemini-cli
gemini
```
Google 계정으로 로그인합니다. 확인: `gemini -p "안녕"`.
**키(`GEMINI_API_KEY`/`GOOGLE_API_KEY`)가 있으면 CLI 보다 API 를 먼저 씁니다.**

### ④ OpenAI API (선택)
제목·후킹 담당 챗지피티를 실제로 쓰고 싶을 때만:

```bat
setx OPENAI_API_KEY "sk-발급받은키"
```
`setx` 후에는 **새 터미널**에서 브릿지를 실행해야 적용됩니다.
키가 없어도 나머지 두 단계는 정상 동작합니다.

> 셋 다 없어도 괜찮습니다. 브릿지는 **샘플 응답**으로 진행하고, 화면에는 "샘플 응답으로 대체"라고 표시합니다.

---

## 2. 사무실 화면 준비 (자동)

GitHub 에서 ZIP 으로 받으면 `dist` 와 `node_modules` 가 없습니다.
**`start-windows.bat` 이 이걸 알아서 만들어 줍니다.** `dist` 가 없으면 저장소 루트에서
`npm install` → `npm run build` 를 차례로 실행한 뒤 브릿지를 켭니다. (처음 한 번만, 1~3분)

직접 빌드하고 싶을 때만:

```bat
cd ai-office
npm install
npm run build
```

빌드가 끝나면 `ai-office\dist` 폴더가 생깁니다. 브릿지가 이 폴더를 `/` 에서 서빙합니다.

### 코드 업데이트 (자동)

`start-windows.bat` 은 **실행할 때마다** GitHub 의 `kangbitna90/Ai-office@main` 을 확인해서
이 PC 의 파일을 최신으로 맞춘 뒤 브릿지를 켭니다. ZIP 으로 받아 `git` 이 없어도 됩니다.
(`bridge/auto-update.mjs` 가 이 일을 합니다. 추가 설치 패키지는 없습니다.)

- 이미 받은 파일과 **같은 커밋**이면 아무것도 내려받지 않고 바로 시작합니다.
- **새 커밋**이 있으면 `main.zip` 을 임시 폴더에 받아 **바뀐 파일만** 덮어씁니다.
- 화면 코드(`src/` · `index.html` · `package.json` · `vite.config.ts`)가 바뀌면 `dist` 를 지워서
  바로 다음 단계에서 `npm install` · `npm run build` 를 다시 합니다. (1~3분)
- **이 PC 의 기록은 그대로 둡니다**: `bridge/out` · `bridge/cache` · `bridge/tasks` ·
  `bridge/sync` 편지함 · `bridge/sync/.state.json` · `node_modules`
- 오프라인이거나 GitHub 이 응답하지 않으면 조용히 지금 파일로 시작합니다. (시작을 막지 않습니다)
- `git clone` 으로 받은 폴더라면 `git pull --ff-only origin main` 으로 맞춥니다.
- `start-windows.bat` 자체가 새로워졌으면 실행 중인 파일을 건드리지 않고
  `start-windows.bat.new` 로 받아 둔 뒤, 이 창을 닫으면 다음 실행부터 새 파일로 시작합니다.

| 하고 싶은 것 | 명령 |
| --- | --- |
| 이번만 건너뛰기 | `start-windows.bat --skip-update` |
| 계속 끄기 | `set NO_AUTO_UPDATE=1` (그 창에서만) · `setx NO_AUTO_UPDATE 1` (계속) |
| 실행 않고 확인만 | `node bridge\auto-update.mjs --check` |
| 강제로 다시 맞추기 | `node bridge\auto-update.mjs --force` |

> **처음 한 번만** 이 기능이 들어 있는 ZIP 을 새로 받아 `bridge` 폴더를 바꿔 넣어 주세요.
> (예전 `start-windows.bat` 은 자동 업데이트를 부르지 않습니다.) 그 다음부터는 자동입니다.
>
> 업데이트 기록은 `bridge/.last-update-sha` 에 남습니다. (내 PC 에만 저장, GitHub 에는 안 올라감)

---

## 3. 브릿지 실행

`bridge` 폴더의 **`start-windows.bat`** 을 더블클릭하거나:

```bat
cd ai-office\bridge
node server.mjs
```

- 브라우저가 자동으로 <http://localhost:3456> 을 엽니다. (사무실 화면 + 브릿지 동시 서빙)
- 화면 오른쪽 위 상태가 **● 로컬 브릿지** 로 바뀌면 연결 완료입니다.
- 이 검은 창을 닫으면 브릿지가 꺼집니다. 작업 중에는 켜두세요.

### 먼저 연습만 해보고 싶다면
```bat
start-windows.bat --dry
```
실제 CLI를 부르지 않고 전체 흐름만 확인합니다.

---

## 4. 사용법

1. 사무실 아래 입력창에서 지시를 내립니다. (예: "KAIMONO 쇼핑 숏츠 3편 기획")
2. 피쿠리 대장이 팀을 움직이고, 마지막에 결과물이 도착합니다.
3. 담당자 머리 위 **확인 필요** 배지를 누르면 검토 창이 열립니다.
4. **결과 복사**로 보고서 전체를 한 번에 복사하거나, **승인**·**수정 지시**를 고릅니다.

### 클로드 제외 모드 (사용량 한도 초과 시)

Claude Code 가 한도에 걸렸을 때는 사무실 아래 지시창 오른쪽의 **클로드 제외 (한도 초과 시)** 스위치를 켜세요.

- 화면: 제미나이·챗지피티만으로 작업이 끝나고, 클로드는 데스크에서 "제외 중"으로 표시됩니다.
- 브릿지: `POST /api/task` 에 `skipAgents: ["claude"]` 가 전달되어 클로드 단계를 아예 실행하지 않습니다.
- 스위치를 켜지 않았더라도 클로드가 `rate limit` · `usage limit` · `quota` · `한도` 같은 오류를 돌려주면
  브릿지가 자동으로 클로드를 제외하고 **"클로드 사용량 한도 초과 → 제미나이·챗지피티 결과로 완료 처리"** 로그를 남긴 뒤 작업을 완료합니다.
- 설정은 브라우저 localStorage(`ai-office.skipClaude`)에 저장되어 새로 고쳐도 유지됩니다.

### 빛나는 일본어 교차검수 (N5~N1 한자·예문 전수)

`🔍 빛나는 일본어 교차검수` 프리셋은 **모바일 UI를 보는 작업이 아닙니다.**
브릿지가 `kangbitna90/kirakiranihongo` 의 **`data`** 를 읽어
한자 **2,136자**(N5 103 · N4 181 · N3 369 · N2 370 · N1 1,113)의
**표제어 · 음독/훈독 · 히라가나(후리가나) · 한국어 뜻/훈 · 예문 문장 · 예문 한국어 번역**을
제미나이(Gemini CLI)와 챗지피티(OpenAI API)에게 **같은 배치**로 보내 교차검수합니다.

- 검수 항목: (a) 한자 표기 (b) 음독·훈독·후리가나 (c) 한글 뜻·번역 (d) 예문 문법·자연스러움
- 진행: JLPT 레벨순(N5 → N1)으로 `한자 50자씩` 배치(총 46개)로 나눠 호출하고,
  로그에 `N5 103자 검수 중... (배치 1/3)` 처럼 남깁니다.
- 결과: 두 모델이 **함께 지적한 항목(오류 확실)** 과 **한쪽만 지적한 항목(확인 필요)** 을 나누고,
  레벨별 집계 · 규칙 기반 자동 점검(음·훈 누락, 후리가나 누락, 빈 뜻) · 검수하지 못한 부분까지 한 장으로 정리합니다.
- 이 프리셋은 클로드를 쓰지 않습니다.

| 환경변수 | 기본값 | 설명 |
| --- | --- | --- |
| `KANJI_DATA_DIR` | (자동) | kirakiranihongo 저장소의 `data` 경로. 없으면 아래 순서로 찾습니다 |
| `KANJI_REPO` / `KANJI_BRANCH` | `kangbitna90/kirakiranihongo` / `main` | GitHub에서 받을 때 쓸 저장소 |
| `KANJI_CACHE_DIR` | `bridge/cache/kanji` | 내려받은 index.js·k/*.js 캐시 폴더 |
| `KANJI_BATCH_SIZE` | `50` | 한 번에 보낼 한자 수 (5~120) |
| `KANJI_LEVELS` | `N5,N4,N3,N2,N1` | 검수할 레벨 (지시문에 `N1` · `N5~N3` 처럼 적어도 됨) |

데이터는 **로컬 클론 → `bridge/cache/kanji` 캐시 → GitHub raw** 순으로 읽습니다.
집에 클론이 없어도 GitHub에서 받아 캐시하므로 그대로 돌아갑니다. (한 번 받으면 다음부터는 캐시 사용)

**레벨 범위 지시**: `N5~N1` · `N5-N1` · `N5 ~ N1` · `N5부터 N1` 은 다섯 레벨 전부로,
`N5~N3` 은 N5·N4·N3 로 펼쳐집니다. (예전에는 `N5~N1` 이 `N5`·`N1` 두 레벨만 잡았습니다)

### 🎨 연상그림 검수 (N5~N3 그림·해설 교차검수) — 2026-12-01 추가

`🎨 연상그림 검수 (N5~N3)` 프리셋은 그림 생성기가 지시대로 그리지 않은 경우를 잡는 검수입니다.
브릿지가 `data/index.js`(뜻·부품) + `pics.js`(`PIC[한자]` = pic_ko 연상 해설)와
그림 `img/{4자리 소문자 hex}.webp` 를 읽어, **N5 103 · N4 181 · N3 369 = 653자**를
**그림 6장씩 109배치**로 나눠 제미나이(Gemini Vision)와 챗지피티(OpenAI Vision)에게 **같은 묶음**으로 보냅니다.

- 검수 유형: `fake_text`(그림 안의 가짜 글자·깨진 문자) · `missing_part`(pic_ko 의 핵심 조각 누락) · `mismatch`(해설과 엉뚱한 그림)
- 정상인 그림은 아무것도 보고하지 않습니다. 모델은 `{"checked":[...],"issues":[...]}` JSON 하나만 돌려줍니다.
- 결과: 상단에 **두 모델 합의 목록**(한자·급수·유형·양쪽 사유·이미지 파일명), 하단에 **한쪽만 지적한 항목 표**와
  **실행 통계**(성공/실패 배치, 미응답 글자, 소요 시간)를 한 장으로 정리합니다. 중간에 실패한 배치가 있어도 완료된 배치 결과는 그대로 싣습니다.
- 이 프리셋도 클로드를 쓰지 않으며, `클로드 제외` 스위치가 켜져 있으면 기존 교차검수와 똑같이 `skipAgents: ["claude"]` 로 실행됩니다.
- 지시문에 `연상그림` · `그림 검수` · `pic_ko` 가 들어 있으면 `mode` 없이도 이 검수로 잡힙니다.

| 환경변수 | 기본값 | 설명 |
| --- | --- | --- |
| `PIC_BATCH_SIZE` | `6` | 한 번에 보낼 그림 장수 (1~12) |
| `PIC_MAX_CHARS` | `0`(전체 653자) | 앞에서 몇 자만 먼저 볼지 — 그림을 다시 그린 뒤 일부만 확인할 때 |
| `KANJI_SITE_DIR` | (자동) | 사이트 루트(`index.html`·`data`·`img`가 있는 폴더) 경로 (그림·데이터를 로컬에서 읽을 때) |
| `KANJI_SITE_BASE` | `https://kangbitna90.github.io/kirakiranihongo/` | 그림을 인터넷에서 받을 때 기준 주소 |
| `KANJI_IMG_CACHE_DIR` | `bridge/cache/kanji/img` | 내려받은 그림 캐시 폴더 |
| `GEMINI_MIN_INTERVAL_MS` | `4000` | 제미나이 배치 호출 사이 간격 — 무료 티어 RPM 보호 |

셀프테스트(모델 호출 없이 데이터·그림·배치·병합·보고서 전 경로):

```bash
node server.mjs --pic-selftest                 # 653자 · 109배치 (가짜 모델)
node server.mjs --pic-selftest --limit 12      # 앞 12자만 빠르게
```

**윈도우 실행 방식 (2026-12-01 수정)**: 제미나이·클로드의 `gemini.cmd` · `claude.cmd` 셔틀은 **거치지 않습니다.**
셔틀 파일 안에 적힌 진입 JS 파일(`…\node_modules\@google\gemini-cli\bundle\gemini.js`, `…\@anthropic-ai\claude-code\cli.js`)을
읽어내서 `node <진입파일> <인자…>` 로 **`cmd.exe` 없이** 바로 실행합니다 (`bridge/lib/win-cmd.mjs` 의 `planWinSpawn`).
인자는 CreateProcess 로 그대로 전달되므로 인용·줄바꿈·`%`·셔틀의 `%*` 재해석 문제가 없습니다.
(셔틀에서 진입 파일을 못 찾을 때만 예전처럼 `cmd.exe` 로 물러나고, 그때만 인자를 미리 검사합니다.)

**폴더 신뢰 (2026-12-01 추가)**: Gemini CLI 는 신뢰 목록에 없는 폴더에서는 비대화형 실행을
`Gemini CLI is not running in a trusted directory… use --skip-trust` 와 함께 **종료 코드 55** 로 끊습니다.
새로 내려받아 ZIP 을 푼 폴더가 늘 그렇습니다. → 브릿지는 제미나이를 부를 때마다 `--skip-trust` 를 붙입니다
(`gemini --skip-trust -p …`). 폴더를 영구히 신뢰하지 않고 그 실행 한 번만 통과시킵니다.

긴 지시문(한자 배치 하나가 20KB 안팎)은 인자가 아니라 **표준입력(stdin)** 으로 보내고,
`-p` 에는 `Follow the instructions provided above exactly. …` 같은 **영어 한 줄**만 넣습니다.
`-p` 에는 **반드시 값이 있어야 합니다.** 값을 빼고 `-p` 만 주면 Gemini CLI 가 인자를 거부하고
`--help` 목록을 찍은 뒤 종료 코드 1 로 끝납니다 (실제 윈도우 실행 `hoshi-ping-20261201-1` 에서 난 문제).
그래서 브릿지는 `-p <짧은 지시>` → `-p 없이 순수 stdin` → `-p <지시 전문>` 순으로 시도합니다.
Gemini CLI 최신 버전은 Node.js **20 이상**이 필요합니다.

```bat
:: 모델 없이 데이터 로딩·배치·병합·보고서 경로만 확인 (가짜 모델)
cd ai-office\bridge
node server.mjs --kanji-selftest
node server.mjs --kanji-selftest --levels N5 --batch 20
```

### 🔄 PC 폴더 자동 동기화 (kanji-site-sync) — 2026-12-02 추가

빛나님 PC 의 `C:\클로드코드_\kanji_site` 폴더를 **GitHub 최신본으로 자동으로 맞춥니다.**
(방향은 GitHub → PC 한쪽입니다. PC → GitHub 은 앞의 「원드라이브-깃허브 동기화」가 맡습니다.)

**켜 두면 알아서 합니다** — 브릿지가 켜질 때 한 번, 그다음 **10분마다** 최신 커밋을 확인해서
PC 폴더와 다르면 바뀐 파일만 받아 덮어씁니다. 2026-12-02 에 빛나님이 "복붙 동기화를 내가 해야 하냐"고
하신 뒤로는 손으로 할 일이 없습니다. 파일을 바꿨을 때만 `bridge/sync/outbox/kanji-site-sync-auto.md` 로 짧게 알립니다.

**우체통으로 한 번 더 확인시키기도 합니다.** `bridge/sync/inbox/` 에 아래 파일을 올리면 15초 안에 실행되고
결과가 `bridge/sync/outbox/<id>.md` 로 올라갑니다 (AI 는 한 명도 부르지 않습니다).

```json
{
  "id": "hoshi-kanji-sync-20261202-1",
  "prompt": "깃허브 최신 kanji_site 를 PC 폴더로 동기화해줘",
  "title": "PC 폴더 동기화",
  "mode": "kanji-site-sync",
  "sync": { "paths": ["index.html", "app.js", "style.css", "parts.js", "data", "img"], "force": false }
}
```

- `sync.paths` 생략 가능 (기본: `index.html` · `app.js` · `style.css` · `parts.js` · `data/` · `img/`, PC 에 `audio/` 가 있으면 `audio/` 까지).
- `sync.force: true` 면 “이미 맞춘 커밋”이어도 다시 확인합니다. `sync.dryRun: true` 면 무엇을 바꿀지 확인만 합니다.
- 같은 `id` 는 한 번만 실행됩니다 — 다시 시키려면 새 `id` 로 올립니다.

**지키는 것**

| | |
| --- | --- |
| 사이트 파일만 덮어씀 | `index.html` · `app.js` · `style.css` · `parts.js` · `data/` · `img/` (+ 있으면 `audio/`) |
| PC 전용 폴더는 안 건드림 | `audit/` · `raw/` · `review/` · `img_cand/` · `img_new/` 등은 읽지도 쓰지도 않음 |
| GitHub 에서 지운 파일은 안 지움 | PC 에 그대로 두고 보고서에만 적음 |
| 덮어쓰기 전 원본 보관 | `<PC 폴더>\.kanji-sync-backup\<시각>\` |
| PC 폴더를 새로 만들지 않음 | 폴더가 없으면 로그·보고서로만 알림 (`KANJI_SITE_SYNC_DIR` 로 위치 지정 가능) |

**받아 오는 방법** (내려받는 양을 최소로)

1. 최신 커밋 1번 확인 → 이미 맞춰 둔 커밋이면 **아무것도 받지 않음** (0.3초)
2. 파일 목록(tree) 1번으로 원격 크기·목록을 받아, PC 에 없거나 크기가 다른 파일만 받음
3. 크기가 같아도 커밋 비교(compare)에서 바뀐 파일로 나오면 내용까지 확인
4. 바뀐 파일이 400개를 넘으면(첫 동기화 등) 저장소 ZIP 하나(150MB 안팎)를 받아 **필요한 항목만 메모리에서 풀어 씀** — 임시 폴더를 만들지 않습니다
5. ZIP 이 막히면(방화벽·용량) 파일별로 받는 길로 자동 전환
6. 받지 못한 파일이 하나라도 있으면 “맞춘 커밋”으로 기록하지 않고 다음 확인 때 다시 시도

| 환경변수 | 기본값 | 설명 |
| --- | --- | --- |
| `KANJI_SITE_SYNC_DIR` | `C:\클로드코드_\kanji_site` | 맞출 PC 폴더 (없으면 이 폴더는 만들지 않고 건너뜀) |
| `KANJI_SITE_SYNC_REPO` / `_BRANCH` | `kangbitna90/kirakiranihongo` / `main` | 받아 올 저장소 (사이트가 저장소 루트에 있습니다) |
| `KANJI_SITE_SYNC_AUTO` | `1` (켬) | `off` 면 자동 확인을 끄고 우체통 지시로만 실행 |
| `KANJI_SITE_SYNC_INTERVAL_MS` | `600000` (10분) | 자동 확인 간격 (최소 1분) |

상태는 `http://localhost:3456/api/kanji-site-sync` (GET) 에서 보고, `POST /api/kanji-site-sync/now` 로 바로 돌려 볼 수 있습니다.
맞춰 둔 커밋은 `bridge/sync/kanji-site-sync.state.json` 에 남습니다 (내 PC 에만, GitHub 에는 안 올라감).

> 첫 동기화는 ZIP 을 받고 4천~1만 8천 개 파일을 쓰기 때문에 **1~3분** 걸릴 수 있습니다. 그 다음부터는 바뀐 파일만 받아 몇 초입니다.

결과 파일은 자동으로 저장됩니다.

| 경로 | 내용 |
| --- | --- |
| `bridge/out/<작업id>.md` | 마크다운 결과물 (그대로 복사해 사용) |
| `bridge/tasks/outbox/<작업id>.json` | 프롬프트·본문·상태가 담긴 JSON |
| `bridge/sync/outbox/<id>.md` · `.json` | GitHub 공용 우체통으로 같이 올라가는 사본 |

### 🗣️ 4자 토론 (debate) — 2026-12-03 추가

제미나이·챗지피티·클로드가 **한 주제를 두고 서로 주고받는** 모드입니다. (피쿠리는 지시서를 쓰고 결과를 최종 검토하는 네 번째 자리)

1. **1라운드** — 세 사람이 지시서의 모든 안건에 대해 각자 실행안·리스크·우선순위를 낸다 (서로의 답은 아직 못 봄)
2. **2라운드** — 앞선 기록을 모두 읽고, 상대 이름을 짚어 동의·반대하고 자기 안을 고친다
3. **합의안** — 의장(클로드 우선, 없으면 챗지피티)이 기록에 있는 것만 골라 한 장으로 정리한다. 합의가 안 된 쟁점은 「이견」 표에 남긴다

```json
{
  "id": "hoshi-kirakira-upcycle-20261203-1",
  "prompt": "토론 지시서 전문 (전제 자산·안건·규칙)",
  "title": "🗣️ 4자 토론 — 주제",
  "mode": "debate",
  "debate": { "rounds": 2, "chair": "claude" }
}
```

- `debate.rounds` — 1~3 (기본 2). 3라운드로 늘리면 모델 호출이 3회 더 늘어납니다.
- `debate.chair` — `claude` · `gpt` · `gemini` · `auto`(기본). 의장이 실패하면 다음 사람이 이어받습니다.
- 한 사람이 두 라운드 연속 실패하면 그 사람은 빼고 나머지로 끝까지 갑니다 (클로드 사용량 한도 대응).
- 의장까지 실패해도 **토론 기록은 버리지 않고** “합의안 없음 + 토론 전문” 보고서로 올라갑니다.
- 모델 호출은 `1라운드 3회 + 2라운드 3회 + 의장 1회 = 7회`, 보통 **15~20분** 걸립니다. 제미나이 무료 한도(모델별 하루 20회)로도 충분합니다.
- 결과는 `bridge/sync/outbox/<id>.md` 한 장에 **합의안 + 부록(라운드별 전문)** 으로 올라갑니다.
- **v1.6.0 부터**: 같은 내용을 사람이 읽기 좋게 정리한 **`reports/{날짜}-{제목}.md` · `.html`** 도 함께 저장·커밋합니다. HTML 은 외부 CDN 없이 한 파일로 끝나서 탐색기에서 더블클릭하면 브라우저에서 표·제목까지 바로 열립니다. (outbox 는 .json·.ping 과 섞여 찾기 어려워서 따로 모읍니다)
- 보고서 파일 이름은 `reports/2026-12-03-빛나는-일본어-4대-업사이클링-4자-토론-유튜브-블로그-앱-사이트.html` 처럼 **날짜 + 안전한 제목**으로 붙고, 윈도우에서 못 쓰는 문자와 이모지는 걷어냅니다. 실패한 작업·dry-run 은 만들지 않습니다.
- 이 모드는 **v1.5.0 이상**에 들어 있습니다. 그 전 PC에서 이 지시를 집으면 기본 3단계 파이프라인으로 돌아 토론이 되지 않으니, `start-windows.bat` 을 한 번 다시 켜 주세요(자동 업데이트).
- 새 모드가 필요한 지시는 **`bridge/sync/pending/`** 에 두면 됩니다. v1.5.0 이상 브릿지만 이 폴더를 읽어서, PC가 업데이트된 뒤에 처음 집어 갑니다. (구버전은 모르는 모드로 잘못 돌리는 일이 없습니다)

### 💻 PC 클로드 직접 실행 (claude-exec) — 2026-12-04 추가 (v1.7.0)

우체통 지시를 **대본·집필 틀로 감싸지 않고** PC 클로드에게 그대로 넘겨, 빛나님 PC의 작업 폴더에서
직접 일하게 하는 모드입니다. 영상 제작처럼 **로컬 음성·그림을 읽고, 코드를 쓰고, ffmpeg로 렌더하는 일**은
이 모드로만 끝까지 돕니다. (기존 3단계 프롬프트는 “A4 한 장 초안”을 받는 데 맞춰져 있고,
CLI 제한시간 기본값도 4분이라 영상 렌더에는 쓸 수 없었습니다.)

```json
{
  "id": "pikuri-doujiasun-video-20261204-1",
  "title": "🎬 『두자춘』 영상 제작",
  "mode": "claude-exec",
  "prompt": "(지시문 전문 — 감싸지 않고 그대로 전달됩니다)",
  "exec": {
    "folder": "두자춘",
    "cwd": null,
    "timeoutMs": 10800000,
    "permission": "skip",
    "model": null
  }
}
```

| 항목 | 기본값 | 설명 |
| --- | --- | --- |
| `exec.folder` | `두자춘` | `클로드코드_\<폴더>` 를 찾습니다. `杜子春`·`doujiasun` 처럼 이름이 달라도 검색합니다 |
| `exec.cwd` | 없음 | 찾은 경로를 직접 적으면 그곳만 확인합니다 (D 드라이브 등) |
| `exec.timeoutMs` | 3시간 | 2분~8시간으로 자릅니다. 넘기면 프로세스 나무를 통째로 종료합니다 |
| `exec.permission` | `skip` | `skip`=`--dangerously-skip-permissions`(파일 쓰기·명령 실행), `accept-edits`=편집만 허용 |
| `exec.model` | 클로드 기본값 | 필요하면 `sonnet`·`opus` 등 |

**동작**
1. 작업 폴더를 찾습니다 — `exec.cwd` → 각 드라이브의 `클로드코드_\<폴더>` → 바탕 화면·문서·원드라이브 → `클로드코드_` 안 이름 검색.
   못 찾으면 **아무것도 실행하지 않고** 확인한 경로 목록을 결과로 돌려줍니다.
2. 작업 폴더에서 `claude -p` 를 띄우고, 지시문을 표준입력으로 넣습니다. `output/` 폴더를 미리 만들어 둡니다.
3. 진행 상황은 `--output-format stream-json` 을 해석해 사무실 화면 로그에 45초마다 남깁니다(받지 못하는 버전이면 일반 출력으로 한 번 더).
4. 끝나면 `output/`(및 `out/`, `renders/`)의 파일 목록·크기와 클로드의 마지막 보고를 `bridge/sync/outbox/<id>.md` 로 올립니다.
   원본 출력 전문은 그 PC의 `bridge/out/<작업id>.claude.log` 에만 남습니다 (GitHub 에는 안 올라감).

**주의**
- 이 모드는 클로드에게 **파일 쓰기·명령 실행 권한**을 넘깁니다. 지시문은 믿을 수 있는 곳(피쿠리·빛나님)에서만 넣으세요.
- 실행 중에는 사무실 작업 큐를 하나 차지합니다. 그동안 다른 우체통 지시·프리셋은 줄을 섭니다.
- 시간 초과로 끝나도 그때까지 만든 파일은 폴더에 남습니다. 이어서 하려면 새 `id` 로 2차 지시를 올립니다.
- 확인: `node bridge/server.mjs --claude-exec-selftest bridge/sync/pending/<id>.json` — JSON·모드·지시문 길이·찾은 폴더·실행 인자만 출력하고 실제로 부르지 않습니다.
- 같은 `id` 의 결과가 **다른 모드**로 끝나 있으면(예: 구버전 브릿지가 `claude-exec` 를 모른 채 일반 3단계로 돌린 경우) 새 브릿지가 그 지시를 **다시 집어** 제대로 실행합니다.

---

## 5. GitHub 공용 우체통 — 피쿠리와 복붙 없이 주고받기
브릿지가 `kangbitna90/Ai-office` 저장소의 **`bridge/sync/` 폴더를 공용 책상**으로 씁니다.
윈도우 PC와 피쿠리(폰)가 같은 폴더를 보기 때문에 복사·붙여넣기가 필요 없습니다.

```
피쿠리(폰)
  └─ bridge/sync/inbox/hoshi-001.json  올림
        ↓  브릿지가 15초마다 확인
     윈도우 PC: 제미나이 → 챗지피티 → 클로드 실행
        ↓
  └─ bridge/sync/outbox/hoshi-001.md · hoshi-001.json  자동 업로드
        ↓  피쿠리가 읽고 3차 교차검수 → 폰으로 보고
```

- **PC 사무실 화면에서 시킨 작업도** 끝나면 자동으로 `bridge/sync/outbox/<작업id>.md` · `.json` 으로 올라갑니다.
- 받은 지시는 한 번만 실행됩니다. 처리 기록은 `bridge/sync/.state.json`(내 PC에만 저장, GitHub 에는 안 올라감)에 남습니다.
- 올리기 직전에 `ghp_...` · `sk-...` 처럼 보이는 토큰·키 문자열은 `[REDACTED]` 로 가립니다. **그래도 저장소는 공개이니 지시문에 개인정보나 비밀번호를 쓰지 마세요.**

### ① 한 번만 설정 (윈도우)

브릿지는 두 가지 방법 중 **되는 것을 자동으로** 고릅니다.

| 방법 | 준비 | 언제 쓰나 |
| --- | --- | --- |
| **A. 토큰 (권장)** | `setx GITHUB_TOKEN "ghp_..."` | ZIP 으로 받아서 `git` 이 없어도 됨 |
| **B. git** | 그냥 `git clone` 으로 받고 GitHub 로그인 돼 있으면 끝 | 이미 git 으로 쓰는 경우 |

#### A. 토큰 만들기 (`GITHUB_TOKEN`)

1. <https://github.com/settings/tokens> 접속 → **Generate new token**
   - **Tokens (classic)** → 이름 `ai-office-bridge`, 만료일 원하는 대로 → 권한 **`repo`** 체크 → Generate
   - 또는 **Fine-grained tokens** → Repository access: **Only select repositories → `Ai-office`**
     → Permissions → **Contents: Read and write** 만 켜면 됩니다.
2. 만들어진 `ghp_...` 값을 윈도우 명령 프롬프트(cmd)에서 한 번만 등록:

```bat
setx GITHUB_TOKEN "ghp_여기에붙여넣기"
```

3. **새 터미널**을 열고 `bridge\start-windows.bat` 을 다시 실행합니다. (`setx` 는 새 창부터 적용)

> 토큰은 이 PC의 환경변수에만 저장되고 저장소에는 절대 올라가지 않습니다.
> 채팅·메모·`bridge/sync/` 어디에도 토큰을 적지 마세요.

#### B. git 으로 쓰기

`git clone https://github.com/kangbitna90/Ai-office.git` 로 받은 폴더라면
`GITHUB_TOKEN` 없이도 `origin` 으로 commit/push 해서 주고받습니다.
(Windows Git Credential Manager 에 로그인돼 있어야 합니다. 처음 push 할 때 로그인 창이 뜹니다.)

### ② 확인

브릿지를 켜면 검은 창에 한 줄이 나옵니다.

```
우체통    GitHub 토큰 연결 · kangbitna90/Ai-office@main (15초마다 확인)
```

사무실 화면 오른쪽 위 **모드 버튼 → 로컬 브릿지 연결** 창에서도 볼 수 있습니다.

| 표시 | 뜻 |
| --- | --- |
| `연결됨 (token)` | `GITHUB_TOKEN` 으로 연결됨 |
| `연결됨 (git)` | git 저장소로 연결됨 |
| `미설정 — GITHUB_TOKEN 또는 git 로그인 필요` | 위 A 또는 B 를 하면 됩니다 |

`http://localhost:3456/api/health` 의 `sync` 항목에서도 같은 상태(`mode`, `lastSyncAt`, `lastError`)를 볼 수 있습니다.

### ③ 지시 파일 형식 (`bridge/sync/inbox/*.json`)

피쿠리가 올리는 파일은 아래 모양입니다. `id` 가 결과 파일 이름이 됩니다.

```json
{
  "id": "hoshi-20261130-001",
  "prompt": "다음 주 유튜브 숏츠 주제 3개 뽑아줘",
  "title": "숏츠 주제",
  "skipAgents": ["claude"],
  "mode": "kanji-crosscheck",
  "createdAt": "2026-11-30T22:00:00.000Z"
}
```

- `prompt` 만 있으면 실행됩니다. `skipAgents` · `mode` 는 생략 가능합니다.
- `mode: "kanji-site-sync"` 로 올리면 AI 를 부르지 않고 **PC 폴더 동기화만** 합니다 (4장의 🔄 항목 참고). `sync: { paths, force, dryRun }` 로 범위를 좁힐 수 있습니다.
- `mode: "debate"` 는 **4자 토론**입니다 (4장의 🗣️ 항목 참고). `debate: { rounds, chair }` 로 라운드 수·의장을 정합니다.
- `id` 는 **주문마다 새로** 지어 주세요. 같은 `id` 는 한 번만 실행되므로, 다시 시키려면 새 `id` 를 씁니다.
- 결과는 `bridge/sync/outbox/<id>.md`(보고서) 와 `<id>.json`(`status`, `body`, `prompt` 포함)으로 올라갑니다.
- 접수되면 먼저 `status: "running"` 이 올라가고, 끝나면 `status: "done"`(또는 `error`)으로 바뀝니다.

### ④ 잘 안 될 때

| 증상 | 확인할 것 |
| --- | --- |
| `미설정 — GITHUB_TOKEN 또는 git 로그인 필요` | `setx` 후 **새 터미널**에서 브릿지를 다시 켰는지. `echo %GITHUB_TOKEN%` 로 확인 |
| `최근 문제: GitHub GET ... → 401` | 토큰 오타·만료. 새 토큰으로 `setx` 다시 |
| `→ 403` / `→ 404` | 토큰 권한에 **Contents: Read and write** 가 있는지, 저장소 이름이 `Ai-office` 가 맞는지 |
| 지시를 올렸는데 반응이 없음 | 브릿지 창이 켜져 있는지, 15초 정도 기다렸는지. `bridge/sync/inbox` 파일 이름이 `.json` 인지 |
| 결과가 안 올라감 | 브릿지 로그의 `GitHub 우체통 업로드 실패` 줄 확인. 인터넷·방화벽 확인 |

---

## 6. `tasks/inbox.json` 으로 지시하기

화면을 열지 않고 파일로 지시할 수도 있습니다. `bridge/tasks/inbox.json`:

```json
{
  "tasks": [
    { "prompt": "다음 주 유튜브 숏츠 주제 3개 뽑아줘", "title": "숏츠 주제" },
    { "prompt": "빛나는 일본어 교차검수해줘", "mode": "kanji-crosscheck", "skipAgents": ["claude"] }
  ]
}
```

저장하면 브릿지가 1초 안에 감지해서 실행합니다.
이미 처리한 항목은 `tasks/.state.json` 에 기록되어 두 번 실행되지 않습니다.

---

## 7. 문제 해결

| 증상 | 확인할 것 |
| --- | --- |
| 브릿지 창이 바로 닫힘 | Node.js 미설치 또는 `npm` 경로 문제 → `node -v` 확인 |
| 처음 실행 때 창이 멈춘 듯함 | `dist` 가 없어 `npm install` + `npm run build` 를 자동 실행 중입니다. 1~3분 기다리세요 |
| `npm install` 실패 | 인터넷 연결 확인 후 다시 실행. 회사·학교 PC 는 npm 프록시 설정이 필요할 수 있음 |
| "bridge 폴더만 받으신 것 같습니다" | ZIP 을 풀지 않고 `bridge` 폴더만 꺼낸 경우입니다. 저장소 전체를 풀고 `bridge\start-windows.bat` 실행 |
| 화면에 "브릿지를 찾지 못했어요" | 브릿지 창이 켜져 있는지, 주소가 `http://localhost:3456` 인지 확인 |
| Claude가 "미설치" | `claude -p "안녕"` 이 되는지 확인. 안 되면 `npm i -g @anthropic-ai/claude-code` 재실행 |
| Gemini가 "미설치" | `GEMINI_API_KEY`(또는 `GOOGLE_API_KEY`)를 `setx` 했는지, **새 터미널**에서 다시 켰는지 확인. 키 없이 CLI 로 쓰려면 `gemini -p "안녕"` 확인. PowerShell 실행 정책 오류면 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Gemini API `403 API_KEY_SERVICE_BLOCKED` / `ACCESS_TOKEN_TYPE_UNSUPPORTED` | `AQ.` Vertex Express 키가 AI Studio 주소에서 막힌 경우입니다. 최신 `bridge/server.mjs` 는 자동으로 Vertex 주소로 한 번 더 부릅니다 → `git pull` 후 재실행. 계속 실패하면 브릿지 창에 찍힌 두 응답 본문을 확인하세요 |
| Gemini API `429 Quota exceeded` · `503 overloaded` | 최신 `bridge/server.mjs` 는 구글이 알려 준 시간만큼 기다렸다 다시 부르고, 안 되면 후보 모델로 넘어갑니다. 그래도 계속 막히면 무료 티어 한도를 다 쓴 것이니 AI Studio 에서 할당량을 확인하거나 다음 날 다시 실행하세요 |
| Gemini 응답이 비었습니다 (`MAX_TOKENS`) | 배치가 커서 JSON 이 잘린 경우입니다. 지시문에 `배치 25자`처럼 크기를 줄이거나 `setx KANJI_BATCH_SIZE "25"` |
| OpenAI가 "키 없음" | `setx OPENAI_API_KEY "sk-..."` 후 **새 터미널**에서 브릿지 재실행 |
| 결과가 30초 넘게 안 옴 | CLI가 로그인 대기 중일 수 있습니다. 해당 터미널에서 한 번 직접 실행해 로그인하세요 |
| `'...\npm\gemini" "-p" "...' is not recognized` | 예전 버전(1.3.1 이전)의 윈도우 인용 버그입니다. `git pull` 로 최신 `bridge/server.mjs` · `bridge/lib/win-cmd.mjs` 를 받으세요 |
| `종료 코드 1` + `--help` 목록(`--accept-raw-output-risk …`)이 찍힘 | Gemini CLI 가 인자를 거부한 것입니다. 예전 브릿지가 `-p` 에 값을 주지 않아 생겼습니다. `git pull` 로 최신 `bridge/server.mjs` 를 받으세요 (이제 셔틀을 거치지 않고 `-p` 에 항상 값을 넣습니다) |
| `Gemini CLI is not running in a trusted directory` (종료 코드 55) | 신뢰 목록에 없는 폴더(새로 푼 ZIP)에서 비대화형으로 부른 경우입니다. 최신 `bridge/server.mjs` 는 모든 제미나이 호출에 `--skip-trust` 를 붙입니다 → `git pull` 후 다시 실행. 직접 확인은 `gemini --skip-trust -p "안녕"` |
| Gemini가 "미설치"인데 `gemini -v` 는 됨 | 셔틀(`gemini.cmd`) 안의 진입 파일을 찾지 못한 경우입니다. `npm i -g @google/gemini-cli` 로 다시 설치하거나 `set GEMINI_CMD=<gemini.js 전체 경로>` 로 지정하세요 |
| 포트 충돌 | `set PORT=3460` 후 실행, 사무실 화면에서 주소를 `http://localhost:3460` 로 변경 |
| 시작할 때 `[자동 업데이트]` 가 오래 걸림 | 새 버전을 내려받아 압축을 푸는 중입니다. 한 번만 걸립니다. 계속 느리면 `set NO_AUTO_UPDATE=1` 로 끄고 실행 |
| `[자동 업데이트] 업데이트를 확인하지 못했습니다` | 인터넷이 없거나 GitHub 이 막힌 상태입니다. 지금 있는 파일로 그대로 시작하므로 브릿지는 정상 동작합니다 |
| `[자동 업데이트] 파일을 바꾸지 못했습니다` | 폴더 쓰기 권한(예: Program Files 안) 문제일 수 있습니다. 압축을 `C:\ai-office` 처럼 내 문서 폴더에 풀어 주세요 |

### 다른 PC/폰에서 접속
기본값은 **이 PC 안에서만**(`127.0.0.1`) 접속됩니다. 같은 와이파이의 폰에서 쓰려면:

```bat
set HOST=0.0.0.0
node server.mjs
```
그리고 폰 브라우저에서 `http://<PC의 IP>:3456` 을 엽니다.
(공유기·방화벽에서 3456 포트 허용이 필요할 수 있습니다. 외부 인터넷에 노출하지 마세요.)

### 호스팅된 사무실(GitHub Pages)에서 연결
화면은 인터넷에 두고 실행만 이 PC에서 하고 싶다면, 사무실 오른쪽 위 **데모 모드** 버튼을 눌러
주소에 `http://localhost:3456` 을 넣고 **연결 테스트**를 누르면 됩니다.
브라우저가 `https` 페이지에서 `http://localhost` 를 막는 경우가 있으니, 그때는 브릿지가 서빙하는
`http://localhost:3456` 화면을 쓰는 것이 가장 확실합니다.

---

## 8. 구조

```
bridge/
├─ server.mjs          브릿지 본체 (HTTP + WebSocket + CLI 실행 + inbox 감시 + GitHub 우체통)
├─ auto-update.mjs     시작할 때 GitHub 최신 코드로 맞추는 자동 업데이트
├─ auto-update.test.mjs 자동 업데이트 테스트 (node --test bridge/auto-update.test.mjs)
├─ lib/
│  ├─ win-cmd.mjs      윈도우 인용 도우미 + npm `.cmd` 셔틀 → 진입 JS 파일 해석 (cmd.exe 없이 node 로 실행)
│  ├─ win-cmd.test.mjs 단위 테스트 (node --test bridge/lib/win-cmd.test.mjs)
│  ├─ gemini-retry.mjs 제미나이 429·503 대기 시간 해석 · 모델 후보 순환 · 호출 간격
│  ├─ gemini-retry.test.mjs 단위 테스트 (node --test bridge/lib/gemini-retry.test.mjs)
│  ├─ debate.mjs      4자 토론 프롬프트·라운드 진행·합의안 보고서 모양
│  ├─ debate.test.mjs 단위 테스트
│  ├─ report-export.mjs 토론 결과 → reports/ 의 MD·단일 HTML (마크다운 변환·파일 이름 정리)
│  └─ report-export.test.mjs 단위 테스트
├─ start-windows.bat   윈도우 실행 파일
├─ tasks/
│  ├─ inbox.json       파일로 지시 넣는 곳 (이 PC 에서만)
│  └─ outbox/          결과 JSON (이 PC 에서만)
├─ sync/
│  ├─ inbox/           피쿠리가 올리는 지시 JSON (GitHub 와 같은 폴더)
│  ├─ outbox/          결과 MD·JSON (자동 업로드)
│  └─ .state.json      처리 기록 (이 PC 에만, .gitignore)
└─ out/                결과 마크다운

(reports/ 는 저장소 루트 — 토론이 끝나면 자동으로 쌓이는 읽기용 MD·HTML)
```

### API 요약

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/api/health` | 상태 + 설치된 CLI + GitHub 우체통(`sync`) 상태 |
| POST | `/api/task` | `{ "prompt": "...", "skipAgents": ["claude"], "mode": "kanji-crosscheck" }` → 작업 생성 (`mode: "debate"` + `debate: { rounds, chair }` 는 4자 토론) |
| GET | `/api/task/:id` | 진행 상태·로그·결과물 |
| POST | `/api/task/:id/revision` | `{ "instruction": "...", "skipAgents": ["claude"] }` → 수정 재실행 (skip 설정은 원 작업에서 이어받음) |
| GET | `/api/tasks` | 최근 작업 목록 |
| GET | `/api/sync` | GitHub 우체통 상태만 보기 |
| POST | `/api/sync/now` | 15초를 기다리지 않고 지금 한 번 확인 |
| WS | `/ws` | 작업 상태 실시간 브로드캐스트 |

---

## 보안 메모

- 기본 바인딩은 `127.0.0.1` 입니다. 이 PC 밖에서는 접근할 수 없습니다.
- 브릿지는 **이 PC의 CLI를 실행**할 수 있으므로, 신뢰하는 네트워크에서만 `HOST=0.0.0.0` 을 사용하세요.
- 사무실 화면은 브릿지에 작업을 보낼 뿐, 파일을 임의로 읽거나 지우지 않습니다. 결과물은 `out/` 에만 저장됩니다.
- `.gitignore` 는 `GITHUB_TOKEN`·`.state.json`·업로드 사본을 GitHub 에 올리지 않도록 막습니다.
  (`git` 모드에서는 우체통 파일만 `git add -f` 로 골라 commit 합니다.)
