# 빛나님 AI 사무실 · 호시 부장

> "대표님 지시 → 호시 부장 → 팀 협업 → 결과물 검토 → 승인"

2D 사무실에서 **호시 부장(ㅎ)** 이 **제미나이 · 챗지피티 · 클로드**에게 일을 나눠주고,
각자 데스크에서 작업한 뒤 결과물을 들고 오는 모습을 실제로 볼 수 있는 협업 시뮬레이터입니다.
브라우저만으로 도는 **데모 모드**와, 윈도우 PC의 **실제 Claude Code · Gemini CLI · OpenAI**로
작업시키는 **로컬 브릿지**를 한 세트로 담았습니다.

| 메인 | 협업 중 | 결과물 검토 |
| --- | --- | --- |
| ![](docs/screens/ai-office-01-main.png) | ![](docs/screens/ai-office-02-collab.png) | ![](docs/screens/ai-office-03-review.png) |

---

## 1. 빠르게 실행

```bash
cd ai-office
npm install
npm run dev        # http://localhost:5000
```

빌드해서 보기:

```bash
npm run build      # tsc --noEmit + vite build
npm run preview    # http://localhost:4173
```

> Node.js 20 기준으로 개발·검증했습니다. (Node 18 이상)

---

## 2. 무엇이 되나

### 사무실
- **6개 구역**: 부장실 · 유튜브 기획·제작존 · 게임 개발존 · 블로그존 · 회의 테이블 · 휴게실
- **4명의 캐릭터**: 호시(부장 · ㅎ, 금색 넥타이·안경) / 제미나이(영상·자료 분석) /
  챗지피티(제목·후킹·아이디어, 헤드폰) / 클로드(대본·코딩·집필)
- 이름표 · 상태 배지 · 말풍선 · 걷기/타이핑/생각/인사/수정/취침 포즈를 모두 벡터로 그림 (이미지 파일 0개)
- 벽시계(실제 시각), 커피 김, 모니터 깜빡임, 커튼 사이 햇빛, 식물 흔들림, 소파에서 자는 고양이

### 지시 → 협업
- 하단 지시창: 준비된 4가지 업무 + 자유 입력
  1. **KAIMONO 쇼핑 숏츠 3편 기획**
  2. **KOTOBA QUEST 보스전 설계**
  3. **할매복국 블로그 리뷰 초안**
  4. **🔍 빛나는 일본어 교차검수** — 제미나이와 챗지피티가 `kanji_site/data`의 **N5~N1 한자 2,136자**(표제어·음독·훈독·후리가나·한국어 뜻·예문·번역)를
     같은 배치로 나눠 각자 검수하고, **두 모델이 함께 지적한 오류 / 한쪽만 지적한 항목(확인 필요)** 으로 정리
- 호시 부장이 해당 담당자에게 **걸어가서** 지시 → 담당자는 데스크로 이동해 작업 →
  다음 담당자에게 **직접 인계** → 마지막 담당자가 부장님께 보고
- 작업 중에는 **진행 로그**와 팀 현황이 실시간으로 갱신됩니다.

### 클로드 제외 모드 (사용량 한도 초과 시)
- 지시창 오른쪽 **클로드 제외 (한도 초과 시)** 스위치를 켜면 Claude 없이 **제미나이 → 챗지피티**만으로 작업이 끝납니다.
- 켠 상태는 `localStorage`(`ai-office.skipClaude`)에 저장되어 새로 고쳐도 유지되고, 검토 창까지 그대로 도착합니다.
- 브릿지 모드에서는 `skipAgents: ["claude"]` 가 전달되고, 스위치를 켜지 않았더라도 클로드가
  `rate limit` · `usage limit` · `quota` · `한도` 오류를 돌려주면 자동으로 제외하고 작업을 완료 처리합니다.

### 결과물 검토
- 결과물이 준비되면 담당자 머리 위에 **🙋 확인 필요** 배지가 뜹니다.
- **캐릭터를 클릭**하거나 오른쪽 팀 현황의 **확인 필요** 항목을 누르면 검토 창이 열립니다.
- **📋 결과 복사** → 제미나이 + 챗지피티 보고서 전체를 한 번에 복사해 호시에게 그대로 붙여넣을 수 있습니다.
- **[✅ 승인]** → 색종이 축하와 함께 저장 준비 완료
- **[✏️ 수정 지시]** → 지시를 적어 보내면 담당자가 다시 작업해 **v2** 로 돌아옵니다. (이전 버전은 아래에 보존)

### 휴게실
- 일이 없으면 팀이 소파로 가서 **💤** 또는 커피머신으로 가서 **☕** 충전합니다.
- 새 지시가 들어오면 다시 데스크로 돌아옵니다.

### 화면
- **HiDPI/Retina 대응**: devicePixelRatio(최대 2.5배)로 캔버스를 그리고 벡터로 그려 어떤 배율에서도 선명합니다.
- **반응형**: 데스크톱(1280×800)과 아이폰(390×844) 모두 최적화. 모바일은 캐릭터를 따라가는 카메라 + 드래그 이동 + 로그 시트.
- 폰트: **Pretendard**(OFL 1.1) 를 번들에 포함.

---

## 3. 데모 모드 vs 로컬 브릿지

| | 데모 모드 | 로컬 브릿지 |
| --- | --- | --- |
| 준비 | 없음 (브라우저만) | 윈도우 PC + Node.js + CLI |
| 결과물 | 미리 준비된 샘플 (수정 지시도 로컬에서 반영) | 실제 Claude Code · Gemini CLI · OpenAI 실행 |
| 표시 | 오른쪽 위 **● 데모 모드** | **● 로컬 브릿지** (초록) |
| 저장 | - | `bridge/out/<id>.md`, `bridge/tasks/outbox/<id>.json` |

브릿지는 `bridge/` 폴더에 있고, **외부 패키지 없이** Node 18+ 만으로 동작합니다.
자세한 윈도우 설치·실행 방법은 **[bridge/README.md](bridge/README.md)** 를 보세요.

### 호시와 복붙 없이 주고받기 — GitHub 공용 우체통

브릿지는 `kangbitna90/Ai-office` 의 **`bridge/sync/`** 폴더를 공용 책상으로 씁니다.
호시가 `bridge/sync/inbox/<id>.json` 으로 지시를 올리면 PC 브릿지가 15초 안에 받아 실행하고,
결과를 `bridge/sync/outbox/<id>.md` · `.json` 으로 되돌려 올립니다. PC 사무실에서 시킨 작업도 자동 업로드됩니다.

- 토큰 방식: `setx GITHUB_TOKEN "ghp_..."` (저장소 Contents 읽기/쓰기) → git 없이 ZIP 으로 받아도 동작
- git 방식: `git clone` 으로 받았고 GitHub 로그인이 돼 있으면 그대로 동작
- 자세한 설정·문제 해결: **[bridge/README.md](bridge/README.md) 5장**

```bat
:: 사무실 빌드 + 브릿지 실행 (한 번에)
cd ai-office\bridge
start-windows.bat
```

`dist` 가 없으면 `start-windows.bat` 이 `npm install` → `npm run build` 를 자동으로 먼저 실행합니다.
(처음 한 번만, 1~3분)

`start-windows.bat` 은 실행할 때마다 GitHub(`kangbitna90/Ai-office@main`)의 **최신 버전으로 자동 업데이트**한 뒤 브릿지를 켭니다.
ZIP 으로 받아 `git` 이 없어도 되고, `bridge/out` · `tasks` · `sync` 같은 사용 기록은 건드리지 않습니다.
(끄기: `start-windows.bat --skip-update` · 자세히: **[bridge/README.md](bridge/README.md) 2장**)

브라우저가 `http://localhost:3456` 을 열고, 오른쪽 위 상태가 **로컬 브릿지**로 바뀌면 끝입니다.

---

## 4. 구조

```
ai-office/
├─ index.html
├─ src/
│  ├─ main.ts          앱 부트스트랩 (engine + ui + bridge 연결)
│  ├─ engine.ts        게임 루프, 카메라(HiDPI), 이동 경로, 협업 시나리오, 검토 대기
│  ├─ world.ts         사무실 평면도·가구·조명·구역 (모두 Canvas 벡터)
│  ├─ characters.ts    캐릭터 드로잉 (표정/포즈/이름표/말풍선/확인 배지)
│  ├─ data.ts          팀 정의, 프리셋 지시, 샘플 결과물, 수정안 생성
│  ├─ bridge.ts        로컬 브릿지 클라이언트 (health · task · revision polling)
│  ├─ ui.ts            지시창, 팀 현황, 로그, 검토 모달, 브릿지 설정, 토스트
│  └─ styles.css       UI 스타일 (다크 아님 · 따뜻한 종이 톤)
├─ scripts/
│  ├─ verify.py        헤드리스 Chromium E2E 검증 (데스크톱+모바일)
│  ├─ sync_mock_test.py 가짜 GitHub API·로컬 git 저장소로 양방향 우체통 검증
│  └─ verify-results.json
└─ bridge/             윈도우 로컬 브릿지 (server.mjs · start-windows.bat · README)
   └─ sync/inbox · sync/outbox   호시와 주고받는 GitHub 공용 우체통
```

### 이동 경로
캐릭터는 복도 노드 그래프(3개 가로 복도 × 5개 세로 연결)를 최단 경로로 걸어갑니다.
책상·회의 테이블·소파처럼 가구가 있는 곳은 전용 접근 지점을 거쳐 자연스럽게 도착합니다.

---

## 5. 검증

```bash
cd ai-office
export PATH=/workspace/.local/node/node-v20.18.1-linux-x64/bin:$PATH
npm run build
python3 scripts/verify.py```

`scripts/verify.py` 는 `vite preview` 로 dist 를 띄우고 헤드리스 Chromium에서 다음을 확인합니다.

- 빌드 결과·폰트 로드·HiDPI 백킹 스토어(2x/3x)
- 6개 구역, 4명 팀, 캔버스 렌더링, 가로 스크롤 없음
- 프리셋 지시 → 캐릭터 이동/작업 → 로그 → 확인 배지
- 캐릭터 클릭으로 검토 창 열기 → 수정 지시(v2) → 승인 → 상태 해제
- **클로드 제외 스위치**: 켜기/끄기 → `localStorage` 유지 → 새로 고침 후에도 유지 → 팀 현황에 "제외 중" 표시
- **빛나는 일본어 교차검수 프리셋**: 클로드 없이 제미나이·챗지피티만으로 한자 데이터(N5~N1) 교차검수 → 합의/단독 지적 → 승인
- **결과 복사**: 검토 창 버튼 → 클립보드에 보고서 전체(제미나이 + 챗지피티) 복사
- 휴게실 이동(💤/☕)
- 자유 입력 지시
- 모바일(390×844, DPR 3): 레이아웃·로그 시트·검토 시트·승인·클로드 제외 스위치
- 콘솔/페이지 에러 **0건**

최근 결과: **72/72 통과, 콘솔 에러 0건** (`scripts/verify-results.json`).

우체통(양방향 동기화)은 `scripts/sync_mock_test.py` 로 **38/38 통과** (`scripts/sync-test-results.json`).
한자 교차검수 파이프라인(전수 2,136자 배치·병합·보고서)은 `scripts/kanji_crosscheck_test.py` 로 **43/43 통과**
(`scripts/kanji-test-results.json`, 가짜 모델·실제 kanji_site/data 사용 · 우체통 지시 → outbox 업로드까지).

브릿지 동작은 별도로 가짜 `claude` CLI(한도 오류)로 확인했습니다: 기본 작업에서 클로드가 한도 오류를 돌려주면
"클로드 사용량 한도 초과 → 제미나이·챗지피티 결과로 완료 처리" 로그와 함께 완료되고,
`skipAgents: ["claude"]` · `activeAgents` · `mode: "kanji-crosscheck"` · 수정(revision) 승계, 클로드가 한도 문구를 표준출력으로 돌려주는 경우까지 28/28 통과.

---

## 6. 배포 (GitHub Pages 등)

**라이브 데모:** <https://kangbitna90.github.io/Ai-office/> (GitHub Pages · `gh-pages` 브랜치가 `dist/` 를 서빙)

`vite.config.ts` 에 `base: './'` 로 설정되어 있어 **어느 하위 경로에 올려도** 그대로 동작합니다.

```bash
npm run build
# dist/ 폴더를 GitHub Pages(또는 원하는 정적 호스팅)에 업로드
```

하위 경로(`/sub/`) 서빙 테스트와 모바일 뷰포트 테스트를 마쳤습니다.

> 호스팅된 사이트에서 로컬 브릿지에 붙을 때는 오른쪽 위 **데모 모드** 버튼 → 주소에
> `http://localhost:3456` 입력 → **연결 테스트**. 브라우저가 https 페이지에서 localhost 호출을
> 막는 경우에는 브릿지가 서빙하는 `http://localhost:3456` 화면을 사용하세요.

---

## 7. 참고

- `kotoba-quest`, `kanji-warrior-game` 폴더는 이 작업에서 **수정하지 않았습니다.**
- Pretendard 폰트: SIL Open Font License 1.1 (번들 포함).
- 이 저장소의 결과물은 프로토타입입니다. 실제 업무 자동화에 쓰기 전에는 브릿지 CLI 권한과
  결과물 검토 절차를 한 번 더 확인하세요.
