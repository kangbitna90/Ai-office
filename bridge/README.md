# 빛나님 AI 사무실 · 로컬 브릿지 (Windows)

사무실 화면에서 내린 지시를 **이 PC의 진짜 AI CLI**로 실행해 주는 작은 서버입니다.
추가 설치 패키지는 없고, Node.js 18 이상만 있으면 됩니다.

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

### ③ Gemini CLI (무료 계정으로 시작 가능)
```bat
npm install -g @google/gemini-cli
gemini
```
Google 계정으로 로그인합니다. 확인: `gemini -p "안녕"`.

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
2. 호시 부장이 팀을 움직이고, 마지막에 결과물이 도착합니다.
3. 담당자 머리 위 **확인 필요** 배지를 누르면 검토 창이 열립니다.
4. **결과 복사**로 보고서 전체를 한 번에 복사하거나, **승인**·**수정 지시**를 고릅니다.

### 클로드 제외 모드 (사용량 한도 초과 시)

Claude Code 가 한도에 걸렸을 때는 사무실 아래 지시창 오른쪽의 **클로드 제외 (한도 초과 시)** 스위치를 켜세요.

- 화면: 제미나이·챗지피티만으로 작업이 끝나고, 클로드는 데스크에서 "제외 중"으로 표시됩니다.
- 브릿지: `POST /api/task` 에 `skipAgents: ["claude"]` 가 전달되어 클로드 단계를 아예 실행하지 않습니다.
- 스위치를 켜지 않았더라도 클로드가 `rate limit` · `usage limit` · `quota` · `한도` 같은 오류를 돌려주면
  브릿지가 자동으로 클로드를 제외하고 **"클로드 사용량 한도 초과 → 제미나이·챗지피티 결과로 완료 처리"** 로그를 남긴 뒤 작업을 완료합니다.
- 설정은 브라우저 localStorage(`ai-office.skipClaude`)에 저장되어 새로 고쳐도 유지됩니다.

### 빛나는 일본어 교차검수

`🔍 빛나는 일본어 교차검수` 프리셋은 <https://kangbitna90.github.io/kanji-warrior-game/kanji_site/> 를
제미나이(UI/UX·모바일/PC 레이아웃)와 챗지피티(후리가나·오디오·뜻 정확도, N1 누락)가 나눠서 확인하고,
**오류 후보 / 개선점 / 확인 필요** 세 묶음으로 정리합니다. 이 프리셋은 클로드를 쓰지 않습니다.

결과 파일은 자동으로 저장됩니다.

| 경로 | 내용 |
| --- | --- |
| `bridge/out/<작업id>.md` | 마크다운 결과물 (그대로 복사해 사용) |
| `bridge/tasks/outbox/<작업id>.json` | 프롬프트·본문·상태가 담긴 JSON |

---

## 5. `tasks/inbox.json` 으로 지시하기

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

## 6. 문제 해결

| 증상 | 확인할 것 |
| --- | --- |
| 브릿지 창이 바로 닫힘 | Node.js 미설치 또는 `npm` 경로 문제 → `node -v` 확인 |
| 처음 실행 때 창이 멈춘 듯함 | `dist` 가 없어 `npm install` + `npm run build` 를 자동 실행 중입니다. 1~3분 기다리세요 |
| `npm install` 실패 | 인터넷 연결 확인 후 다시 실행. 회사·학교 PC 는 npm 프록시 설정이 필요할 수 있음 |
| "bridge 폴더만 받으신 것 같습니다" | ZIP 을 풀지 않고 `bridge` 폴더만 꺼낸 경우입니다. 저장소 전체를 풀고 `bridge\start-windows.bat` 실행 |
| 화면에 "브릿지를 찾지 못했어요" | 브릿지 창이 켜져 있는지, 주소가 `http://localhost:3456` 인지 확인 |
| Claude가 "미설치" | `claude -p "안녕"` 이 되는지 확인. 안 되면 `npm i -g @anthropic-ai/claude-code` 재실행 |
| Gemini가 "미설치" | `gemini -p "안녕"` 확인. PowerShell 실행 정책 오류면 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| OpenAI가 "키 없음" | `setx OPENAI_API_KEY "sk-..."` 후 **새 터미널**에서 브릿지 재실행 |
| 결과가 30초 넘게 안 옴 | CLI가 로그인 대기 중일 수 있습니다. 해당 터미널에서 한 번 직접 실행해 로그인하세요 |
| 포트 충돌 | `set PORT=3460` 후 실행, 사무실 화면에서 주소를 `http://localhost:3460` 로 변경 |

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

## 7. 구조

```
bridge/
├─ server.mjs          브릿지 본체 (HTTP + WebSocket + CLI 실행 + inbox 감시)
├─ start-windows.bat   윈도우 실행 파일
├─ tasks/
│  ├─ inbox.json       파일로 지시 넣는 곳
│  └─ outbox/          결과 JSON
└─ out/                결과 마크다운
```

### API 요약

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/api/health` | 상태 + 설치된 CLI 확인 |
| POST | `/api/task` | `{ "prompt": "...", "skipAgents": ["claude"], "mode": "kanji-crosscheck" }` → 작업 생성 |
| GET | `/api/task/:id` | 진행 상태·로그·결과물 |
| POST | `/api/task/:id/revision` | `{ "instruction": "...", "skipAgents": ["claude"] }` → 수정 재실행 (skip 설정은 원 작업에서 이어받음) |
| GET | `/api/tasks` | 최근 작업 목록 |
| WS | `/ws` | 작업 상태 실시간 브로드캐스트 |

---

## 보안 메모

- 기본 바인딩은 `127.0.0.1` 입니다. 이 PC 밖에서는 접근할 수 없습니다.
- 브릿지는 **이 PC의 CLI를 실행**할 수 있으므로, 신뢰하는 네트워크에서만 `HOST=0.0.0.0` 을 사용하세요.
- 사무실 화면은 브릿지에 작업을 보낼 뿐, 파일을 임의로 읽거나 지우지 않습니다. 결과물은 `out/` 에만 저장됩니다.
