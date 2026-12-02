var Ft=Object.defineProperty;var Ut=(t,e,s)=>e in t?Ft(t,e,{enumerable:!0,configurable:!0,writable:!0,value:s}):t[e]=s;var b=(t,e,s)=>Ut(t,typeof e!="symbol"?e+"":e,s);(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))o(i);new MutationObserver(i=>{for(const a of i)if(a.type==="childList")for(const n of a.addedNodes)n.tagName==="LINK"&&n.rel==="modulepreload"&&o(n)}).observe(document,{childList:!0,subtree:!0});function s(i){const a={};return i.integrity&&(a.integrity=i.integrity),i.referrerPolicy&&(a.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?a.credentials="include":i.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function o(i){if(i.ep)return;i.ep=!0;const a=s(i);fetch(i.href,a)}})();const I={hoshi:{id:"hoshi",name:"피쿠리",short:"피",role:"대장 · 지시 총괄",tag:"대장",emojiFallback:"피",color:"#3a6ae4",color2:"#1b3478",home:{x:253,y:482},desk:{x:253,y:482},idleSpot:{x:253,y:482},zone:"홀 · 복국상"},gemini:{id:"gemini",name:"제미나이",short:"제",role:"분석 · 자료",tag:"대선",emojiFallback:"✦",color:"#2fb6a4",color2:"#1668d6",home:{x:253,y:742},desk:{x:253,y:742},idleSpot:{x:568,y:742},loungeSpot:{x:568,y:742},zone:"홀 · 복국상"},gpt:{id:"gpt",name:"챗지피티",short:"챗",role:"아이디어 · 카피",tag:"직원",emojiFallback:"✳",color:"#19b48b",color2:"#0b7a5c",home:{x:953,y:742},desk:{x:953,y:742},idleSpot:{x:724,y:742},loungeSpot:{x:724,y:742},zone:"홀 · 창가"},claude:{id:"claude",name:"클로드",short:"클",role:"집필 · 대본",tag:"좋은데이",emojiFallback:"✎",color:"#e08a63",color2:"#b4552f",home:{x:953,y:482},desk:{x:953,y:482},idleSpot:{x:724,y:546},loungeSpot:{x:724,y:546},zone:"홀 · 창가"}},vt=["hoshi","gemini","gpt","claude"],Rt=`빛나님 지시 — 「빛나는 일본어」 4대 업사이클링 (2026-12-03)

지금까지 만든 자산을 4갈래로 키운다. 게임은 이번에 다루지 않는다.
이 문서는 부장 피쿠리가 쓴 토론 지시서다. 1라운드에 각자 제안하고, 2라운드에 서로의 답을 읽고 반박·수정한 뒤, 의장이 합의안을 정리한다.

[0] 빛나님은 어떤 사람인가
- 1인 운영. 개발자가 아니다. 윈도우 PC와 아이폰을 쓴다.
- 복붙·반복 다운로드 같은 잔일을 남기는 안은 쓰지 않는다. 터미널 명령은 한 번 붙여넣으면 끝나는 형태여야 한다.
- 새로 배워야 하는 도구는 최소. 이미 쓰고 있는 것(GitHub, 노션, 클로드코드, PC의 AI 사무실)을 우선 활용한다.
- 구독: Claude Max, 제미나이 AI 플러스(월 7,500원), 챗지피티 무료 + OpenAI API 소액 크레딧.
- 정확성에 민감하다. 근거 없는 수치·추측을 싫어한다.

[1] 지금 있는 자산 (전제)
- 사이트: https://kangbitna90.github.io/kirakira-jp/
- JLPT N5~N1 상용한자 2,136자 — N5 80 · N4 166 · N3 371 · N2 369 · N1 1,150
- 연상그림 2,136장 (WebP). 그림 조각을 색으로 구분해 부품을 보여 주고, 획순 데이터도 있다.
- 예문 6,006문장 (일본어 + 후리가나 + 한국어 해석)
- 음성 MP3 12,348개 (Microsoft NanamiNeural 자연음성 — 단어·예문)
- 검수: 2,136자 텍스트 전수 교차검수 완료, 연상그림 N5~N3 교차검수 완료
- 즉 '그림 + 예문 + 음성'이 이미 데이터로 갖춰져 있고, 새로 만들 것은 콘텐츠가 아니라 '쓰이는 방식'이다.

[2] 이번에 빼는 것
- 게임 「한자무사」·「KOTOBA QUEST」는 이번 토론에서 제외한다. 게임 아이디어로 새지 말 것.

[3] 안건 1 — 사이트(kirakira-jp) 업사이클링
지금은 '그림과 예문을 보는 사전'이다. 학습 효율과 유입을 같이 올린다.
- 학습 효율: 오답노트, 레벨별 테스트, SRS(간격 반복) 복습, 검색, 모바일 UX(아이폰 사파리), 학습 진도 저장 — 무엇부터 손대야 하는가
- 차별화: 연상그림·음성·예문을 한 화면에 묶은 것 외에, 이 사이트만의 이유를 무엇으로 만들 것인가
- 유입: 네이버·구글 검색 유입, 공유 카드, 다른 학습 앱과의 비교 페이지
- 수익화: 광고, 후원, 유료 복습팩, 제휴 — 1인 운영이 감당할 수 있는 것만
- 판단 기준: 실제로 시간을 들일 가치가 있는 것 3개로 압축

[4] 안건 2 — 네이버 블로그 글 작성 자동화
「JLPT 한자 그림으로 외우기」를 축으로 블로그를 키운다.
- 롱테일 키워드 전략: 2,136자·6,006예문을 키워드 지도로 어떻게 바꿀지 (예: "N3 한자 어원 그림", "JLPT N2 한자 암기법", "일본어 한자 그림 연상")
- 원고 파이프라인: 윈도우에서 어떤 도구로 초안을 만들고, 어디까지 자동으로 / 어디부터 빛나님 손을 거칠지
- 네이버 정책: 대량 자동 발행·중복 콘텐츠·상업적 글 판정 리스크. 저품질을 피하려면 실제로 무엇을 지켜야 하는가. (정책을 우회하는 방법이 아니라, 오래 가는 운영을 설계하라)
- 발행 리듬·계정 관리: 하루 몇 편, 이미지 원본성, 같은 글 재사용 금지, 제목 규칙
- 수익 경로: 애드포스트 조건과 그 전에 할 수 있는 것, 사이트 유입 연결
- 주의: 네이버 정책·애드포스트 조건은 바뀐다. 확인한 시점과 출처가 없으면 '확인 필요'로 적는다.

[5] 안건 3 — iOS 앱스토어 앱 제작
「그림으로 외우는 일본어」 콘셉트로 기존 웹 자산을 iOS 앱으로 낸다.
- 기술 경로 비교: PWA(홈 화면 추가) vs Capacitor vs 네이티브 SwiftUI — 지금 자산(정적 웹 + 이미지 2,136장 + MP3 12,348개)을 옮기는 비용, 오프라인 동작, 앱 용량, 업데이트 방식
- 심사 리스크: 단순 웹 래퍼 거절(앱 심사 가이드라인 4.2), 인앱결제 의무(3.1.1), 학습 카테고리에서 심사관이 보는 것
- 차별화 기능: 연상그림 퀴즈, 음성 듣기, SRS 복습, 오프라인 — '앱이어야만 하는' 기능은 무엇인가
- 수익 모델: 무료 + 구독/평생권, 가격대, 애플 수수료, 사업자·세금 이슈는 '확인 필요'
- 현실성: 혼자서 3개월 안에 낼 수 있는가. 안 되면 무엇을 줄이고 무엇을 미룰 것인가

[6] 안건 4 — 유튜브 롱폼·숏폼 제작 (빛나님 1순위)
- 숏츠: '1일 1한자', '헷갈리는 한자', '그림 퀴즈' 3개 포맷. 2,136장 그림 + 12,348 MP3을 그대로 재료로 쓴다.
- 롱폼: N5~N1 정주행, 수면·출퇴근 듣기형. 예문 6,006문장을 어떻게 배열할지
- 제작 파이프라인: 윈도우에서 실제로 도는 도구(ffmpeg 등), 한 주에 몇 편, 빛나님이 손대는 지점(검수·썸네일·제목)
- 채널 운영: 제목·썸네일·시리즈 번호, 업로드 시간, 쇼츠에서 롱폼으로 넘기는 동선
- 수익: 유튜브 파트너 조건·쇼츠 수익 구조는 '확인 필요'로 표시하고, 그 전에 할 수 있는 것(채널 브랜딩, 사이트 유입)
- 자동화의 한계: 완전 자동 업로드가 왜 위험한지, 어디까지 자동화해도 되는지

[7] 공통 규칙
- 네 안건을 전부 다룬다. 한 안건만 깊게 파고 나머지를 건너뛰지 않는다.
- 무료/저비용 우선. 유료는 '월 3만원 이하'와 '그 이상'을 나눠 제시한다.
- 확인하지 않은 수치(수수료·심사 기준·수익 조건·정책 조항)는 단정하지 말고 \`확인 필요\`라고 적는다.
- '언젠가', '꾸준히' 같은 말 금지. 누가·무엇으로·며칠 안에.
- 마지막에 네 안건의 우선순위를 정한다. 유튜브가 1순위라는 빛나님 결정은 고정이다.
- 안건마다 '실행안 + 반론·리스크 + 우선순위'를 같이 적는다. 의장은 그것을 합의안 한 장으로 묶고, 합의가 안 된 쟁점은 억지로 합치지 말고 남긴다.`,kt=[{id:"debate",chip:"🗣️ 4자 업사이클링 토론 (사이트·블로그·iOS앱·유튜브)",label:"4자 업사이클링 토론",prompt:Rt,kind:"debate"},{id:"kanji",chip:"🔍 한자·예문 교차검수 (N5~N1)",label:"한자·예문 교차검수 (N5~N1)",prompt:"빛나는 일본어(https://kangbitna90.github.io/kirakira-jp/)의 N5~N1 한자 2,136자를 교차검수해줘. kirakira-jp 저장소 data의 한자 표기·음독·훈독·히라가나(후리가나)·한글 뜻·예문 문법과 번역까지 전부. 제미나이와 챗지피티가 같은 한자 배치를 각자 보고, 두 모델이 함께 지적한 오류와 한쪽만 지적한 항목을 나눠서.",kind:"kanji-crosscheck"},{id:"kanjiPic",chip:"🎨 연상그림 검수 (N5~N3)",label:"연상그림 검수 (N5~N3)",prompt:"빛나는 일본어(https://kangbitna90.github.io/kirakira-jp/)의 N5~N3 한자 653자 연상그림(img/{hex}.webp)과 연상 해설(pic_ko)을 교차검수해줘. ① 그림 안에 가짜 글자·깨진 문자가 그려진 것 ② 해설에 나온 핵심 조각이 그림에 빠진 것 ③ 해설과 엉뚱한 사물이 그려져 연상이 안 되는 것을 찾아서.",kind:"kanji-pic-crosscheck"},{id:"kaimono",chip:"🎬 KAIMONO 쇼핑 숏츠 3편 기획",label:"KAIMONO 쇼핑 숏츠 3편 기획",prompt:"KAIMONO 쇼핑 숏츠 3편 기획해줘. 훅·촬영 컷·CTA까지."}],Yt=`## 한 줄 요약
KAIMONO 인기 상품 3종을 **"일본 생활용품 덕후의 발견"** 톤으로 풀어낸 25~35초 세로 숏츠 3편. 첫 3초에 사용 전/후 대비를 보여주고, 마지막 5초에 프로필 링크 CTA로 닫습니다.

## 공통 제작 규격
- 화면: 9:16 세로 · 1080×1920 · 30fps
- 길이: 25~35초 (훅 3초 · 본문 20초 · CTA 5초)
- 자막: 상단 중앙 고정 34~40pt, 핵심 단어만 노랑 형광 강조
- 썸네일 문구: 6~9자 (예: "주방 +30cm")
- 업로드: **화·목·토 19:30** (생활용품 시청 피크 시간대)
- 공통 해시태그: #KAIMONO #일본생활용품 #주방정리 #살림템

## 1편 — "주방이 30cm 넓어졌어요"
### 제목 후보
1. **좁은 주방이 넓어지는 마법의 30cm** (추천)
2. 싱크대 위, 이거 하나로 정리 끝
3. 일본 주부들이 먼저 산 이유

### 훅 (0~3초)
- 컷: 컵 5개가 빽빽한 싱크대 상판, 위에서 45도
- 내레이션: "여기, 원래 컵 다섯 개가 있었어요."
- 연출: '톡' 효과음과 함께 화면이 위→아래로 쓸리며 정리된 모습

### 본문 (3~22초)
- **문제 제시 (3~7초)**: 컵을 옮겨 다니는 손, 상판에 놓을 곳이 없어 한숨
- **제품 등장 (7~11초)**: 접이식 2단 선반을 펼치는 손 클로즈업
- **사용 장면 (11~19초)**: 컵 → 그릇 → 조리도구 순서로 3단 배치, 각 2초
- **비교 (19~22초)**: 같은 각도 전/후 컷, 노란 점선으로 "30cm 확보" 표시

### CTA (22~30초)
"링크에 오늘 기준 재고 있어요. 색상은 화이트가 제일 무난합니다."
- 댓글 고정: "싱크대 폭 몇 cm인지 알려주시면 사이즈 추천해드려요."

### 촬영 체크리스트
- [ ] 상판 전경 (45도) — 전/후 동일 각도
- [ ] 손 클로즈업 3컷 (펼치기 · 컵 놓기 · 닦기)
- [ ] 물기 있는 컵은 닦아서 촬영 (반사 방지)

## 2편 — "욕실 거울이 안 김이 서려요"
### 제목 후보
1. **샤워 후 거울 김 서림, 이걸로 끝냈습니다** (추천)
2. 욕실 습기 때문에 곰팡이 생겼다면
3. 3천 원대인데 1년 씁니다

### 훅 (0~3초)
- 컷: 김 서린 거울에 손으로 'ㅋㅋ' 낙서
- 내레이션: "샤워 끝나고 거울 볼 때마다 이거 닦았죠?"

### 본문 (3~22초)
- 김 서림 원리 1문장 설명 (자막만, 3초)
- 제품 부착 장면: 물기 없는 거울에 붙이고 30초 대기
- 실제 샤워 후 거울 상태 비교 (전/후)
- 유지 팁: "한 달에 한 번 물로 헹구면 끝"

### CTA (22~30초)
"욕실 곰팡이 제거제랑 같이 쓰면 효과 두 배예요. 링크에 묶음으로 올려뒀습니다."

### 촬영 체크리스트
- [ ] 실제 샤워 후 촬영 (연출 금지, 김이 살아 있어야 함)
- [ ] 부착 전 거울 닦는 손 1컷
- [ ] 타월·욕실 소품으로 따뜻한 색감 유지

## 3편 — "설거지 5분 줄이는 실리콘 매트"
### 제목 후보
1. **설거지 5분 줄어든 이유, 싱크대 매트** (추천)
2. 물 튀는 싱크대, 이제 그만
3. 40대 주부가 두 개 산 이유

### 훅 (0~3초)
- 컷: 물이 튀어 바닥까지 젖은 싱크대
- 효과음: 물 튀는 소리 + "아…" 리액션

### 본문 (3~22초)
- 매트 깔기 전/후 물 튐 비교
- 그릇 세척 → 매트 위 건조까지 한 흐름 (8초)
- 접어서 수납하는 장면 (2초) → "설거지 끝나면 이렇게"

### CTA (22~30초)
"색상 4가지인데, 싱크대 색이랑 비슷하게 고르면 티가 덜 나요."

### 촬영 체크리스트
- [ ] 물 튀는 장면은 고속 촬영 (슬로모 0.5배)
- [ ] 바닥 물기 연출 금지 — 실제 사용감만
- [ ] 마지막 컷은 정리된 싱크대 전경

## 업로드 순서와 후속 운영
- 1주차: 1편 → 2편 → 3편 (화·목·토)
- 2주차: 1편 리메이크(질문 댓글 반영) + 2편 비하인드 컷
- 댓글 질문은 다음 주 제목 후보로 바로 반영
- 3편 중 반응 1위는 **썸네일 A/B** (문구만 교체)로 한 번 더 테스트

## 다음 단계 제안
1. 대표님 승인 후 1편 대본을 초 단위 콘티로 확장
2. 촬영 소품 리스트를 KAIMONO 재고와 대조
3. 업로드 자동화 전에 예약 발행 캘린더만 먼저 세팅`,zt=`## 보스 개요
- **이름**: 한자의 왕 · 쿠로오 (黒王)
- **위치**: N5 지역 '시작의 마을' 북쪽 보스방
- **단계**: 3페이즈 (읽기 → 뜻 → 조합)
- **컨셉**: 플레이어가 **틀린 한자를 그대로 먹고 강해지는** 보스. 맞히면 약해지지만, 틀리면 그 글자를 장악해 공격 패턴이 바뀝니다.

## 핵심 전투 루프
\`\`\`text
보스 등장 → 문제 카드 3장 제시
   → 플레이어가 카드 선택 (읽기/뜻/조합)
   → 정답: 콤보 게이지 +1, 보스 실드 1칸 파괴
   → 오답: 보스가 그 한자 흡수 → 필드에 '오답 글자' 공격 패턴 추가
   → 3문제마다 페이즈 전환 (보스 패턴 교체)
\`\`\`
정답 1회당 보스 HP 8%, 오답 1회당 보스 HP 2% 회복. **빠른 정답(3초 이내)** 은 1.5배 데미지.

## 페이즈 1 — 읽기 (HP 100 → 70%)
### 패턴
- **한자 낙하**: 위에서 한자가 떨어지고, 바닥에 닿기 전에 읽기를 맞혀야 함
- **가짜 독음**: 보기 4개 중 1개만 정답, 2개는 비슷한 음독
- 실드 3칸 — 정답마다 1칸, 실드가 모두 깨지면 그로기 5초

### 연출
- 보스는 책상 위 고서 더미 모습, 페이지가 나비처럼 날아다님
- 실드 파괴 시 종이 찢기는 사운드 + 화면 살짝 흔들림

### 예시 문제
| 한자 | 정답 | 함정 |
| --- | --- | --- |
| 山 | やま | さん |
| 川 | かわ | せん |
| 雨 | あめ | う |

## 페이즈 2 — 뜻 (HP 70 → 35%)
### 패턴
- **문장 빈칸**: "今日は___が降っています." → 雨
- **오답 흡수**: 틀린 한자가 보스 주변을 떠다니다 10초 뒤 유도탄으로 날아옴
- 플레이어는 이동하며 **같은 뜻의 한자**를 부숴서 상쇄 가능

### 추가 규칙
- 콤보 5회 이상이면 '필살기' 해금: 화면의 모든 오답 글자 제거
- 필살기는 한 전투 1회, 페이즈 전환 시 충전

## 페이즈 3 — 조합 (HP 35 → 0%)
### 패턴
- **부수 조합**: 日 + 月 = 明 같은 조합을 5초 안에 완성
- **왕의 필살기 '흑묵'**: 화면 전체가 먹으로 덮이고, 3개의 한자 중 하나만 빛남 → 빛나는 한자의 뜻을 맞히면 회피
- 실드 없음, 대신 **시간 제한 90초**

### 클리어 연출
- 보스가 먹물로 된 왕관을 내려놓고 작아지며 "…아직, 배고프다" 대사
- 보상: **한자 왕관(장식) + N5 복습 카드 20장 + '쿠로오' 도감 등록**

## 구현 메모 (TypeScript 의사 코드)
\`\`\`ts
type Phase = 1 | 2 | 3;
interface BossState {
  hp: number;
  phase: Phase;
  combo: number;
  absorbed: string[]; // 플레이어가 틀린 한자
}

function onAnswer(state: BossState, correct: boolean, elapsedMs: number) {
  const fast = elapsedMs < 3000;
  if (correct) {
    state.combo += 1;
    state.hp -= (fast ? 12 : 8) * (1 + state.combo * 0.02);
  } else {
    state.combo = 0;
    state.hp = Math.min(100, state.hp + 2);
    state.absorbed.push(currentCard.kanji);
  }
  state.phase = state.hp > 70 ? 1 : state.hp > 35 ? 2 : 3;
}
\`\`\`

## 밸런스 초안
- 1페이즈 문제 8개, 2페이즈 6개, 3페이즈 5개 → 총 19문제
- 평균 정답률 70% 기준 예상 클리어 시간 **3분 20초**
- 오답 3회 누적 시 '복습 카드'가 다음 판 시작에 자동 삽입

## UI 배치
- 상단: 보스 HP 바 + 페이즈 표시 (1·2·3 점)
- 중앙 하단: 문제 카드 3장 (좌우 스와이프)
- 우측: 콤보 게이지 / 필살기 버튼 (충전 시 발광)

## 다음 단계 제안
1. 1페이즈만 먼저 플레이어블로 구현해 손맛 확인
2. 오답 흡수 패턴은 이펙트 리소스가 필요 → 임시 도형으로 테스트
3. 보스 대사는 일본어 + 한국어 자막 동시 노출`,Xt=`## 제목 후보
1. **부산 사는 사람만 아는 40년 복국집, 할매복국 다녀왔습니다** (추천)
2. 아침 7시에 줄 서는 이유 — 할매복국 솔직 후기
3. 복국 좋아하면 무조건 저장: 부산 할매복국 메뉴·주차·웨이팅 총정리

## 한 줄 소개
40년째 같은 자리, 같은 솥으로 복국을 끓이는 부산 로컬 맛집. **아침 7시 오픈**, 11시 전에 가면 웨이팅이 짧습니다.

## 방문 정보
- **주소**: 부산광역시 ○○구 ○○로 00 (상세 주소는 방문 후 확정)
- **영업시간**: 매일 07:00 ~ 20:00 (15:30 ~ 16:30 브레이크타임)
- **휴무**: 매주 화요일
- **주차**: 가게 앞 3대 + 골목 공영주차장 (30분 무료)
- **가격대**: 복국·매운탕 10,000~20,000원 · 수육 小 40,000원~ / 大 50,000원~ · 복특 23,000~30,000원

## 본문 초안

### 1. 아침 7시, 문 열자마자 들어가다
부산에서 아침 일찍 문을 여는 복국집은 많지 않습니다. 할매복국은 7시 오픈인데, 7시 10분에 도착했을 때 이미 절반이 차 있었어요. **현지 어르신들이 먼저 오시는 집**이라 맛은 이미 검증된 셈입니다.

### 2. 국물 — 맑은데 진합니다
첫 숟가락은 맑습니다. 그런데 목을 넘기고 나면 **뼈에서 우러난 진한 맛**이 남아요. 간은 세지 않고, 후추를 조금 넣으면 향이 확 올라옵니다. 복어 특유의 비린 맛이 전혀 없어서 처음 먹는 사람도 부담 없을 거예요.

### 3. 복어 살 — 부드럽고 탄력 있게
살은 큼직하게 썰려 있고, 이 사이에서 살짝 씹히는 탄력이 좋습니다. 미나리와 콩나물이 국물에 향을 더해줘서 **국물만 계속 먹게 되는** 스타일이에요.

### 4. 수육은 선택이 아니라 필수
복국만 먹기 아쉬워서 수육(소)을 시켰는데, 이게 오늘의 하이라이트였습니다. **껍질 부분이 쫀득하고 살코기는 촉촉**해서 새우젓 없이도 맛있어요. 2인에 소자 하나면 충분합니다.

### 5. 현지인처럼 먹는 팁
- 국물은 처음에 **후추 없이** 한 모금, 그다음 후추 추천
- 깍두기는 국물에 말아 먹지 말고 따로 (국물 맛이 흐려져요)
- 12시 이후엔 웨이팅 20~30분 → **10시 30분 ~ 11시** 방문 추천
- 주차는 골목 공영주차장이 가게 앞보다 넓습니다

## 사진 체크리스트
- [ ] 외관 간판 (아침 햇살 들어올 때)
- [ ] 복국 그릇 클로즈업 (김이 나는 순간)
- [ ] 수육 단면 (껍질 결이 보이게)
- [ ] 반찬 세팅 전체 컷
- [ ] 메뉴판 (가격 흐리게 처리)
- [ ] 주차장 입구 안내 컷 (독자 편의)

## SEO 키워드
- 메인: 부산 복국 맛집, 할매복국, 부산 아침 맛집
- 서브: 부산 복어 요리, 부산 로컬 맛집, 부산 수육 맛집
- 롱테일: 부산 복국 웨이팅, 부산 아침 7시 맛집, 할매복국 주차

## 발행 전 확인
1. 영업시간·휴무일은 방문 당일 재확인 (변동 가능)
2. 사장님 인터뷰 문구는 허락 받은 내용만 사용
3. 가격은 촬영 시점 기준임을 본문에 명시
4. 지도 링크는 네이버 플레이스 최신 링크로 교체`,Jt=`## 교차검수 개요
- **대상**: 빛나는 일본어 · キラキラ日本語 — N5~N1 한자 **2,136자** (N5 103 · N4 181 · N3 369 · N2 370 · N1 1,113)
- **검수 데이터**: kangbitna90/kirakira-jp · \`data\` (index.js + k/*.js) — 한자 2,136자 · 예문 4,922개
- **검수 축**: (a) 한자 표기 (b) 음독·훈독·히라가나(후리가나) (c) 한글 뜻·번역 (d) 예문 문법·자연스러움
- **방식**: 제미나이(Gemini CLI)와 챗지피티(OpenAI API)가 **같은 한자 배치**를 각자 검수 → 결과 병합
- **판정 규칙**: 두 모델이 같은 한자의 같은 항목을 지적하면 **오류 확실**, 한쪽만 지적하면 **확인 필요**

> ⚠️ 데모 모드 샘플입니다. 로컬 브릿지를 연결하면 2,136자를 한자 50자씩 **46개 배치**로 나눠 두 모델이 실제로 검수한 결과로 바뀝니다. (지시에 \`N1\`처럼 레벨을 적으면 그 레벨만 검수합니다)

## 검수 범위
| 레벨 | 한자 | 예문 | 배치(50자씩) | 검수 내용 |
| --- | --- | --- | --- | --- |
| N5 | 103 | 372 | 3 | 표기 · 음독·훈독 · 한글 뜻 · 예문 |
| N4 | 181 | 623 | 4 | 〃 |
| N3 | 369 | 1,110 | 8 | 〃 |
| N2 | 370 | 1,155 | 8 | 〃 |
| N1 | 1,113 | 1,662 | 23 | 〃 |
| **합계** | **2,136** | **4,922** | **46** | 예문 있는 한자 1,653자 · 나머지 483자는 음·훈·뜻만 검수 |

## 🔎 오류 후보 — 두 모델이 함께 지적 (샘플)
| # | 한자 | 레벨 | 항목 | 제미나이 | 챗지피티 | 제안 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 疎 | N1 | 읽기 | 음독이 ソ 하나만 노출됨 (ショ 누락) | KANJIDIC2 음독 ソ·ショ — ショ 빠짐 | 음독 ソ, ショ 둘 다 표기 |
| 2 | 日 | N5 | 뜻·번역 | '날·해' 뜻이 구분 없이 한 줄 | 예문 번역에서 '날'과 '해'가 뒤섞임 | 뜻을 '날 / 해'로 나눠 표기 |
| 3 | 塁 | N1 | 읽기 | 훈독이 비어 있는데 화면은 '훈독 없음'으로 단정 | 표준에도 훈독 없음 — 문구가 단정적 | '훈독 표기 없음'으로 완화 |

## 🔎 오류 후보 — 한 모델만 지적 (확인 필요 · 샘플)
| # | 한자 | 레벨 | 항목 | 지적한 모델 | 지적 내용 | 제안 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 剝 | N1 | 예문 | 챗지피티 | 예문 후리가나가 문맥 읽기(は.がす)와 다름 | 예문별 읽기 재확인 |
| 2 | 尚 | N1 | 뜻·번역 | 제미나이 | 한글 뜻이 한국어 사전 표제어와 어긋남 | 표준 뜻으로 교체 |
| 3 | 込 | N3 | 예문 | 챗지피티 | 예문 번역이 직역투로 어색함 | 문장 단위 의역 |

## 🛠 개선점
1. **음·훈 누락 자동 점검** — 음독·훈독이 모두 비어 있는 한자를 배포 전에 목록으로 뽑습니다. (규칙 기반 점검은 모델 없이 바로 가능)
2. **예문 483자 채우기** — 예문이 없는 한자는 읽기·뜻만 검수됩니다. 학습 카드로 쓰려면 예문 보강이 먼저입니다.
3. **후리가나 문장 단위 대조** — 단어가 아니라 예문 문장 전체의 후리가나를 대조해야 문맥 읽기 오류가 잡힙니다.
4. **레벨별 검수 이력** — 배치 단위로 결과를 남겨 두면, 데이터를 고친 뒤 그 레벨만 다시 돌려 확인할 수 있습니다.

## ❓ 확인 필요
- **枠** — 한국어 뜻 칸이 비어 있고 뜻이 '훈' 칸에만 있습니다. 국자(国字)라 음독이 없는 것은 맞지만, 화면에서 뜻이 비어 보이지 않는지 확인이 필요합니다.
- **N1 범위 기준** — 1,113자를 어떤 목록으로 정했는지(상용한자 2,136자 기준인지) README에 남겨두면 재검수 때 기준이 흔들리지 않습니다.
- **예문 출처** — 예문 상당수가 자동 생성(src: gen)입니다. 원어민 감수 여부를 표시해 두면 학습자 신뢰도가 올라갑니다.

## 모델별 요약
### 제미나이 — 지적 12건
- 읽기(음·훈·후리가나) 7건 · 뜻·번역 3건 · 예문 2건
- 배치 46/46 완료, 응답 2,136자

### 챗지피티 — 지적 15건
- 읽기 6건 · 뜻·번역 5건 · 예문 4건
- 배치 46/46 완료, 응답 2,136자
- 두 모델 합의 3건 · 단독 지적 21건

## 다음 단계
1. **오류 후보 3건**부터 데이터에서 고치고, 해당 레벨(N5·N1)만 다시 검수
2. 예문 없는 483자 목록을 뽑아 예문 보강 작업으로 넘기기
3. 음·훈 누락 자동 점검을 배포 스크립트에 붙이기

---
*이 결과물은 데모 모드 샘플입니다. 로컬 브릿지를 연결하면 제미나이·챗지피티가 kirakira-jp 저장소 data의 실제 한자·예문을 배치로 나눠 교차검수합니다.*`,Qt=`## 연상그림 검수 개요
- **대상**: 빛나는 일본어 · キラキラ日本語 — N5~N3 한자 **653자** (N5 103 · N4 181 · N3 369)
- **검수 자료**: \`img/{한자 코드포인트 hex}.webp\` 그림 + \`data/pics.js\` 의 \`PIC[한자]\`(pic_ko) 연상 해설
- **검수 축**: (1) 그림 안의 **가짜 글자** (2) 해설에 나온 **핵심 조각 누락** (3) 해설과 **엉뚱한 그림**
- **방식**: 제미나이(Gemini Vision)와 챗지피티(OpenAI Vision)가 **같은 그림 6장 묶음**을 각자 보고 검수 → 결과 병합 (109배치)
- **판정 규칙**: 두 모델이 같은 한자의 같은 유형을 지적하면 **합의**, 한쪽만 지적하면 **확인 필요**

> ⚠️ 데모 모드 샘플입니다. 로컬 브릿지를 연결하면 653자 그림을 6장씩 **109개 배치**로 나눠 두 모델이 실제로 본 결과로 바뀝니다.

## 검수 범위
| 급수 | 한자 | 배치(6장씩) | 검수 내용 |
| --- | --- | --- | --- |
| N5 | 103 | 18 | 가짜 글자 · 조각 누락 · 그림 불일치 |
| N4 | 181 | 31 | 〃 |
| N3 | 369 | 60 | 〃 |
| **합계** | **653** | **109** | 세 급수 모두 \`pic_ko\` 해설과 \`img/*.webp\` 그림이 있음 |

## 🎨 두 모델이 함께 지적한 문제 (샘플)
| # | 한자 | 급수 | 유형 | 제미나이 | 챗지피티 | 이미지 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 開 | N4 | 가짜 글자 | 그림 오른쪽에 글자처럼 보이는 획이 새겨져 있음 | 문 안쪽에 한자 획이 그려져 연상이 깨짐 | \`img/958b.webp\` |
| 2 | 語 | N3 | 해설 요소 누락 | 해설의 ‘입(口)’이 그림에 없음 | 말(言)만 있고 입이 빠져 있음 | \`img/8a9e.webp\` |
| 3 | 時 | N4 | 그림·해설 불일치 | 해설은 ‘해(日)’인데 그림은 시계 | 태양이 아니라 시계가 그려져 있음 | \`img/6642.webp\` |

## 🔎 한 모델만 지적한 항목 (확인 필요 · 샘플)
| # | 한자 | 급수 | 유형 | 지적한 모델 | 사유 | 이미지 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 銀 | N3 | 가짜 글자 | 제미나이 | 그림 아래쪽에 가나(あ)가 그려짐 | \`img/9280.webp\` |
| 2 | 験 | N3 | 해설 요소 누락 | 챗지피티 | 해설의 ‘말(馬)’이 그림에 없음 | \`img/9a13.webp\` |
| 3 | 海 | N4 | 그림·해설 불일치 | 제미나이 | 해설의 ‘물(氵)’ 자리에 풍경이 그려짐 | \`img/6d77.webp\` |

## 🛠 개선점
1. **가짜 글자부터 고치기** — 그림 안에 박힌 글자는 학습을 방해합니다. 합의로 올라온 항목부터 다시 그립니다.
2. **pic_ko 조각과 그림 대조 자동 점검** — 해설의 부품 목록(\`index.js\` e[7])과 그림을 자동 대조하면 누락 후보를 모델 없이 추릴 수 있습니다.
3. **그림 다시 그리기 목록** — 검수 결과를 그림 생성기 프롬프트에 다시 넣어 재생성하면 같은 문제가 반복되지 않습니다.
4. **N2~N1 확장** — N5~N3에서 기준을 다듬은 뒤 N2~N1 1,483자로 넓힙니다.

## 다음 단계
1. 합의로 올라온 항목부터 그림을 다시 그리고, 그 급수만 재검수
2. 단독 지적은 대표님이 한 번 보고 ‘고칠 것 / 괜찮음’을 표시
3. 고친 그림은 같은 배치 번호로 다시 돌려 확인

---
*이 결과물은 데모 모드 샘플입니다. 로컬 브릿지를 연결하면 제미나이·챗지피티가 kirakira-jp 저장소 img의 실제 그림과 data/pics.js 해설을 6장씩 묶어 교차검수합니다.*`,Vt=`# 4자 업사이클링 토론 — 합의안

> 2라운드 · 참여 제미나이 · 챗지피티 · 클로드 + 부장 피쿠리(지시서·최종 검토)
> 안건: 사이트(kirakira-jp) · 네이버 블로그 · iOS 앱 · 유튜브 롱폼·숏폼

> ⚠️ **데모 모드 샘플입니다.** PC에서 'start-windows.bat'을 켜고 화면 오른쪽 위를 '연결됨'으로 바꾸면, 세 AI가 실제로 1라운드 제안 → 2라운드 상호 반박을 거쳐 의장이 합의안을 씁니다. (약 10~20분, 클로드 호출 3회)

## 0. 한 줄 결론
유튜브 숏츠를 1순위로 매주 3편씩 돌리면서, 같은 재료(그림 2,136장 · 예문 6,006문장 · 음성 12,348개)를 사이트 → 블로그 → iOS 앱 순서로 붙입니다. 새 콘텐츠를 만드는 게 아니라, 이미 있는 자산을 꺼내 쓰는 방식만 바꾸는 것이 합의안입니다.

## 1. 합의된 우선순위
| 순위 | 안건 | 왜 이 순서인가 | 첫 실행 |
| --- | --- | --- | --- |
| 1 | 유튜브 롱폼·숏폼 | 빛나님 1순위. 그림·음성이 그대로 영상 재료가 됨 | '1일 1한자' 숏츠 3편 |
| 2 | 사이트(kirakira-jp) | 유튜브에서 온 사람이 머무를 곳. 오답노트·복습으로 재방문 | 오답노트 저장 1개 |
| 3 | 네이버 블로그 | 검색 유입은 크지만 1인 운영이 감당할 발행량에 한계 | 롱테일 글 주 2편 |
| 4 | iOS 앱 | 자산은 준비됐지만 심사·업데이트 부담이 가장 큼 | PWA 홈 화면 추가로 먼저 검증 |

## 2. 안건별 합의안

### 안건 1 — 사이트(kirakira-jp) 업사이클링
- **무엇을**: 오답노트 · 레벨별 테스트 · SRS 복습 3개. 검색과 진도 저장은 그다음.
- **어떻게**: 지금 정적 사이트에 localStorage로 진도·오답을 저장(서버 없음). 복습 간격은 1·3·7·14일.
- **도구·비용**: 지금 쓰는 GitHub Pages 그대로. 추가 비용 0원.
- **기간**: 오답노트 3일 · 레벨 테스트 3일 · SRS 5일 (빛나님 검수 제외).
- **빛나님이 직접 할 일**: 아이폰 사파리에서 화면 확인, 오답 문구 톤 결정.

### 안건 2 — 네이버 블로그 자동화
- **무엇을**: 'JLPT 한자 그림으로 외우기' 축의 롱테일 글. 한 글에 한자 1자 + 그림 + 예문 3개.
- **어떻게**: 클로드코드로 초안 → 빛나님이 그림·제목만 손봄 → 직접 발행. 자동 로그인·자동 발행은 하지 않음.
- **도구·비용**: 기존 구독 안에서 0원. 이미지 원본성을 위해 그림은 사이트 것을 그대로 사용.
- **기간**: 주 2편부터. 하루 1편씩 대량 발행은 중복·저품질 판정 위험이 있어 피함 (네이버 정책 조건은 확인 필요).
- **빛나님이 직접 할 일**: 발행 버튼, 제목 최종 선택, 댓글 응대.

### 안건 3 — iOS 앱
- **무엇을**: 처음엔 PWA(홈 화면 추가)로 시작하고, 실제 사용자가 생기면 Capacitor로 앱스토어에 도전.
- **어떻게**: PWA는 지금 사이트에 manifest와 오프라인 캐시만 붙임. 앱의 핵심 기능은 그림·음성 오프라인 다운로드.
- **도구·비용**: PWA 0원. 앱스토어는 애플 개발자 연회비·심사 조건 확인 필요, 인앱결제 의무(3.1.1) 해당 여부도 확인 필요.
- **기간**: PWA 1주. 앱스토어는 3개월 안에 무리면 미룸.
- **빛나님이 직접 할 일**: 앱 이름·아이콘 후보 선택, 애플 계정 가입(본인 인증 필요).

### 안건 4 — 유튜브 롱폼·숏폼
- **무엇을**: 숏츠 3포맷('1일 1한자' · '헷갈리는 한자' · '그림 퀴즈') + N5~N1 정주행 롱폼.
- **어떻게**: 그림 1장 + 음성 1개 + 자막으로 25초 숏츠. ffmpeg로 윈도우에서 일괄 렌더하고, 업로드는 빛나님이 확인 후 직접.
- **도구·비용**: ffmpeg 무료. 유튜브 파트너·쇼츠 수익 조건은 확인 필요.
- **기간**: 첫 주 3편 렌더 → 반응 보고 다음 주 6편.
- **빛나님이 직접 할 일**: 썸네일 문구 선택, 업로드 전 최종 확인, 댓글.

## 3. 이견이 남은 쟁점
| 쟁점 | 찬성 | 반대 | 결론이 안 난 이유 | 부장 판단에 필요한 것 |
| --- | --- | --- | --- | --- |
| 블로그 발행량 | 주 5편까지 가능 | 저품질 위험 | 네이버 정책 기준 확인 전 | 최근 정책 문서 확인 |
| 앱 시작 시기 | 지금 시작 | 유튜브 먼저 | 3개월 리소스 | 빛나님 주당 가용 시간 |
| 사이트 SRS | 학습 효과 큼 | 구현 시간 | 5일 vs 유튜브 3편 | 이번 달 우선순위 |

## 4. 4주 실행 캘린더
| 주 | 유튜브 | 사이트 | 블로그 | 앱 |
| --- | --- | --- | --- | --- |
| 1주 | 숏츠 3편 | 오답노트 설계 | 글 2편 | PWA 준비 |
| 2주 | 숏츠 3편 + 롱폼 1 | 오답노트 배포 | 글 2편 | PWA 배포 |
| 3주 | 숏츠 6편 | 레벨 테스트 | 글 2편 | 사용자 반응 확인 |
| 4주 | 반응 보고 리메이크 | SRS 시작 | 글 2편 | 앱 진행 여부 결정 |

## 5. 지금 결정해야 할 것
1. 블로그를 주 2편으로 시작할지, 주 5편으로 밀지 (A: 안정 / B: 속도)
2. PWA를 먼저 낼지, 앱스토어를 바로 준비할지
3. 숏츠 첫 포맷을 '1일 1한자'로 할지 '그림 퀴즈'로 할지

## 6. 하지 않기로 한 것
- 게임(한자무사 · KOTOBA QUEST) — 이번 범위 아님
- 네이버 자동 로그인·자동 발행 — 계정 위험
- 유튜브 완전 자동 업로드 — 채널 위험

## 부록. 토론 전문 (샘플)
### 1라운드
#### 제미나이
사이트는 오답노트와 SRS가 먼저. 블로그는 'N3 한자 어원 그림' 같은 롱테일부터.
#### 챗지피티
iOS 앱은 PWA로 먼저 검증. 앱스토어는 심사 가이드라인 4.2(단순 웹 래퍼) 확인이 먼저.
#### 클로드
유튜브 숏츠는 그림 1장 + 음성 1개면 25초가 나옴. ffmpeg 배치로 주 3편이 현실적.
### 2라운드
#### 제미나이
챗지피티의 PWA 우선에 동의. 다만 블로그 주 5편은 정책 확인 전엔 반대.
#### 챗지피티
클로드의 숏츠 3편에 동의. 썸네일 문구는 내가 10개씩 뽑겠음.
#### 클로드
사이트 SRS는 5일이면 되지만, 이번 달은 유튜브 3편이 먼저라는 데 합의.

---

*이 결과물은 데모 모드에서 만든 샘플입니다. 로컬 브릿지를 연결하면 실제 제미나이·챗지피티·클로드의 토론 기록과 의장 합의안으로 바뀝니다.*`,dt={debate:{id:"debate",label:"4자 업사이클링 토론",prompt:Rt,intro:"4자 업사이클링 토론입니다. 제미나이·챗지피티·클로드가 라운드로 붙고, 마지막에 클로드가 의장으로 합의안을 묶습니다.",report:"대표님, 4자 토론 합의안 나왔습니다. 네 안건 우선순위와 이견까지 정리했어요.",kind:"debate",steps:[{agent:"gemini",assign:"제미나이, 1라운드부터. 사이트 안건이랑 블로그 검색 유입 자료부터 정리해 줘.",done:"사이트는 오답노트·SRS가 먼저예요. 블로그는 롱테일 키워드부터 잡았습니다.",log:"1라운드 — 사이트·블로그 제안 정리",workMs:5e3,workLabel:"1라운드 · 사이트·블로그 제안 정리 중"},{agent:"gpt",assign:"챗지피티, iOS 앱이랑 블로그 원고 파이프라인 쪽 봐 줘. 심사에서 걸리는 것도.",done:"앱은 PWA 먼저가 안전해요. 앱스토어는 심사 조건 확인이 먼저입니다.",log:"1라운드 — iOS 앱·블로그 파이프라인 제안",workMs:4700,workLabel:"1라운드 · iOS 앱·블로그 제안 정리 중"},{agent:"claude",assign:"클로드, 유튜브 숏츠 파이프라인 맡고, 앞선 의견들 반박까지 해서 합의안으로 묶어 줘.",done:"유튜브 3편을 1순위로 두고 나머지를 뒤에 붙였습니다. 합의안 정리했습니다.",log:"2라운드 — 상호 반박 · 의장 합의안 작성",workMs:6200,workLabel:"2라운드 · 반박과 합의안 정리 중"}],deliverable:{title:"4자 업사이클링 토론 — 합의안",body:Vt}},kaimono:{id:"kaimono",label:"KAIMONO 쇼핑 숏츠 3편 기획",prompt:"KAIMONO 쇼핑 숏츠 3편 기획해줘. 훅·촬영 컷·CTA까지.",intro:"대표님, KAIMONO 숏츠 3편이네요. 제미나이부터 분석 붙이겠습니다.",report:"대표님, 세 편 기획안 나왔습니다. 훅이랑 촬영 컷까지 정리했어요.",steps:[{agent:"gemini",assign:"제미나이, KAIMONO 최근 잘 된 숏츠 20개 좀 뜯어봐 줘. 훅이랑 길이 위주로.",done:'20개 분석 끝. 3초 안에 "전/후"를 보여주는 게 제일 잘 먹혀요.',log:"경쟁 숏츠 20편 분석 완료 (평균 훅 2.8초, 전/후 대비 87%)",workMs:4400,workLabel:"경쟁 숏츠 20편 분석 중"},{agent:"gpt",assign:"챗지피티, 이 분석으로 제목이랑 훅 10개씩 뽑아 줘. 너무 광고 같지 않게.",done:'후킹 10개 중 4개가 특히 좋아요. "주방 +30cm"가 제일 세요.',log:"제목 후보 10개 · 3초 훅 10개 생성",workMs:3700,workLabel:"제목·훅 카피 10개 작성 중"},{agent:"claude",assign:"클로드, 이걸로 3편 대본 완성해. 촬영 체크리스트랑 CTA까지.",done:"3편 대본이랑 컷 리스트 정리했습니다. 리뷰 부탁드려요.",log:"숏츠 3편 대본 · 컷 리스트 · CTA 초안 완성",workMs:4700,workLabel:"숏츠 3편 대본 집필 중"}],deliverable:{title:"KAIMONO 쇼핑 숏츠 3편 기획안",body:Yt}},kotoba:{id:"kotoba",label:"KOTOBA QUEST 보스전 설계",prompt:"KOTOBA QUEST 3페이즈 보스전 설계해줘. 퀴즈와 전투 연결까지.",intro:"보스전 설계 들어갑니다. 제미나이한테 기존 전투 데이터부터 맡길게요.",report:"대표님, 3페이즈 보스전 설계서 완성했습니다. 퀴즈-전투 연결도 들어갔어요.",steps:[{agent:"gemini",assign:"제미나이, 우리 KOTOBA QUEST 전투 로그 좀 봐 줘. 어디서 이탈하는지.",done:'2페이즈에서 절반이 나가요. 문제 난이도보다 "패턴 반복"이 문제예요.',log:"전투 이탈 구간 분석 (2페이즈 이탈 48%)",workMs:4100,workLabel:"전투 로그 · 이탈 구간 분석 중"},{agent:"claude",assign:"클로드, 이탈 안 나게 3페이즈 보스로 설계해 줘. 퀴즈가 곧 공격이 되게.",done:"정답이 곧 공격, 오답이 보스 강화인 구조로 잡았습니다.",log:"한자의 왕 3페이즈 설계 · 상태 머신 초안 작성 (연회석)",workMs:4800,workLabel:"연회석에서 보스전 설계 중",seat:{x:568,y:546}},{agent:"gpt",assign:"챗지피티, 보스 이름이랑 대사, 스킬 이름 좀 뽑아 줘.",done:'이름은 "한자의 왕 · 쿠로오", 필살기는 "흑묵"으로 가시죠.',log:"보스 네이밍 · 대사 · 스킬명 8종 생성",workMs:3300,workLabel:"보스 네이밍 · 대사 작성 중"}],deliverable:{title:"KOTOBA QUEST · 3페이즈 보스전 설계서",body:zt}},bokguk:{id:"bokguk",label:"할매복국 블로그 리뷰 초안",prompt:"할매복국 블로그 리뷰 초안 써줘. 사진 체크리스트와 SEO까지.",intro:"블로그 리뷰 한 건 들어왔네요. 챗지피티한테 제목부터 뽑게 하겠습니다.",report:"대표님, 할매복국 리뷰 초안 나왔습니다. 사진 체크리스트까지 챙겼어요.",steps:[{agent:"gpt",assign:"챗지피티, 할매복국 리뷰 제목 후보 5개랑 도입부 3줄만 먼저 뽑아 줘.",done:'제목은 "부산 사는 사람만 아는 40년 복국집"이 제일 좋아요.',log:"제목 후보 5개 · 도입부 3안 작성",workMs:3500,workLabel:"제목 후보 · 도입부 작성 중"},{agent:"claude",assign:"클로드, 이 제목으로 본문 초안 써 줘. 사진 체크리스트랑 SEO까지.",done:"본문이랑 사진 체크리스트, SEO 키워드까지 정리했습니다.",log:"블로그 본문 초안 · 사진 체크리스트 · SEO 키워드 완성",workMs:3700,workLabel:"블로그 본문 집필 중"}],deliverable:{title:"할매복국 블로그 리뷰 초안",body:Xt}},kanji:{id:"kanji",label:"한자·예문 교차검수 (N5~N1)",prompt:"빛나는 일본어(https://kangbitna90.github.io/kirakira-jp/)의 N5~N1 한자 2,136자를 교차검수해줘. kirakira-jp 저장소 data의 한자 표기·음독·훈독·히라가나(후리가나)·한글 뜻·예문 문법과 번역까지 전부.",intro:"빛나는 일본어 한자·예문 교차검수네요. 클로드 없이 제미나이와 챗지피티가 같은 한자 데이터를 각자 보게 하겠습니다.",report:"대표님, 한자 2,136자 교차검수 끝났습니다. 두 모델이 함께 지적한 오류와 한쪽만 지적한 항목으로 나눠 정리했어요.",kind:"kanji-crosscheck",steps:[{agent:"gemini",assign:"제미나이, kirakira-jp 저장소 data에서 N5~N1 한자 2,136자를 레벨별로 50자씩 끊어서 봐 줘. 표기·음독·훈독·후리가나부터.",done:"N5 103자부터 N1 1,113자까지 46배치 다 돌았습니다. 음독·훈독 누락 후보가 먼저 걸려요.",log:"N5 103자 검수 중... → N5~N1 46배치 검수 완료 (한자 2,136자 · 표기·읽기)",workMs:4600,workLabel:"N5~N1 한자 2,136자 읽기·표기 검수 중"},{agent:"gpt",assign:"챗지피티, 같은 한자 배치로 예문 후리가나랑 한글 번역, 문법 자연스러움을 봐 줘.",done:"예문 쪽 지적 15건, 제미나이랑 겹치는 건 3건이에요. 합의와 단독으로 나눠 놓았습니다.",log:"46배치 예문·번역 교차검수 완료 (함의 3건 · 단독 21건)",workMs:4300,workLabel:"예문 후리가나·한글 번역 교차검수 중"}],deliverable:{title:"빛나는 일본어 · 한자·예문 교차검수 (N5~N1)",body:Jt}},kanjiPic:{id:"kanjiPic",label:"연상그림 검수 (N5~N3)",prompt:"빛나는 일본어(https://kangbitna90.github.io/kirakira-jp/)의 N5~N3 한자 653자 연상그림(img/{hex}.webp)과 연상 해설(pic_ko)을 교차검수해줘. ① 그림 안에 가짜 글자·깨진 문자가 그려진 것 ② 해설에 나온 핵심 조각이 그림에 빠진 것 ③ 해설과 엉뚱한 사물이 그려져 연상이 안 되는 것을 찾아서. 제미나이와 챗지피티가 같은 그림 6장 묶음을 각자 보고, 두 모델이 함께 지적한 것과 한쪽만 지적한 것을 나눠서.",intro:"연상그림 검수네요. 653자를 그림 6장씩 109묶음으로 나눠 제미나이와 챗지피티가 같은 그림을 함께 보게 하겠습니다.",report:"대표님, N5~N3 653자 연상그림 검수 끝났습니다. 두 모델이 함께 지적한 것과 한쪽만 지적한 것으로 나눠 놓았어요.",kind:"kanji-pic-crosscheck",steps:[{agent:"gemini",assign:"제미나이, N5~N3 653자 중에 그림 안에 가짜 글자가 그려진 것부터 찾아 줘. 6장씩 묶어서.",done:"N5 103자부터 N3 369자까지 109배치 다 봤습니다. 가짜 글자 후보가 먼저 걸려요.",log:"연상그림 배치 1/109 시작 → 109/109 완료 (N5 103 · N4 181 · N3 369자)",workMs:5200,workLabel:"연상그림 109배치 검수 중"},{agent:"gpt",assign:"챗지피티, 같은 그림 묶음으로 해설(pic_ko)에 있는 조각이 빠진 그림과 엉뚱한 그림을 봐 줘.",done:"조각 누락 후보 12건, 엉뚱한 그림 9건이에요. 제미나이랑 겹치는 건 따로 표시했습니다.",log:"109배치 완료 — 합의 3건 · 제미나이만 2건 · 챗지피티만 2건 (샘플)",workMs:4900,workLabel:"연상그림 해설·그림 대조 중"}],deliverable:{title:"빛나는 일본어 · 연상그림 교차검수 (N5~N3)",body:Qt}}},Zt=["더 짧고 강하게","제목 후보 5개 더","20대 여성 타깃으로","톤을 더 친근하게"],te=/kangbitna90\.github\.io\/(?:kanji-warrior-game\/kanji_site|kirakira-jp)|빛나는\s*일본어/i,ee=/연상\s*그림|그림\s*검수|그림\s*교차\s*검수|pic_ko|img\/[0-9a-f]{4}\.webp/i;function se(t){return ee.test(t)&&/검수|교차|확인|점검|리뷰|대조/.test(t)}function ie(t){return te.test(t)&&/검수|교차|확인|점검|리뷰/.test(t)}function oe(t){const e=dt.kanjiPic,s=t.trim();return{...e,prompt:s||e.prompt,label:s.length>0&&s.length<=30?s:e.label}}function ae(t){const e=dt.kanji,s=t.trim();return{...e,prompt:s||e.prompt,label:s.length>0&&s.length<=30?s:e.label}}function ne(t){return`> ⚙️ **클로드 제외 모드** — ${t.map(s=>I[s].name).join(" · ")} 결과만으로 정리했습니다. (클로드 사용량 한도 초과 대응)

`}function Bt(t){if(se(t))return oe(t);if(ie(t))return ae(t);const e=t.trim(),s=e.toLowerCase(),o=/숏츠|유튜브|영상|쇼츠|릴스/.test(e),i=/블로그|리뷰|포스팅/.test(e),a=/게임|보스|레벨|캐릭터/.test(e)||s.includes("quest"),n=[{agent:"gemini",assign:"제미나이, 이 지시 관련해서 자료랑 사례부터 훑어 줘.",done:"자료 훑었습니다. 참고할 사례 6개 추렸어요.",log:"참고 자료 · 사례 6건 수집",workMs:4200,workLabel:"자료 조사 중"},{agent:"gpt",assign:"챗지피티, 이걸로 방향이랑 제목 후보 뽑아 줘.",done:"방향 3개로 갈렸는데, 가운데 안이 제일 무난해요.",log:"방향 3안 · 제목 후보 6개 생성",workMs:3600,workLabel:"아이디어 정리 중"},{agent:"claude",assign:"클로드, 이 방향으로 실제 초안까지 만들어 줘.",done:"초안 완성했습니다. 확인 부탁드려요.",log:"실행 초안 작성 완료",workMs:4100,workLabel:"초안 작성 중"}],r=`## 지시 요약
> ${e}

피쿠리 대장이 지시를 **${o?"숏츠 기획":i?"블로그 콘텐츠":a?"게임 기획":"업무 초안"}** 작업으로 해석하고, 팀 3명에게 나눠 진행했습니다.

## 피쿠리 대장 1차 정리
- **목표**: 지시하신 내용을 바로 쓸 수 있는 초안으로 정리
- **산출물**: 실행안 1장 + 다음 단계 3개
- **확인 필요**: 톤(친근/전문), 분량(짧게/길게), 마감일

## 팀 작업 결과
### 1. 제미나이 — 자료·사례 스캔
- 비슷한 사례 6건을 추려 공통점 3가지로 정리
- 반응이 좋았던 포인트: **첫 문장에서 결론**, **숫자 1개**, **구체적 장면**

### 2. 챗지피티 — 방향과 후킹
- 방향 3안
  1. 문제 제기형 — "이거 아직도 이렇게 하세요?"
  2. 발견 공유형 — "이번 주에 알게 된 것"
  3. 비교 정리형 — "A vs B, 결론부터"
- 추천: **2번 발견 공유형** (대표님 톤과 가장 가까움)

### 3. 클로드 — 실행 초안
- 위 방향으로 본문 초안 작성
- 도입 3줄 → 본문 3단락 → 마무리 2줄 구조
- 바로 발행 가능한 문장으로 다듬음 (수정 지시 주시면 다시 반영)

## 다음 단계 제안
1. 톤과 분량만 알려주시면 초안을 2배로 확장
2. 채널(블로그/숏츠/노션) 정해지면 포맷에 맞춰 재구성
3. 마감일 있으면 역산해서 촬영·발행 일정까지 잡아드릴게요

---
*이 결과물은 데모 모드에서 만든 샘플입니다. 로컬 브릿지를 연결하면 실제 Claude Code · Gemini CLI가 이 자리에서 작업합니다.*`;return{id:"freeform",label:e.length>28?e.slice(0,28)+"…":e,prompt:e,intro:"대표님 지시 접수했습니다. 팀 불러서 바로 시작할게요.",report:"대표님, 지시하신 건 초안까지 나왔습니다. 확인해 주세요.",steps:n,deliverable:{title:`${e.length>24?e.slice(0,24)+"…":e} · 실행 초안`,body:r}}}function St(t,e,s){return{id:s,taskId:t.id,title:t.deliverable.title,body:t.deliverable.body,author:e,version:1,createdAt:Date.now(),revisions:[]}}function wt(t,e){const s=t.version+1,o=e.trim()||"수정 방향은 대표님 판단에 맡깁니다.",i=/짧|간결|축약/.test(o),a=/길|자세|확장/.test(o),n=/제목|타이틀/.test(o),l=/친근|따뜻|부드/.test(o),r=[];n&&r.push("제목 후보를 5개 더 뽑고, 가장 센 제목을 맨 위로 올렸습니다."),i&&r.push("문장을 짧게 끊고, 중복 설명 2곳을 덜어냈습니다."),a&&r.push("각 항목에 예시와 근거를 한 줄씩 보강했습니다."),l&&r.push('"~합니다"체를 유지하되 딱딱한 표현 3곳을 부드럽게 바꿨습니다.'),r.length===0&&r.push("지시하신 방향을 기준으로 문장과 구성을 다시 정리했습니다."),r.push("원본은 아래에 그대로 남겨두었으니, 이전 안과 비교해서 골라주세요.");const h=`## 🔁 수정 반영 (v${s})
> 대표님 지시: ${o}

${r.map(g=>`- ${g}`).join(`
`)}

${n?`### 추가 제목 후보
1. `+t.title.replace(/·.*$/,"").trim()+` — 한 번 더, 제대로
2. 이번 주에 꼭 봐야 할 한 가지
3. 처음부터 끝까지 3분 정리
4. 아직 모르셨다면 (feat. 현장 후기)
5. 저장해두면 두 번 보게 되는 글
`:""}
---

## 이전 버전 (v${t.version})
`;return{...t,version:s,body:h+t.body,revisions:[...t.revisions,o],createdAt:Date.now()}}const U=1280,B=800,S=14,x=12,tt=12,M=208,C=U-28,gt=B-24,xt=[{id:"kitchen",label:"주방 · 배식구",x:30,y:200,w:436,h:128,rug:"transparent",rugEdge:"transparent",accent:"#b4471f",labelAt:{x:248,y:214}},{id:"hall",label:"홀 · 복국상",x:30,y:330,w:430,h:452,rug:"rgba(226, 184, 132, 0.20)",rugEdge:"rgba(168, 118, 66, 0.22)",accent:"#a4622f"},{id:"window",label:"홀 · 창가",x:842,y:330,w:274,h:452,rug:"rgba(226, 184, 132, 0.20)",rugEdge:"rgba(168, 118, 66, 0.22)",accent:"#a4622f"},{id:"banquet",label:"연회석",x:466,y:520,w:362,h:262,rug:"rgba(205, 150, 96, 0.16)",rugEdge:"rgba(160, 105, 58, 0.2)",accent:"#8c4a24"},{id:"entrance",label:"출입구 · 안내",x:466,y:206,w:362,h:300,rug:"transparent",rugEdge:"transparent",accent:"#41547a"},{id:"counter",label:"계산대 · 정수기",x:1122,y:470,w:136,h:312,rug:"transparent",rugEdge:"transparent",accent:"#5a6b86"}],le=Object.fromEntries(xt.map(t=>[t.id,t])),m={hoshi:{id:"t-hoshi",x:176,y:336,w:228,h:82,tray:{x:331,y:378},seat:{x:253,y:482}},gemini:{id:"t-gemini",x:176,y:596,w:228,h:82,tray:{x:331,y:638},seat:{x:253,y:742}},claude:{id:"t-claude",x:876,y:336,w:228,h:82,tray:{x:1031,y:378},seat:{x:953,y:482}},gpt:{id:"t-gpt",x:876,y:596,w:228,h:82,tray:{x:1031,y:638},seat:{x:953,y:742}}};Object.fromEntries(Object.keys(m).map(t=>[m[t].id,m[t]]));const O={id:"t-banquet",x:500,y:566,w:292,h:96,tray:{x:646,y:616},seat:{x:646,y:748}},F={pass:{x:330,y:300},banquet:[{x:568,y:546},{x:724,y:546},{x:568,y:742},{x:724,y:742}],host:{x:832,y:650}};function j(t,e,s,o,i,a){const n=Math.max(0,Math.min(a,Math.min(o,i)/2));t.beginPath(),t.moveTo(e+n,s),t.arcTo(e+o,s,e+o,s+i,n),t.arcTo(e+o,s+i,e,s+i,n),t.arcTo(e,s+i,e,s,n),t.arcTo(e,s,e+o,s,n),t.closePath()}function f(t,e,s,o,i,a,n){j(t,e,s,o,i,a),t.fillStyle=n,t.fill()}function w(t,e,s,o,i,a,n,l=1){j(t,e,s,o,i,a),t.strokeStyle=n,t.lineWidth=l,t.stroke()}function $(t,e,s,o,i,a=.13){const n=t.createRadialGradient(e,s,0,e,s,o);n.addColorStop(0,`rgba(88, 58, 30, ${a})`),n.addColorStop(.65,`rgba(88, 58, 30, ${a*.55})`),n.addColorStop(1,"rgba(88, 58, 30, 0)"),t.save(),t.translate(e,s),t.scale(1,i/o),t.fillStyle=n,t.beginPath(),t.arc(0,0,o,0,Math.PI*2),t.fill(),t.restore()}function X(t){const e=Math.sin(t*127.1+311.7)*43758.5453;return e-Math.floor(e)}const ft=(t,e)=>`${t} ${e}px Pretendard, 'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;function c(t,e,s,o,i,a,n=700,l="center"){t.font=ft(n,i),t.fillStyle=a,t.textAlign=l,t.textBaseline="middle",t.fillText(e,s,o)}function re(t,e,s,o,i,a,n=1.06){const l=[...e],r=i*n,h=o-r*(l.length-1)/2;l.forEach((g,d)=>c(t,g,s,h+d*r,i,a,800))}function Wt(t,e,s,o,i,a=3){t.save();const n=.82+Math.sin(o/900)*.12,l=t.createRadialGradient(e,s-8*i,2,e,s-8*i,22*i);l.addColorStop(0,`rgba(255, 255, 255, ${.5*n})`),l.addColorStop(.55,`rgba(255, 255, 255, ${.22*n})`),l.addColorStop(1,"rgba(255, 255, 255, 0)"),t.fillStyle=l,t.beginPath(),t.ellipse(e,s-7*i,15*i,16*i,0,0,Math.PI*2),t.fill(),t.lineCap="round",t.strokeStyle="rgba(255, 255, 255, 0.95)";for(let r=0;r<a;r++){const h=(o/2100+r*(1/a))%1;t.globalAlpha=.55+Math.sin(h*Math.PI)*.45;const g=e+(r-(a-1)/2)*7*i,d=s-h*22*i;t.lineWidth=2.4*i,t.beginPath(),t.moveTo(g,d),t.bezierCurveTo(g+6*i,d-6*i,g-6*i,d-11*i,g+1.5*i,d-16*i),t.stroke()}t.globalAlpha=1,t.restore()}function he(t,e){const s=t;de(s),fe(s),me(s,e),pe(s),be(s),ce(s,e),ue(s)}function de(t){t.save(),t.shadowColor="rgba(58, 36, 18, 0.3)",t.shadowBlur=30,t.shadowOffsetY=14,f(t,S,x,C,gt,18,"#e7d9c2"),t.restore();const e=t.createLinearGradient(0,tt,0,M);e.addColorStop(0,"#f6ecd8"),e.addColorStop(.55,"#f2e5cd"),e.addColorStop(1,"#e9d8bd"),f(t,S,x,C,M-x,18,e);const s=t.createLinearGradient(0,tt,0,tt+34);s.addColorStop(0,"#c9a77c"),s.addColorStop(1,"#e6cfa8"),t.save(),j(t,S,x,C,44,18),t.clip(),t.fillStyle=s,t.fillRect(S,x,C,44),t.strokeStyle="rgba(150, 112, 70, 0.24)",t.lineWidth=1;for(let o=S;o<S+C;o+=46)t.beginPath(),t.moveTo(o,x),t.lineTo(o,x+44),t.stroke();t.restore()}const ge=Array.from({length:320},(t,e)=>({x:S+6+X(e*3.1)*(C-12),y:M+4+X(e*7.7+2)*(x+gt-M-14),r:.7+X(e*1.7+5)*1.5,a:.1+X(e*5.3+9)*.22,dark:X(e*2.3)>.55}));function fe(t){const e=M,s=x+gt-6,o=t.createLinearGradient(0,e,0,s);o.addColorStop(0,"#efe9dd"),o.addColorStop(.5,"#eae2d4"),o.addColorStop(1,"#e2d8c6"),t.save(),j(t,S+4,e-2,C-8,s-e+8,12),t.clip(),t.fillStyle=o,t.fillRect(S,e-2,C,s-e+10);for(const i of ge)t.globalAlpha=i.a,t.fillStyle=i.dark?"#7a6a56":"#fffdf6",t.beginPath(),t.arc(i.x,i.y,i.r,0,Math.PI*2),t.fill();t.globalAlpha=1,t.strokeStyle="rgba(150, 128, 96, 0.16)",t.lineWidth=1;for(let i=S+300;i<S+C;i+=300)t.beginPath(),t.moveTo(i,e),t.lineTo(i,s),t.stroke();for(let i=e+240;i<s;i+=240)t.beginPath(),t.moveTo(S,i),t.lineTo(S+C,i),t.stroke();t.restore()}function ue(t){const e=t.createLinearGradient(0,M-10,0,M+8);e.addColorStop(0,"rgba(120, 82, 44, 0.3)"),e.addColorStop(1,"rgba(120, 82, 44, 0)"),t.fillStyle=e,t.fillRect(S+8,M-10,C-16,16),f(t,S+6,M-12,C-12,6,3,"#c8a374"),f(t,S+6,M-12,C-12,2,1,"rgba(255, 245, 223, 0.55)")}function pe(t){const s=M+4,o=176,i=348;f(t,552,s,o,i,12,"rgba(92, 86, 78, 0.62)"),t.save(),j(t,552,s,o,i,12),t.clip(),t.strokeStyle="rgba(255, 255, 255, 0.05)",t.lineWidth=1;for(let n=s;n<s+i;n+=6)t.beginPath(),t.moveTo(552,n),t.lineTo(552+o,n),t.stroke();t.restore(),w(t,557,s+5,o-10,i-10,9,"rgba(255, 240, 214, 0.26)",1.6),w(t,563,s+11,o-22,i-22,7,"rgba(255, 240, 214, 0.12)",1.2),f(t,246,214,168,112,14,"rgba(206, 158, 104, 0.3)"),w(t,250,218,160,104,12,"rgba(150, 100, 54, 0.34)",1.3);const a=[[m.hoshi,.5],[m.gemini,.5],[m.claude,.5],[m.gpt,.5],[O,.45]];for(const[n,l]of a)f(t,n.x-18,n.y-24,n.w+36,n.h+68,16,`rgba(214, 168, 112, ${l*.5})`),w(t,n.x-14,n.y-20,n.w+28,n.h+60,14,`rgba(150, 100, 54, ${l*.32})`,1.4)}function be(t){for(const e of xt){const s=e.label;t.font=ft(800,11.5);const o=t.measureText(s).width+30,i=e.labelAt?e.labelAt.x:e.x+8,a=e.labelAt?e.labelAt.y:e.y+6;t.save(),t.shadowColor="rgba(80, 50, 22, 0.22)",t.shadowBlur=6,t.shadowOffsetY=2,f(t,i,a,o,20,6,"rgba(255, 250, 238, 0.94)"),t.restore(),w(t,i,a,o,20,6,"rgba(176, 138, 92, 0.55)",1),t.fillStyle=e.accent,t.beginPath(),t.arc(i+11,a+10.5,3,0,Math.PI*2),t.fill(),c(t,s,i+18,a+11,11,"#6b5238",800,"left")}}function ce(t,e){const s=[{x:290,y:372,r:210},{x:290,y:640,r:200},{x:990,y:372,r:210},{x:990,y:640,r:200},{x:646,y:620,r:230}];for(const o of s){const i=.94+Math.sin(e/2100+o.x)*.05,a=t.createRadialGradient(o.x,o.y,0,o.x,o.y,o.r);a.addColorStop(0,`rgba(255, 226, 168, ${.24*i})`),a.addColorStop(.55,`rgba(255, 226, 168, ${.09*i})`),a.addColorStop(1,"rgba(255, 226, 168, 0)"),t.fillStyle=a,t.beginPath(),t.arc(o.x,o.y,o.r,0,Math.PI*2),t.fill()}}function me(t,e){ye(t,40,66,62,82),ve(t,110,56,46,110,"연회석완비"),Ce(t,166,50),nt(t,164,84,44,32,1),nt(t,164,120,44,30,2),nt(t,164,154,44,26,3),ke(t,228,44,196,156,e),Te(t,470,42,344,164),Me(t,892,12,366,192),Ie(t,424,18,40,26,e),Ne(t,852,44,.7,e),we(t,e),lt(t,290,26,1),lt(t,646,22,1.1),lt(t,862,24,.78);const s=t.createLinearGradient(0,M-22,0,M);s.addColorStop(0,"rgba(120, 84, 46, 0)"),s.addColorStop(1,"rgba(120, 84, 46, 0.14)"),t.fillStyle=s,t.fillRect(S+8,M-22,C-16,22)}function ye(t,e,s,o,i){f(t,e,s,o,i,3,"#fffdf3"),w(t,e,s,o,i,3,"#c9b191",1.6),t.fillStyle="#c62b22",t.fillRect(e+5,s+6,o-10,7),t.fillStyle="rgba(120, 120, 120, 0.55)";for(let a=0;a<6;a++)t.fillRect(e+6,s+20+a*9,o-12-a%3*8,2.2);t.fillStyle="rgba(198, 43, 34, 0.45)",t.fillRect(e+6,s+i-12,o-14,5)}function ve(t,e,s,o,i,a){t.save(),t.shadowColor="rgba(80, 50, 22, 0.18)",t.shadowBlur=6,t.shadowOffsetY=2,f(t,e,s,o,i,3,"#fffdf3"),t.restore(),w(t,e,s,o,i,3,"#c9b191",1.8),re(t,a,e+o/2,s+i/2,Math.min(20,(i-12)/a.length/1.06),"#c62b22")}function ke(t,e,s,o,i,a){f(t,e-7,s-7,o+14,i+14,5,"#bd9564"),f(t,e-7,s-7,o+14,4,2,"rgba(255, 246, 224, 0.5)"),w(t,e-7,s-7,o+14,i+14,5,"rgba(104, 72, 38, 0.45)",1.3);const n=t.createLinearGradient(0,s,0,s+i);n.addColorStop(0,"#5e462c"),n.addColorStop(.38,"#8a6237"),n.addColorStop(1,"#40301c"),f(t,e,s,o,i,3,n),t.save(),j(t,e,s,o,i,3),t.clip();const l=e+o*.46;t.strokeStyle="rgba(255, 226, 170, 0.5)",t.lineWidth=1,t.beginPath(),t.moveTo(l,s),t.lineTo(l,s+12),t.stroke();const r=t.createRadialGradient(l,s+15,2,l,s+15,o*.5);r.addColorStop(0,"rgba(255, 222, 150, 0.62)"),r.addColorStop(.5,"rgba(255, 214, 140, 0.22)"),r.addColorStop(1,"rgba(255, 214, 140, 0)"),t.fillStyle=r,t.fillRect(e,s,o,i),t.fillStyle="rgba(255, 240, 196, 0.95)",t.beginPath(),t.ellipse(l,s+14,8,3.2,0,0,Math.PI*2),t.fill(),t.strokeStyle="rgba(255, 236, 206, 0.09)",t.lineWidth=.9;for(let u=e+14;u<e+o;u+=22)t.beginPath(),t.moveTo(u,s),t.lineTo(u,s+i*.6),t.stroke();for(let u=s+8;u<s+i*.62;u+=16)t.beginPath(),t.moveTo(e,u),t.lineTo(e+o,u),t.stroke();t.fillStyle="rgba(48, 32, 16, 0.55)",t.fillRect(e+10,s+34,o-20,4);for(let u=0;u<5;u++){const v=e+24+u*18;t.fillStyle="rgba(37, 26, 14, 0.75)",t.beginPath(),t.ellipse(v,s+30,7.5,3.6,0,0,Math.PI*2),t.fill(),t.fillRect(v-7.5,s+24,15,7)}t.restore();const h=s+i*.63,g=t.createLinearGradient(0,h,0,h+14);g.addColorStop(0,"#f6f2e8"),g.addColorStop(.4,"#e2dccd"),g.addColorStop(1,"#bdb3a0"),f(t,e+2,h,o-4,14,2,g),f(t,e+2,h,o-4,2.2,1,"rgba(255, 255, 255, 0.9)"),t.strokeStyle="rgba(90, 74, 52, 0.4)",t.lineWidth=1,t.beginPath(),t.moveTo(e+2,h+14),t.lineTo(e+o-2,h+14),t.stroke();const d=h+14,p=t.createLinearGradient(0,d,0,s+i);p.addColorStop(0,"#cdc6b5"),p.addColorStop(.35,"#dcd6c6"),p.addColorStop(1,"#b6ad99"),f(t,e+2,d,o-4,s+i-d-2,2,p),t.strokeStyle="rgba(110, 92, 66, 0.28)",t.lineWidth=.9;for(let u=e+46;u<e+o-10;u+=44)t.beginPath(),t.moveTo(u,d+2),t.lineTo(u,s+i-3),t.stroke();t.fillStyle="rgba(255, 255, 255, 0.35)",t.fillRect(e+3,d+2,o-6,1.6);for(const[u,v]of[[e+46,.62],[e+94,.56]]){const y=12*v+7;t.fillStyle="#2a2a26",t.beginPath(),t.ellipse(u,h-1,y,y*.62,0,0,Math.PI*2),t.fill(),t.fillStyle="#1e1e1b",t.fillRect(u-y-2,h-3.4,3.4,3.6),t.fillRect(u+y-1.4,h-3.4,3.4,3.6),t.fillStyle="#f7f1de",t.beginPath(),t.ellipse(u,h-2.4,y*.78,y*.44,0,0,Math.PI*2),t.fill(),t.strokeStyle="rgba(112, 150, 84, 0.85)",t.lineWidth=1;for(let k=0;k<3;k++)t.beginPath(),t.moveTo(u-y*.35+k*y*.3,h-3),t.lineTo(u-y*.15+k*y*.3,h-1.4),t.stroke();t.strokeStyle="#5a5a54",t.lineWidth=1.1,t.beginPath(),t.ellipse(u,h-1,y,y*.62,0,0,Math.PI*2),t.stroke(),Wt(t,u,h-10,a,.62,2)}f(t,e+128,h-9,42,9,3,"#d9d8d2"),f(t,e+130,h-8,38,7,2.5,"#f0efeb"),t.strokeStyle="#cfcac0",t.lineWidth=.8,t.beginPath(),t.arc(e+141,h-3.5,3,0,Math.PI*2),t.arc(e+155,h-3.5,3,0,Math.PI*2),t.stroke(),t.save(),j(t,e,s,o,i,3),t.clip(),t.globalAlpha=.1,t.fillStyle="#ffffff",t.beginPath(),t.moveTo(e+o*.08,s+i),t.lineTo(e+o*.4,s),t.lineTo(e+o*.5,s),t.lineTo(e+o*.18,s+i),t.closePath(),t.fill(),t.restore(),t.globalAlpha=1}const Se=[{x:74,y:44,s:.8,kind:"spiky",lean:-.06},{x:148,y:38,s:.62,kind:"puff",lean:.04},{x:198,y:42,s:.7,kind:"spiky",lean:-.04},{x:262,y:36,s:.82,kind:"puff",lean:.05},{x:392,y:34,s:.66,kind:"spiky",lean:-.03},{x:508,y:38,s:.86,kind:"puff",lean:.06},{x:598,y:34,s:.68,kind:"spiky",lean:-.05},{x:762,y:38,s:.78,kind:"spiky",lean:.04}];function we(t,e){Se.forEach((s,o)=>Pe(t,s,e,o*1.7))}function Pe(t,e,s,o){const i=Math.sin(s/2400+o)*.045;if(t.save(),t.translate(e.x,e.y),t.rotate(e.lean+i),t.strokeStyle="rgba(96, 84, 68, 0.5)",t.lineWidth=.8,t.beginPath(),t.moveTo(0,tt-e.y),t.lineTo(0,0),t.stroke(),e.kind==="spiky"){const a=13*e.s;t.fillStyle="#8a7050";for(let l=0;l<22;l++){const r=l/22*Math.PI*2,h=a*1.42;t.beginPath(),t.moveTo(Math.cos(r-.1)*a*.94,Math.sin(r-.1)*a*.94),t.lineTo(Math.cos(r)*h,Math.sin(r)*h),t.lineTo(Math.cos(r+.1)*a*.94,Math.sin(r+.1)*a*.94),t.closePath(),t.fill()}const n=t.createRadialGradient(-a*.35,-a*.4,1,0,0,a*1.15);n.addColorStop(0,"#d9c8a6"),n.addColorStop(.55,"#c3b08d"),n.addColorStop(1,"#a08a68"),t.fillStyle=n,t.beginPath(),t.ellipse(0,0,a,a*.96,0,0,Math.PI*2),t.fill(),t.strokeStyle="rgba(110, 88, 60, 0.55)",t.lineWidth=.7,t.stroke(),t.fillStyle="rgba(96, 74, 48, 0.42)";for(const[l,r,h]of[[-.35,-.2,.22],[.15,-.42,.18],[.36,.12,.2],[-.15,.4,.17]])t.beginPath(),t.arc(l*a,r*a,h*a,0,Math.PI*2),t.fill();t.fillStyle="#fffdf4",t.beginPath(),t.arc(-a*.5,-a*.16,a*.2,0,Math.PI*2),t.fill(),t.fillStyle="#2a2118",t.beginPath(),t.arc(-a*.53,-a*.16,a*.11,0,Math.PI*2),t.fill(),t.fillStyle="rgba(255, 255, 255, 0.85)",t.beginPath(),t.arc(-a*.57,-a*.21,a*.045,0,Math.PI*2),t.fill(),t.fillStyle="#a08a68",t.beginPath(),t.moveTo(a*.92,-a*.06),t.lineTo(a*1.5,-a*.34),t.lineTo(a*1.48,a*.3),t.closePath(),t.fill()}else{const a=12.5*e.s,n=14*e.s,l=t.createRadialGradient(-a*.4,-n*.45,1,0,0,n*1.3);l.addColorStop(0,"#fffaea"),l.addColorStop(.42,"#f3e8ce"),l.addColorStop(1,"#c9b791"),t.fillStyle="#d9c9a4",t.beginPath(),t.moveTo(-a*.12,-n*.9),t.quadraticCurveTo(-a*.1,-n*1.5,a*.5,-n*1.45),t.quadraticCurveTo(a*.38,-n*1.16,a*.3,-n*.92),t.closePath(),t.fill(),t.strokeStyle="rgba(120, 100, 70, 0.5)",t.lineWidth=.6,t.stroke(),t.fillStyle=l,t.beginPath(),t.ellipse(0,0,a,n,0,0,Math.PI*2),t.fill(),t.strokeStyle="rgba(120, 100, 70, 0.55)",t.lineWidth=.7,t.stroke(),t.fillStyle="rgba(150, 126, 92, 0.42)";for(const[r,h,g]of[[-.28,-.34,.15],[.22,-.46,.12],[.42,.02,.13],[-.06,.16,.11],[.2,.42,.09]])t.beginPath(),t.arc(r*a,h*n,g*a,0,Math.PI*2),t.fill();t.fillStyle="rgba(224, 210, 180, 0.98)",t.strokeStyle="rgba(130, 110, 78, 0.35)",t.lineWidth=.5,t.beginPath(),t.ellipse(-a*.62,n*.2,a*.34,a*.17,-.55,0,Math.PI*2),t.fill(),t.stroke(),t.fillStyle="#e9dcc0",t.beginPath(),t.moveTo(-a*.86,n*.14),t.quadraticCurveTo(-a*1.28,n*.1,-a*1.3,n*.34),t.quadraticCurveTo(-a*1.02,n*.36,-a*.84,n*.32),t.closePath(),t.fill(),t.strokeStyle="rgba(120, 100, 70, 0.5)",t.lineWidth=.5,t.stroke(),t.fillStyle="#2a2118",t.beginPath(),t.arc(-a*.42,-n*.3,a*.11,0,Math.PI*2),t.fill(),t.fillStyle="rgba(255, 255, 255, 0.85)",t.beginPath(),t.arc(-a*.45,-n*.34,a*.045,0,Math.PI*2),t.fill()}t.restore()}function Pt(t,e,s,o,i,a){const n=t.createLinearGradient(e,s,e+o,s+i);n.addColorStop(0,"#eef6fb"),n.addColorStop(.45,"#dfeef7"),n.addColorStop(1,"#f4fbff"),f(t,e,s,o,i,4,"#f7f1e3"),f(t,e+3,s+3,o-6,i-6,3,n);const l=t.createRadialGradient(e+o*.3,s+i*.4,2,e+o*.3,s+i*.4,o*.7);l.addColorStop(0,"rgba(255, 246, 214, 0.55)"),l.addColorStop(1,"rgba(255, 246, 214, 0)"),t.fillStyle=l,t.fillRect(e,s,o,i),t.save(),j(t,e+3,s+3,o-6,i-6,3),t.clip(),t.globalAlpha=.5,t.fillStyle="#ffffff",t.beginPath(),t.moveTo(e+o*.18,s+i),t.lineTo(e+o*.42,s),t.lineTo(e+o*.52,s),t.lineTo(e+o*.28,s+i),t.closePath(),t.fill(),t.restore(),w(t,e,s,o,i,4,"rgba(150, 140, 120, 0.55)",2),t.strokeStyle="rgba(150, 140, 120, 0.35)",t.lineWidth=2,t.beginPath(),t.moveTo(e+o*.5,s+4),t.lineTo(e+o*.5,s+i-4),t.stroke()}function Te(t,e,s,o,i,a){const n=o/2-3;Pt(t,e,s,n,i),Pt(t,e+n+6,s,n,i),c(t,"복",e+n*.52,s+i*.32,62,"#d0271d",800),c(t,"국",e+n*.52,s+i*.74,62,"#d0271d",800),c(t,"할",e+n+6+n*.5,s+i*.32,62,"#1b45a8",800),c(t,"매",e+n+6+n*.5,s+i*.74,62,"#1b45a8",800),f(t,e+n-3,s+i*.44,5,i*.3,2.5,"#b9bec6"),f(t,e+n+9,s+i*.44,5,i*.3,2.5,"#b9bec6"),f(t,e-6,s-10,o+12,12,4,"#b3a894"),f(t,e-6,s-10,o+12,4,2,"rgba(255, 250, 236, 0.5)")}function Tt(t,e,s,o){t.save(),t.translate(e,s),t.scale(o,o),t.fillStyle="#1e2a3a",t.beginPath(),t.ellipse(0,0,20,17,0,0,Math.PI*2),t.fill(),t.beginPath(),t.moveTo(17,0),t.lineTo(28,-8),t.lineTo(28,8),t.closePath(),t.fill(),t.beginPath(),t.ellipse(-4,-16,9,4,-.2,0,Math.PI*2),t.ellipse(-2,16,8,4,.2,0,Math.PI*2),t.fill(),t.fillStyle="#fffdf4",t.beginPath(),t.ellipse(-4,4,13,9,0,0,Math.PI*2),t.fill(),t.fillStyle="#1e2a3a";for(const[i,a,n]of[[-12,-6,2.2],[-4,-9,1.8],[4,-6,2],[-10,2,1.6],[1,-1,1.4]])t.beginPath(),t.arc(i,a,n,0,Math.PI*2),t.fill();t.fillStyle="#fffdf4",t.beginPath(),t.arc(-14,-3,4.2,0,Math.PI*2),t.fill(),t.fillStyle="#1e2a3a",t.beginPath(),t.arc(-14.6,-3,2,0,Math.PI*2),t.fill(),t.strokeStyle="#1e2a3a",t.lineWidth=1.6,t.beginPath(),t.arc(-20,4,3,-.4,1.2),t.stroke(),t.restore()}const Mt=[["참복국","20,000"],["참매운탕","20,000"],["까치복국","18,000"],["까치매운탕","18,000"],["밀복국","15,000"],["밀복매운탕","15,000"],["은복국","10,000"],["은매운탕","10,000"]],at=[["참복특","30,000"],["까치특","25,000"],["밀복특","23,000"]],Ct=[["밀복껍질무침","20,000"],["곤탕","20,000"],["소주","4,000"],["맥주","4,000"],["청하","5,000"],["막걸리","4,000"],["음료수","2,000"]],et=[["참복수육","80,000","70,000"],["까치수육","70,000","60,000"],["밀복수육","70,000","60,000"],["은복수육","50,000","40,000"]];function Me(t,e,s,o,i){t.save(),t.shadowColor="rgba(70, 44, 18, 0.2)",t.shadowBlur=12,t.shadowOffsetY=3,f(t,e,s,o,i,3,"#fffdf4"),t.restore(),w(t,e,s,o,i,3,"#7d6349",2.6),f(t,e-4,s-6,o+8,7,3,"#b9a184"),f(t,e-4,s-6,o+8,2.2,1,"rgba(255, 250, 236, 0.55)"),Tt(t,e+34,s+19,.68),t.save(),t.translate(e+o-32,s+21),t.scale(-1,1),Tt(t,0,0,.6),t.restore(),c(t,"할매복국",e+o/2+2,s+20,21,"#1e232a",800);const a=s+34,n=s+i-6,l=n-a;t.strokeStyle="rgba(120, 96, 64, 0.5)",t.lineWidth=1,t.beginPath(),t.moveTo(e+9,a-2),t.lineTo(e+o-9,a-2),t.stroke();const r=e+11,h=e+121,g=e+133,d=e+238,p=e+254,u=e+o-10;t.strokeStyle="rgba(160, 140, 108, 0.28)",t.lineWidth=.8;for(const N of[e+126,e+247])t.beginPath(),t.moveTo(N,a+1),t.lineTo(N,n-1),t.stroke();const v=l/Mt.length;Mt.forEach(([N,D],q)=>{const A=a+v*(q+.5);c(t,N,r,A,10.2,"#20242a",700,"left"),c(t,`₩${D}`,h,A,9.6,"#1b2a48",800,"right")});const y=l*.28/at.length,k=y*at.length;f(t,g-6,a,d-g+12,k,2,"rgba(255, 251, 238, 0.9)"),w(t,g-6,a,d-g+12,k,2,"#5d4a34",1.6),at.forEach(([N,D],q)=>{const A=a+y*(q+.5);c(t,N,g,A,8.8,"#20242a",800,"left"),c(t,`₩${D}`,d,A,8.4,"#1b2a48",800,"right")});const T=a+k+3.5,R=(n-T)/Ct.length;Ct.forEach(([N,D],q)=>{const A=T+R*(q+.5),z=N.length>4;c(t,N,g+(z?0:5),A,z?7.8:8.6,"#20242a",700,"left"),c(t,`₩${D}`,d,A,8.2,"#1b2a48",800,"right")});const it=et.length*2+2,K=l/it;et.forEach(([N,D,q],A)=>{const z=a+K*(A*2+.5);c(t,N,p,z,8.6,"#20242a",700,"left");const _t=It(t,D);c(t,"大",u-_t-4,z,7.4,"#4a4136",800,"right"),c(t,`₩${D}`,u,z,8.2,"#1b2a48",800,"right");const yt=a+K*(A*2+1.5),Kt=It(t,q);c(t,"小",u-Kt-4,yt,7.4,"#4a4136",800,"right"),c(t,`₩${q}`,u,yt,8.2,"#1b2a48",800,"right")});const ot=a+K*(et.length*2+.5);c(t,"복찜",p,ot,9.4,"#20242a",800,"left");const mt=a+K*(et.length*2+1.5);c(t,"김치",p,mt,8.2,"#20242a",700,"left"),c(t,"국내산·직접담음",u-3,mt,6.2,"#7a5a34",700,"right")}function It(t,e){return t.font=ft(800,8.2),t.measureText(`₩${e}`).width}function nt(t,e,s,o,i,a){if(f(t,e,s,o,i,2,"#fffdf5"),w(t,e,s,o,i,2,"#9a8468",1.6),t.strokeStyle="rgba(60, 70, 90, 0.45)",t.lineWidth=.9,a%3===1)t.fillStyle="rgba(150, 120, 96, 0.35)",t.beginPath(),t.arc(e+o/2,s+i*.38,6,0,Math.PI*2),t.fill(),t.beginPath(),t.arc(e+o/2,s+i*.95,10,Math.PI,0),t.fill();else if(a%3===2)t.beginPath(),t.moveTo(e+5,s+i*.7),t.bezierCurveTo(e+o*.3,s+i*.2,e+o*.55,s+i*.9,e+o-6,s+i*.35),t.stroke();else for(let n=0;n<3;n++)t.beginPath(),t.moveTo(e+5,s+7+n*6),t.lineTo(e+o-8,s+7+n*6),t.stroke()}function Ce(t,e,s){f(t,e,s,38,26,3,"#fffdf5"),w(t,e,s,38,26,3,"#c62b22",1.4),t.strokeStyle="#c62b22",t.lineWidth=2,t.beginPath(),t.arc(e+12,s+13,7,0,Math.PI*2),t.stroke(),t.beginPath(),t.moveTo(e+7,s+18),t.lineTo(e+17,s+8),t.stroke(),c(t,"금연",e+27,s+13,8.6,"#c62b22",800)}function Ie(t,e,s,o,i,a){f(t,e-3,s-3,o+6,i+6,4,"#cfc7b8"),f(t,e,s,o,i,3,"#e7e3da"),t.strokeStyle="rgba(110, 100, 86, 0.4)",t.lineWidth=1;for(let n=1;n<7;n++)t.beginPath(),t.moveTo(e+n*o/7,s+2),t.lineTo(e+n*o/7,s+i-2),t.stroke();t.save(),t.translate(e+o/2,s+i/2),t.rotate(a/900),t.fillStyle="rgba(70, 66, 60, 0.4)",t.beginPath(),t.arc(0,0,6,0,Math.PI*2),t.fill(),t.restore()}function Ne(t,e,s,o,i){t.save(),t.translate(e,s),t.scale(o,o),w(t,-4,-34,8,16,3,"rgba(90, 96, 106, 0.5)",1),t.fillStyle="rgba(238, 236, 228, 0.55)",t.beginPath(),t.arc(0,0,44,0,Math.PI*2),t.fill(),t.save(),t.rotate(i/620);for(let a=0;a<3;a++){t.save(),t.rotate(a/3*Math.PI*2);const n=t.createLinearGradient(0,0,0,-40);n.addColorStop(0,"rgba(170, 178, 188, 0.85)"),n.addColorStop(1,"rgba(219, 224, 231, 0.95)"),t.fillStyle=n,t.beginPath(),t.moveTo(0,0),t.quadraticCurveTo(16,-20,6,-40),t.quadraticCurveTo(-8,-26,0,0),t.fill(),t.restore()}t.restore(),t.strokeStyle="rgba(120, 128, 138, 0.65)",t.lineWidth=1.2;for(let a=10;a<=44;a+=8)t.beginPath(),t.arc(0,0,a,0,Math.PI*2),t.stroke();t.lineWidth=2.4,t.strokeStyle="rgba(104, 112, 124, 0.85)",t.beginPath(),t.arc(0,0,45,0,Math.PI*2),t.stroke(),t.fillStyle="#8d95a2",t.beginPath(),t.arc(0,0,6,0,Math.PI*2),t.fill(),t.restore()}function lt(t,e,s,o){t.strokeStyle="rgba(120, 96, 66, 0.55)",t.lineWidth=1.2,t.beginPath(),t.moveTo(e,tt),t.lineTo(e,s),t.stroke(),t.fillStyle="#4a3a2c",t.beginPath(),t.moveTo(e-13*o,s+11*o),t.quadraticCurveTo(e,s-4*o,e+13*o,s+11*o),t.closePath(),t.fill();const i=t.createRadialGradient(e,s+11*o,0,e,s+11*o,26*o);i.addColorStop(0,"rgba(255, 224, 152, 0.85)"),i.addColorStop(1,"rgba(255, 224, 152, 0)"),t.fillStyle=i,t.beginPath(),t.arc(e,s+11*o,26*o,0,Math.PI*2),t.fill(),t.fillStyle="#fff0c4",t.beginPath(),t.ellipse(e,s+11*o,5*o,2.2*o,0,0,Math.PI*2),t.fill()}function Ae(t,e,s,o,i){const a=t.createLinearGradient(0,s,0,s+i);return a.addColorStop(0,"#eec894"),a.addColorStop(.45,"#ddb078"),a.addColorStop(1,"#c6935c"),a}function Nt(t,e,s){$(t,e,s+30,24,5,.12),f(t,e-21,s-26,8,44,3,"#3b2d24"),f(t,e+13,s-26,8,44,3,"#3b2d24"),f(t,e-21,s-26,42,30,8,"#4a382c"),f(t,e-17,s-22,34,22,6,"#5a4535"),f(t,e-17,s-22,34,3,2,"rgba(255, 232, 200, 0.22)")}function Ee(t,e,s){$(t,e,s+30,24,6,.14),f(t,e-18,s+6,6,24,2,"#3a2c23"),f(t,e+12,s+6,6,24,2,"#3a2c23"),f(t,e-20,s-4,40,16,5,"#4a382c"),f(t,e-17,s-2,34,9,4,"#5b4636"),f(t,e-21,s-30,42,30,9,"#4a382c"),f(t,e-17,s-26,34,22,7,"#5a4535"),f(t,e-17,s-26,34,3,2,"rgba(255, 232, 200, 0.2)")}function V(t,e,s,o){const{x:i,y:a,w:n,h:l}=e;Nt(t,i+n*.24,a-10),Nt(t,i+n*.74,a-10),$(t,i+n/2,a+l+22,n*.56,16,.2),f(t,i+12,a+l-8,9,30,3,"#8b6439"),f(t,i+n-21,a+l-8,9,30,3,"#8b6439"),f(t,i,a+l-10,n,18,7,"#a87a49"),f(t,i,a,n,l,9,Ae(t,i,a,n,l)),t.save(),j(t,i,a,n,l,9),t.clip(),t.strokeStyle="rgba(150, 105, 58, 0.18)",t.lineWidth=1;for(let g=0;g<7;g++){const d=a+8+g*11+X(g)*4;t.beginPath(),t.moveTo(i,d),t.bezierCurveTo(i+n*.3,d+2.5,i+n*.7,d-2.5,i+n,d+1),t.stroke()}t.restore(),w(t,i+2,a+2,n-4,l-6,8,"rgba(255, 246, 226, 0.55)",1.6);const r=i+n*.12,h=a+l*.5;if(f(t,r-12,h-12,26,20,4,"#7a4a2c"),f(t,r-10,h-14,22,6,3,"#8f5a36"),f(t,r-6,h-22,6,10,2,"#c62b22"),f(t,r+4,h-21,6,9,2,"#c62b22"),f(t,r+18,h-6,18,13,3,"#f2e7d4"),t.fillStyle="#fffdf6",t.fillRect(r+21,h-14,12,10),o)for(const g of[i+n*.34,i+n*.45,i+n*.56,i+n*.67]){const d=a+l*.4;t.fillStyle="#fffdf6",t.beginPath(),t.arc(g,d,8,0,Math.PI*2),t.fill(),t.strokeStyle="#d9c9ac",t.lineWidth=1,t.stroke(),t.fillStyle="rgba(214, 198, 168, 0.5)",t.beginPath(),t.arc(g,d,4.6,0,Math.PI*2),t.fill(),t.strokeStyle="#c9ccd2",t.lineWidth=1.6,t.beginPath(),t.moveTo(g+12,d-4),t.lineTo(g+12,d+8),t.stroke(),t.strokeStyle="#b08a5c",t.lineWidth=1.2,t.beginPath(),t.moveTo(g+17,d+2),t.lineTo(g+32,d-2),t.moveTo(g+17,d+5.4),t.lineTo(g+32,d+1.4),t.stroke()}Ee(t,i+n*.92,a+l+20)}function $e(t,e,s,o,i,a=!0){t.save(),t.translate(e,s),t.scale(o,o),f(t,-24,-3,8,8,3,"#2b2b2b"),f(t,16,-3,8,8,3,"#2b2b2b");const n=t.createRadialGradient(-4,-6,2,0,-2,22);n.addColorStop(0,"#4a4a48"),n.addColorStop(.6,"#2f2f2d"),n.addColorStop(1,"#1d1d1c"),t.fillStyle=n,t.beginPath(),t.ellipse(0,-2,19,15,0,0,Math.PI*2),t.fill(),t.strokeStyle="#5c5c58",t.lineWidth=2.2,t.beginPath(),t.ellipse(0,-3,17.5,13,0,0,Math.PI*2),t.stroke(),t.fillStyle="#f6f0dc",t.beginPath(),t.ellipse(0,-3,15,10.5,0,0,Math.PI*2),t.fill(),t.strokeStyle="#5f9b45",t.lineWidth=1.7,t.lineCap="round";for(let l=0;l<5;l++){const r=-.9+l*.42;t.beginPath(),t.moveTo(Math.cos(r)*-9,-6+Math.sin(r)*4),t.lineTo(Math.cos(r)*9,-1+Math.sin(r)*6),t.stroke()}t.strokeStyle="#f3e6bd",t.lineWidth=1.5;for(let l=0;l<4;l++)t.beginPath(),t.moveTo(-8+l*5,-7),t.quadraticCurveTo(-5+l*5,-3,-7+l*5,1),t.stroke();t.restore(),a&&Wt(t,e,s-7*o,i,o*1.2,3)}function Ht(t,e,s,o,i,a=!0){t.save(),t.translate(e,s),t.scale(o,o),$(t,0,24,50,9,.18),f(t,-46,-30,92,60,12,"#c9c9c6"),f(t,-43,-27,86,54,10,"#e8e8e4"),w(t,-43,-27,86,54,10,"rgba(255, 255, 255, 0.6)",1.4);const n=(l,r,h,g,d)=>{if(t.fillStyle="#fffdf7",t.beginPath(),t.arc(l,r,h,0,Math.PI*2),t.fill(),t.strokeStyle="#d08a4e",t.lineWidth=1.4,t.stroke(),t.fillStyle=g,d==="cube"){for(let p=0;p<3;p++)t.fillRect(l-h*.55+p*h*.42,r-h*.35,h*.36,h*.36);t.beginPath(),t.arc(l+h*.3,r+h*.3,h*.42,0,Math.PI*2),t.fill()}else if(d==="leaf")for(let p=0;p<3;p++)t.beginPath(),t.ellipse(l-h*.3+p*h*.32,r,h*.4,h*.62,.4-p*.4,0,Math.PI*2),t.fill();else if(d==="strip")for(let p=0;p<3;p++)t.fillRect(l-h*.55,r-h*.4+p*h*.36,h*1.1,h*.24);else if(d==="fry"){t.strokeStyle=g,t.lineWidth=h*.24,t.lineCap="round";for(let p=0;p<4;p++)t.beginPath(),t.moveTo(l-h*.5+p*h*.3,r-h*.4),t.quadraticCurveTo(l-h*.2+p*h*.3,r+h*.1,l-h*.45+p*h*.3,r+h*.45),t.stroke()}else t.beginPath(),t.arc(l,r,h*.62,0,Math.PI*2),t.fill()};n(-28,-15,8.4,"#e2622f","cube"),n(-9,-16,8.4,"#4f8f3a","leaf"),n(10,-16,8.4,"#8a5a2b","fry"),n(29,-17,5.6,"#e2521f","dot"),n(-29,9,8.6,"#fffdf7","dot"),n(-9,4,8,"#3f6b2f","strip"),t.strokeStyle="#e6e0d2",t.lineWidth=1.2,t.beginPath(),t.arc(-29,9,6,0,Math.PI*2),t.stroke(),t.restore(),$e(t,e+20*o,s+9*o,.82*o,i,a)}function Le(t,e,s,o,i){$(t,e+o/2,s+i+12,o*.55,12,.18),f(t,e,s+i*.6,o,i*.5,6,"#cbb08a"),f(t,e+6,s+i*.66,o-12,i*.3,4,"#dcc09a"),t.strokeStyle="rgba(120, 88, 50, 0.25)",t.lineWidth=1;for(let n=1;n<5;n++)t.beginPath(),t.moveTo(e+n*o/5,s+i*.64),t.lineTo(e+n*o/5,s+i*.96),t.stroke(),f(t,e+n*o/5-12,s+i*.72,12,3,1.5,"#9c7c52");const a=t.createLinearGradient(0,s,0,s+i*.6);a.addColorStop(0,"#f2efe6"),a.addColorStop(.35,"#e6e1d3"),a.addColorStop(.75,"#d6d0c0"),a.addColorStop(1,"#c3bba9"),f(t,e,s,o,i*.62,5,a),f(t,e,s,o,2.6,1.5,"rgba(255, 255, 255, 0.8)"),t.strokeStyle="rgba(120, 100, 70, 0.35)",t.lineWidth=1.4,t.beginPath(),t.moveTo(e+2,s+i*.6),t.lineTo(e+o-2,s+i*.6),t.stroke()}function Oe(t,e,s){$(t,e,s+4,26,7,.14),f(t,e-18,s-52,36,52,5,"#eef0ef"),f(t,e-15,s-49,30,20,3,"#dfe3e4"),t.fillStyle="#8fc7e0",t.beginPath(),t.ellipse(e,s-62,12,14,0,0,Math.PI*2),t.fill(),t.fillStyle="rgba(255, 255, 255, 0.55)",t.beginPath(),t.ellipse(e-4,s-66,3,7,0,0,Math.PI*2),t.fill(),f(t,e-8,s-26,5,7,2,"#7d8896"),f(t,e+3,s-26,5,7,2,"#c0532c"),f(t,e-12,s-14,24,5,2,"#dfe3e4")}function Re(t,e,s){Le(t,e,s,112,62),f(t,e+12,s-26,40,30,4,"#e8e3d6"),f(t,e+16,s-22,32,12,2,"#f7f4ea"),t.fillStyle="rgba(90, 100, 110, 0.4)";for(let o=0;o<3;o++)t.fillRect(e+19,s-19+o*4,22-o*5,1.6);f(t,e+62,s-16,20,16,3,"#dfe8ee"),t.fillStyle="rgba(255, 255, 255, 0.7)",t.fillRect(e+65,s-13,3,10),f(t,e+88,s-14,16,14,3,"#f2e7d4"),t.fillStyle="#fffdf6",t.fillRect(e+90,s-20,12,8),c(t,"계산",e+56,s+44,8.5,"rgba(120, 84, 46, 0.6)",800)}function Be(t,e,s){$(t,e+45,s+96,44,10,.16),f(t,e,s,90,96,7,"#e6eae8"),f(t,e+4,s+4,82,40,5,"#f3f6f4"),f(t,e+4,s+48,82,44,5,"#eef2f0"),t.strokeStyle="rgba(120, 130, 128, 0.4)",t.lineWidth=1.4,t.beginPath(),t.moveTo(e+44,s+4),t.lineTo(e+44,s+92),t.stroke(),f(t,e+36,s+20,4,16,2,"#a9b2ae"),f(t,e+50,s+64,4,16,2,"#a9b2ae"),c(t,"김치",e+45,s+26,9,"rgba(90, 110, 100, 0.55)",800)}function xe(t,e,s){const o=(i,a,n,l,r)=>{f(t,i,a,n,l,3,r),t.strokeStyle="rgba(120, 88, 50, 0.35)",t.lineWidth=1,t.strokeRect(i+.5,a+.5,n-1,l-1),t.beginPath(),t.moveTo(i,a+l*.5),t.lineTo(i+n,a+l*.5),t.stroke()};$(t,e+28,s+6,32,7,.14),o(e,s-34,44,28,"#d8b587"),o(e+6,s-8,34,14,"#e5c9a4"),o(e+48,s-24,32,20,"#cfa87c"),c(t,"복",e+55,s-14,9,"rgba(120, 88, 50, 0.55)",800)}function rt(t,e,s,o,i){const a=o;$(t,e,s+2,22*a,7*a,.14),t.fillStyle="#b9754a",t.beginPath(),t.moveTo(e-13*a,s-26*a),t.lineTo(e+13*a,s-26*a),t.lineTo(e+9*a,s),t.lineTo(e-9*a,s),t.closePath(),t.fill(),t.fillStyle="rgba(255, 255, 255, 0.2)",t.fillRect(e-12*a,s-26*a,24*a,4*a);const n=Math.sin(i/1800+e)*.05;t.save(),t.translate(e,s-26*a),t.rotate(n);const l=[{a:-1.9,l:28,c:"#4f8f3a"},{a:-1.2,l:34,c:"#3f7b2f"},{a:-.5,l:31,c:"#5c9c46"},{a:.2,l:35,c:"#4a8a38"},{a:.9,l:27,c:"#66a850"},{a:-2.5,l:24,c:"#5c9c46"}];for(const r of l)t.save(),t.rotate(r.a),t.fillStyle=r.c,t.beginPath(),t.ellipse(0,-r.l*.5*a,7*a,r.l*.55*a,0,0,Math.PI*2),t.fill(),t.restore();t.restore()}function We(t,e,s){$(t,e+26,s+60,30,6,.12),t.fillStyle="#c9a36f",t.fillRect(e+22,s+44,5,16),f(t,e,s,52,48,4,"#fffdf3"),w(t,e,s,52,48,4,"#b99a70",2),c(t,"1인",e+26,s+12,10,"#c62b22",800),c(t,"상차림",e+26,s+26,10,"#2b3138",800),c(t,"복국 13,000",e+26,s+38,7,"#6b5238",700)}function He(t,e,s){$(t,e,s+2,14,4,.12),t.strokeStyle="#8b6a44",t.lineWidth=3,t.beginPath(),t.moveTo(e,s),t.lineTo(e,s-60),t.stroke(),t.beginPath(),t.moveTo(e,s-54),t.lineTo(e-14,s-46),t.moveTo(e,s-54),t.lineTo(e+14,s-46),t.stroke(),f(t,e-18,s-44,16,30,4,"#3c4f80")}function je(){const t=[];return t.push({y:m.hoshi.y+m.hoshi.h+26,draw:(e,s)=>V(e,m.hoshi,s,!1)}),t.push({y:m.claude.y+m.claude.h+26,draw:(e,s)=>V(e,m.claude,s,!1)}),t.push({y:m.gemini.y+m.gemini.h+26,draw:(e,s)=>V(e,m.gemini,s,!1)}),t.push({y:m.gpt.y+m.gpt.h+26,draw:(e,s)=>V(e,m.gpt,s,!1)}),t.push({y:O.y+O.h+26,draw:(e,s)=>V(e,O,s,!0)}),t.push({y:566,draw:e=>Oe(e,1204,566)}),t.push({y:706,draw:e=>Re(e,1140,662)}),t.push({y:660,draw:e=>Be(e,40,556)}),t.push({y:720,draw:e=>xe(e,40,726)}),t.push({y:700,draw:e=>He(e,452,470)}),t.push({y:790,draw:(e,s)=>rt(e,96,784,.95,s)}),t.push({y:790,draw:(e,s)=>rt(e,1240,780,1.05,s)}),t.push({y:790,draw:(e,s)=>rt(e,470,786,.85,s)}),t.push({y:650,draw:e=>We(e,1176,578)}),t.sort((e,s)=>e.y-s.y)}const De=""+new URL("hoshi-CuGfMZSw.png",import.meta.url).href,qe=""+new URL("claude-7RFR16YD.png",import.meta.url).href,Ge=""+new URL("gemini-D_Y0Xyaj.png",import.meta.url).href,_e=""+new URL("gpt-BB5rJ77c.png",import.meta.url).href,ht={hoshi:{url:De,ratio:.8424},claude:{url:qe,ratio:1},gemini:{url:Ge,ratio:.7597},gpt:{url:_e,ratio:.8463}},Ke=152,ut={};for(const t of Object.keys(ht)){const e=new Image;e.src=ht[t].url,e.decoding="async",ut[t]={img:e,ratio:ht[t].ratio,aspect:1}}function Fe(t){const e=ut[t];return!e.img.complete||e.img.naturalWidth===0?null:(e.aspect=e.img.naturalWidth/e.img.naturalHeight,e)}function jt(t){const e=ut[t],s=Ke*e.ratio,o=e.img.naturalWidth?e.img.naturalWidth/e.img.naturalHeight:.45;return{w:s*o,h:s}}const Ue="#f7d9bd",_=(t,e)=>`${t} ${e}px Pretendard, 'Pretendard Variable', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif`;function Y(t,e,s,o,i,a){const n=Math.max(0,Math.min(a,Math.min(o,i)/2));t.beginPath(),t.moveTo(e+n,s),t.arcTo(e+o,s,e+o,s+i,n),t.arcTo(e+o,s+i,e,s+i,n),t.arcTo(e,s+i,e,s,n),t.arcTo(e,s,e+o,s,n),t.closePath()}function Q(t,e,s,o,i,a,n){Y(t,e,s,o,i,a),t.fillStyle=n,t.fill()}function Ye(t,e,s){const o=e*.52,i=t.createRadialGradient(0,1,0,0,1,o);i.addColorStop(0,"rgba(70, 44, 22, 0.32)"),i.addColorStop(.6,"rgba(70, 44, 22, 0.13)"),i.addColorStop(1,"rgba(70, 44, 22, 0)"),t.save(),t.scale(1,s?.3:.34),t.fillStyle=i,t.beginPath(),t.arc(0,1,o,0,Math.PI*2),t.fill(),t.restore()}function At(t,e,s,o){t.font=_(800,11.6);const i=t.measureText(e.name).width;t.font=_(600,7.4);const a=t.measureText(e.role).width,n=Math.max(i,a)+18,l=26,r=-n/2;t.save(),t.shadowColor="rgba(60, 36, 16, 0.24)",t.shadowBlur=9,t.shadowOffsetY=3,Q(t,r,s,n,l,8,"rgba(255, 251, 240, 0.97)"),t.restore(),t.strokeStyle=o?"rgba(214, 160, 40, 0.95)":"rgba(186, 152, 110, 0.6)",t.lineWidth=o?1.8:1,Y(t,r,s,n,l,8),t.stroke(),t.fillStyle=o?"#e0a12f":"rgba(150, 120, 84, 0.85)",t.beginPath(),t.arc(r+7,s+8.2,2.1,0,Math.PI*2),t.fill(),o&&(t.strokeStyle="rgba(224, 161, 47, 0.45)",t.lineWidth=1.2,t.beginPath(),t.arc(r+7,s+8.2,4.2,0,Math.PI*2),t.stroke()),t.textAlign="center",t.textBaseline="middle",t.font=_(800,11.6),t.fillStyle="#3a2a1c",t.fillText(e.name,2,s+9.2),t.font=_(600,7.4),t.fillStyle="#95805f",t.fillText(e.role,2,s+19.4)}function ze(t,e,s){const o=e.split(" "),i=[];let a="";for(const l of o){const r=a?`${a} ${l}`:l;t.measureText(r).width>s&&a?(i.push(a),a=l):a=r}a&&i.push(a);const n=[];for(const l of i){if(t.measureText(l).width<=s){n.push(l);continue}let r="";for(const h of l)t.measureText(r+h).width>s&&r?(n.push(r),r=h):r+=h;r&&n.push(r)}return n}function Xe(t,e,s){t.save(),t.globalAlpha=e.alpha,t.font=_(600,13);const o=196,i=ze(t,e.text,o),a=17,n=10,l=8;let r=0;for(const u of i)r=Math.max(r,t.measureText(u).width);r=Math.min(o,r)+n*2;const h=i.length*a+l*2-2,g=-r/2,d=s-h,p=e.tone==="assign"?"rgba(198, 43, 34, 0.5)":e.tone==="report"?"rgba(224, 161, 47, 0.8)":"rgba(176, 148, 112, 0.45)";t.shadowColor="rgba(60, 36, 16, 0.2)",t.shadowBlur=10,t.shadowOffsetY=3,Q(t,g,d,r,h,9,"rgba(255, 252, 244, 0.98)"),t.shadowColor="transparent",t.fillStyle="rgba(255, 252, 244, 0.98)",t.beginPath(),t.moveTo(-5,d+h-.5),t.lineTo(0,d+h+7),t.lineTo(5,d+h-.5),t.closePath(),t.fill(),t.strokeStyle=p,t.lineWidth=1,Y(t,g,d,r,h,9),t.stroke(),t.fillStyle="#3c2c1e",t.textAlign="left",t.textBaseline="middle",t.font=_(600,13),i.forEach((u,v)=>{t.fillText(u,g+n,d+l+a/2-1+v*a)}),e.tone==="assign"&&(t.fillStyle="#c62b22",t.beginPath(),t.arc(g+r-6,d+6,2.2,0,Math.PI*2),t.fill()),t.restore()}function Je(t,e,s){const o=1+Math.sin(s)*.03,i=86,a=26;t.save(),t.translate(0,e),t.scale(o,o),t.shadowColor="rgba(180, 118, 10, 0.45)",t.shadowBlur=14,t.shadowOffsetY=3,Q(t,-i/2,-a,i,a,13,"#e6a92c"),t.shadowColor="transparent",Q(t,-i/2+1.2,-a+1.2,i-2.4,a-2.4,12,"#ffd977"),t.fillStyle="#6b4a06",t.save(),t.translate(-i/2+16,-a/2),t.beginPath(),t.ellipse(0,2.4,5,4,0,0,Math.PI*2),t.fill(),Y(t,-4.4,-5.6,2.2,8,1.1),t.fill(),Y(t,-1.4,-7.4,2.2,10,1.1),t.fill(),Y(t,1.6,-6.6,2.2,9,1.1),t.fill(),Y(t,4.4,-4.2,2,7,1),t.fill(),t.restore(),t.font=_(800,10.5),t.fillStyle="#5c3f05",t.textAlign="center",t.textBaseline="middle",t.fillText("확인 필요",9,-a/2+.5),t.restore()}function Qe(t,e,s){t.fillStyle="rgba(110, 96, 130, 0.9)",t.textAlign="center";for(let o=0;o<3;o++){const i=(e/1500+o*.33)%1;t.globalAlpha=Math.sin(i*Math.PI)*.85,t.font=_(800,8+o*3.2),t.fillText("z",22+i*10+o*2,s-i*20+o*7)}t.globalAlpha=1}function Ve(t,e,s){t.save(),t.translate(e,s),t.rotate(.12),Q(t,0,0,21,27,2,"#fffdf7"),t.strokeStyle="#d8cbb6",t.lineWidth=.8,t.strokeRect(.4,.4,20.2,26.2),t.fillStyle="rgba(120, 140, 170, 0.6)";for(let o=0;o<5;o++)t.fillRect(3,4+o*4,14-o%2*4,1.2);t.fillStyle="#c62b22",t.fillRect(3,24,8,1.6),t.restore()}function Ze(t,e){Q(t,14,e,10,10,2,"#fffdf7"),t.strokeStyle="#c99a6b",t.lineWidth=1.3,t.beginPath(),t.arc(24.5,e+5,2.8,-Math.PI/2,Math.PI/2),t.stroke()}function Et(t,e,s,o="all"){if(o==="overlay"){ts(t,e,s);return}const{w:i,h:a}=jt(e.def.id),n=Fe(e.def.id),l=e.seated,r=e.pose==="walk",h=r?Math.abs(Math.sin(e.walkPhase))*2.6:e.pose==="cheer"?Math.abs(Math.sin(s/220))*4.2:Math.sin(s/1200+e.def.home.x)*.7,g=r?Math.sin(e.walkPhase*.5)*.022:Math.sin(s/1700+e.def.home.y)*.006;if(Ye(t,i,l),e.showHand){const d=t.createRadialGradient(0,-a*.6,4,0,-a*.6,a*.62);d.addColorStop(0,"rgba(255, 210, 100, 0.3)"),d.addColorStop(1,"rgba(255, 210, 100, 0)"),t.fillStyle=d,t.beginPath(),t.arc(0,-a*.6,a*.62,0,Math.PI*2),t.fill()}if(t.save(),t.translate(0,-h+(l?5:0)),t.rotate(g+(e.pose==="bow"?.08:0)),t.scale(e.facing,1),l&&t.scale(1,.9),n?(t.imageSmoothingEnabled=!0,t.imageSmoothingQuality="high",t.drawImage(n.img,-i/2,-a,i,a)):(t.fillStyle="rgba(96, 74, 52, 0.18)",t.beginPath(),t.ellipse(0,-a*.5,i*.34,a*.46,0,0,Math.PI*2),t.fill()),e.carryTray){const d=-a*.42+Math.sin(s/420)*.7;t.save(),t.translate(0,d),t.rotate(-.03),Ht(t,0,0,.58,s,!0),t.restore(),t.fillStyle=Ue,t.beginPath(),t.arc(-i*.43,d-1,4,0,Math.PI*2),t.arc(i*.43,d-1,4,0,Math.PI*2),t.fill()}else e.pose==="coffee"&&e.def.id!=="gpt"&&Ze(t,-a*.44);e.pose==="present"&&Ve(t,i*.36,-a*.52),t.restore()}function ts(t,e,s){const{h:o}=jt(e.def.id),i=-o*(e.seated?.9:1)-(e.seated?10:16);if(e.showHand?(Je(t,i-8,e.handPulse),At(t,e.def,i,!0)):At(t,e.def,i,!1),e.pose==="rest"&&Qe(t,s,i-22),e.pose==="think"){t.fillStyle="rgba(120, 108, 140, 0.8)";for(let a=0;a<3;a++){const n=(s/900+a*.25)%1;t.globalAlpha=Math.sin(n*Math.PI)*.8,t.beginPath(),t.arc(22+a*5,i-12-n*8,1.8,0,Math.PI*2),t.fill()}t.globalAlpha=1}e.bubble&&Xe(t,e.bubble,(e.showHand?i-46:i-6)-(e.bubbleLift??0))}const $t=["#e8b34a","#2f5bd0","#12a594","#d97757","#7c6bb0","#5f9b76","#ffd977"],Lt={x:566,y:714},W=[120,430,640,830,1170],pt=[314,470,700,772];function es(t){const e=Math.floor(t/W.length),s=t%W.length;return{x:W[s],y:pt[e]}}const J=W.length*pt.length,H=Array.from({length:J},(t,e)=>es(e));function Dt(t){const e=t%W.length,s=Math.floor(t/W.length),o=[];return e>0&&o.push(t-1),e<W.length-1&&o.push(t+1),s>0&&o.push(t-W.length),s<pt.length-1&&o.push(t+W.length),o}const st=[];for(let t=0;t<J;t++){const e=new Array(J).fill(1/0),s=new Array(J).fill(-1);e[t]=0;const o=[t];for(;o.length;){const i=o.shift();for(const a of Dt(i))e[a]===1/0&&(e[a]=e[i]+Math.hypot(H[a].x-H[i].x,H[a].y-H[i].y),s[a]=i,o.push(a))}st.push(e)}function ss(t,e){if(t===e)return[t];const s=[t];let o=t,i=0;for(;o!==e&&i++<40;){let a=-1,n=1/0;for(const l of Dt(o))st[l][e]+.001<n&&(n=st[l][e],a=l);if(a<0)break;s.push(a),o=a}return s}function is(t,e){let s=1/0,o=[];for(let i=0;i<J;i++){const a=Math.hypot(H[i].x-t.x,H[i].y-t.y);if(!(a>s))for(let n=0;n<J;n++){const l=Math.hypot(H[n].x-e.x,H[n].y-e.y),r=a+st[i][n]+l;r<s&&(s=r,o=ss(i,n))}}return o.map(i=>H[i])}let os=0;const Ot=()=>`d${Date.now().toString(36)}${(os++).toString(36)}`;class as{constructor(e,s){b(this,"canvas");b(this,"ctx");b(this,"hooks");b(this,"world");b(this,"agents");b(this,"dpr",1);b(this,"cssW",0);b(this,"cssH",0);b(this,"scale",1);b(this,"cx",U/2);b(this,"cy",B/2);b(this,"offsetX",0);b(this,"offsetY",0);b(this,"following",!1);b(this,"focus","hoshi");b(this,"last",0);b(this,"timers",[]);b(this,"busy",!1);b(this,"lounging",!1);b(this,"sceneFocus",null);b(this,"loungeTimer",0);b(this,"ambientTimer",0);b(this,"motes",[]);b(this,"confetti",[]);b(this,"trays",[]);b(this,"reviewResolve",null);b(this,"dragState",null);b(this,"currentDeliverable",null);b(this,"skipClaude",!1);b(this,"manualPan",!1);b(this,"loop",e=>{const s=Math.min(.05,(e-this.last)/1e3);this.last=e,this.update(s,e),this.render(e),requestAnimationFrame(this.loop)});this.canvas=e,this.hooks=s;const o=e.getContext("2d",{alpha:!0});if(!o)throw new Error("canvas 2d context unavailable");this.ctx=o,this.world=je(),this.agents={};const i={hoshi:{x:253,y:482},gemini:{x:253,y:742},gpt:{x:953,y:742},claude:{x:953,y:482}};Object.keys(I).forEach(a=>{this.agents[a]={id:a,pos:{...i[a]},facing:a==="hoshi"?1:a==="claude"?-1:1,pose:"idle",path:[],speed:192,walkPhase:0,bubble:null,showHand:!1,seated:!1,carryTray:!1,statusText:a==="hoshi"?"대표님 주문 대기 중":"대기 중 · 식탁",statusState:"idle",onArrive:null,idlePose:"idle"}}),this.motes=Array.from({length:26},(a,n)=>({x:40+Math.random()*(U-80),y:140+Math.random()*(B-220),r:.7+Math.random()*1.6,sp:4+Math.random()*10,ph:n*1.7})),this.resize(),this.bindInput(),this.last=performance.now(),requestAnimationFrame(this.loop),this.greet()}greet(){this.hooks.onStatus("hoshi","대표님 주문 대기 중","idle"),window.setTimeout(()=>{this.busy||this.say("hoshi","대표님, 오늘은 어떤 주문부터 시작할까요?","normal",4600)},1400),this.loungeTimer=performance.now()+26e3}resize(){const e=this.canvas.getBoundingClientRect();this.cssW=e.width,this.cssH=e.height,this.dpr=Math.min(window.devicePixelRatio||1,2.5),this.canvas.width=Math.round(this.cssW*this.dpr),this.canvas.height=Math.round(this.cssH*this.dpr),this.updateCamera(0,!0)}layout(){const e=window.innerWidth<900,s=e?116:86,o=e?158:134,i=e?8:330;return{x:e?6:10,y:s,w:Math.max(200,this.cssW-(e?12:i+10)),h:Math.max(200,this.cssH-s-o),mobile:e}}updateCamera(e,s=!1){const o=this.layout(),i=o.w/U,a=o.h/B;if(o.mobile){const r=Math.max(.58,Math.min(.98,o.h/B*1.2));this.scale=s?r:this.scale+(r-this.scale)*.2,this.following=!this.manualPan;const h=this.agents[this.focus],g=o.w/this.scale,d=o.h/this.scale,p=Math.max(g/2-20,Math.min(U-g/2+20,h.pos.x)),u=Math.max(d/2,Math.min(B-d/2,h.pos.y-40)),v=s?1:Math.min(1,e*4);this.cx+=(p-this.cx)*v,this.cy+=(u-this.cy)*v}else{const r=Math.min(1.18,Math.min(i,a));this.scale=s?r:this.scale+(r-this.scale)*.2,this.following=!1,this.cx=U/2,this.cy=B/2}const n=o.w/this.scale,l=o.h/this.scale;if(this.cx=Math.min(U-n/2,Math.max(n/2,this.cx)),this.cy=Math.min(B-l/2,Math.max(l/2,this.cy)),this.offsetX=o.x+o.w/2-this.cx*this.scale,this.offsetY=o.y+o.h/2-this.cy*this.scale,!o.mobile){const r=B*this.scale;this.offsetY=o.y+(o.h-r)/2-4,this.offsetY<o.y-2&&(this.offsetY=o.y)}}bindInput(){const e=(o,i)=>({x:(o-this.offsetX)/this.scale,y:(i-this.offsetY)/this.scale});this.canvas.addEventListener("pointerdown",o=>{try{this.canvas.setPointerCapture(o.pointerId)}catch{}this.dragState={x:o.clientX,y:o.clientY,cx:this.cx,cy:this.cy,moved:!1}}),this.canvas.addEventListener("pointermove",o=>{const i=this.dragState;if(!i)return;const a=o.clientX-i.x,n=o.clientY-i.y;Math.abs(a)+Math.abs(n)>7&&this.layout().mobile&&(i.moved=!0,this.manualPan=!0,this.cx=i.cx-a/this.scale,this.cy=i.cy-n/this.scale,this.hooks.onCamera(!0))});const s=o=>{const i=this.dragState;if(this.dragState=null,!i||i.moved)return;const a=e(o.clientX,o.clientY);this.hitTest(a)};this.canvas.addEventListener("pointerup",s),this.canvas.addEventListener("pointercancel",()=>{this.dragState=null}),window.addEventListener("resize",()=>this.resize())}recenter(){this.manualPan=!1,this.hooks.onCamera(!1)}hitTest(e){let s=null,o=1/0;for(const i of Object.keys(this.agents)){const a=this.agents[i],n=window.innerWidth<900?56:42,l=a.pos.y-(window.innerWidth<900?190:172);if(e.x>a.pos.x-n&&e.x<a.pos.x+n&&e.y>l&&e.y<a.pos.y+14){const r=Math.hypot(e.x-a.pos.x,(e.y-(a.pos.y-64))*1.1)-(a.showHand?26:0);r<o&&(o=r,s=a)}}s&&(s.showHand&&this.currentDeliverable?this.hooks.onDeliverable(this.currentDeliverable,!0):this.say(s.id,this.clickLine(s),"normal",2400))}clickLine(e){return e.statusState==="rest"?"잠깐 쉬는 중이에요 ☕":e.statusState==="work"?`${e.statusText}… 집중하고 있어요`:e.id==="hoshi"?"대표님, 아래에 주문만 내려주세요!":"대기 중이에요. 주문 주시면 뚝배기 바로 올릴게요."}update(e,s){if(this.timers.length){const o=this.timers.filter(i=>i.at<=s);o.length&&(this.timers=this.timers.filter(i=>i.at>s),o.forEach(i=>i.res()))}for(const o of Object.keys(this.agents)){const i=this.agents[o];if(i.path.length){const a=i.path[0],n=a.x-i.pos.x,l=a.y-i.pos.y,r=Math.hypot(n,l),h=i.speed*e;if(r<=h+.5){if(i.pos={...a},i.path.shift(),!i.path.length){i.pose=i.idlePose,i.walkPhase=0;const g=i.onArrive;i.onArrive=null,g?.()}}else i.pos.x+=n/r*h,i.pos.y+=l/r*h,i.pose="walk",i.walkPhase+=e*9,Math.abs(n)>.5&&(i.facing=n>0?1:-1)}i.bubble&&s>i.bubble.until&&(i.bubble=null)}if(this.following&&(this.focus=this.sceneFocus??(this.busy||this.lounging?this.pickFocus():"hoshi")),this.updateCamera(e),this.confetti.length){this.confetti=this.confetti.filter(o=>o.life>0);for(const o of this.confetti)o.life-=e,o.vy+=780*e,o.vx*=1-.7*e,o.x+=o.vx*e,o.y+=o.vy*e,o.rot+=o.vr*e}if(!this.busy&&!this.lounging&&this.loungeTimer&&s>this.loungeTimer&&(this.loungeTimer=0,this.loungeRoutine()),!this.busy&&s>this.ambientTimer){this.ambientTimer=s+26e3+Math.random()*16e3;const o=["gemini","gpt","claude"],i=this.agents[o[Math.floor(Math.random()*o.length)]];if(!i.bubble&&i.pose!=="rest"){const a=["화면 정리하는 중이에요.","자료 하나 더 찾아볼게요.","다음 지시 기다릴게요!","커피 한 모금 하고 올게요."];this.say(i.id,a[Math.floor(Math.random()*a.length)],"normal",2600)}}}bubbleLiftFor(e){let s=!1;for(const o of Object.keys(this.agents)){if(o===e.id)continue;const i=this.agents[o];if(Math.abs(i.pos.x-e.pos.x)<76&&Math.abs(i.pos.y-e.pos.y)<30){s=!0;break}}return s?26:0}pickFocus(){const e=Object.keys(this.agents).find(o=>this.agents[o].pose==="walk");if(e)return e;if(this.currentDeliverable){const o=this.agents[this.currentDeliverable.author];if(o.showHand)return o.id}return Object.keys(this.agents).find(o=>this.agents[o].pose==="type")??"hoshi"}render(e){const s=this.ctx;s.setTransform(this.dpr,0,0,this.dpr,0,0),s.clearRect(0,0,this.cssW,this.cssH),s.save(),s.translate(this.offsetX,this.offsetY),s.scale(this.scale,this.scale),he(s,e),s.fillStyle="rgba(255, 244, 214, 0.5)";for(const a of this.motes){const n=a.x+Math.sin(e/5200+a.ph)*12,l=a.y-e/1e3*a.sp%90;s.globalAlpha=.22+Math.sin(e/900+a.ph)*.12,s.beginPath(),s.arc(n,l,a.r,0,Math.PI*2),s.fill()}s.globalAlpha=1;const o=[],i=this.world.map(a=>({y:a.y,draw:()=>a.draw(s,e)}));for(const a of this.trays)i.push({y:a.sort,draw:()=>Ht(s,a.x,a.y,1,e,!0)});for(const a of Object.keys(this.agents)){const n=this.agents[a],l={def:I[n.id],facing:n.facing,pose:n.pose,walkPhase:n.walkPhase,carryTray:n.carryTray,bubble:n.bubble?{text:n.bubble.text,tone:n.bubble.tone,alpha:Math.min(1,Math.min((e-n.bubble.shownAt)/180,(n.bubble.until-e)/420))}:null,showHand:n.showHand,handPulse:e/320,seated:n.seated,bubbleLift:this.bubbleLiftFor(n)};i.push({y:n.pos.y+(n.seated?2:0),draw:()=>{s.save(),s.translate(n.pos.x,n.pos.y),Et(s,l,e,"body"),s.restore()}}),o.push({a:n,view:l})}i.sort((a,n)=>a.y-n.y);for(const a of i)a.draw();o.sort((a,n)=>a.a.pos.y-n.a.pos.y);for(const{a,view:n}of o)s.save(),s.translate(a.pos.x,a.pos.y),Et(s,n,e,"overlay"),s.restore();for(const a of this.confetti)s.save(),s.translate(a.x,a.y),s.rotate(a.rot),s.globalAlpha=Math.max(0,Math.min(1,a.life*1.4)),s.fillStyle=a.color,s.fillRect(-a.size/2,-a.size/3,a.size,a.size*.66),s.restore();s.globalAlpha=1,s.restore()}wait(e){return new Promise(s=>{this.timers.push({at:performance.now()+e,res:s})})}setPose(e,s,o=!1){const i=this.agents[e];i.pose=s,i.seated=o,i.idlePose=s}say(e,s,o="normal",i=2600){const a=performance.now(),n=this.agents[e];n.bubble={text:s,tone:o,shownAt:a,until:a+i}}setStatus(e,s,o){const i=this.agents[e];i.statusText=s,i.statusState=o,this.hooks.onStatus(e,s,o)}log(e,s,o=!1){this.hooks.onLog(e,s,o)}pathTo(e,s,o){const i=o??s,a=is(e,i);return a.push(i),o&&a.push(s),this.dedupe([{...e},...a])}dedupe(e){const s=[];for(const o of e){const i=s[s.length-1];(!i||Math.hypot(i.x-o.x,i.y-o.y)>2)&&s.push({...o})}return s.length&&s.shift(),s}go(e,s,o){const i=this.agents[e];return!i.path.length&&Math.hypot(s.x-i.pos.x,s.y-i.pos.y)<30?(i.pose=i.idlePose,Promise.resolve()):(i.seated=!1,i.path=this.pathTo(i.pos,s,o),i.facing=i.path[0]&&i.path[0].x<i.pos.x?-1:1,new Promise(a=>{if(!i.path.length){a();return}i.onArrive=a}))}standNear(e){const s=m[e].seat;return{x:s.x+(s.x<640?96:-96),y:s.y-6}}serveTray(e,s,o){this.trays=this.trays.filter(i=>i.owner!==e),this.trays.push({owner:e,x:o.x,y:o.y,sort:s.y+s.h+30})}removeTrayOf(e){this.trays=this.trays.filter(s=>s.owner!==e)}clearTrays(){this.trays=[]}async dispatchTask(e,s,o){if(this.busy){this.hooks.onToast("이미 주문이 들어와 있어요","warn");return}this.busy=!0,this.hooks.onBusy(!0),this.lounging=!1,this.loungeTimer=0,this.currentDeliverable=null,this.clearTrays(),Object.keys(this.agents).forEach(g=>{this.agents[g].showHand=!1,this.agents[g].carryTray=!1}),this.hooks.onTaskState("running",e.label),this.setStatus("hoshi","주문 접수 · 주방 지시","work"),this.log("hoshi",`주문 접수 — ${e.label}`,!0);const i=this.skipClaude?["claude"]:[],a=i.length?e.steps.filter(g=>g.agent!=="claude"):e.steps;i.length&&this.log("system","클로드 제외 모드 — 제미나이·챗지피티 결과로 진행합니다",!0),this.say("hoshi",e.intro,"assign",3400),await this.wait(500);const n=a[0];this.focus="hoshi",this.sceneFocus="hoshi",await this.go("hoshi",F.pass),this.setPose("hoshi","talk"),this.say("hoshi",n.assign,"assign",3400),this.setStatus(n.agent,"주문 확인 중","work"),this.log("hoshi",`${I[n.agent].name}에게 ${n.workLabel} 지시`),await this.wait(900),this.say(n.agent,"네, 뚝배기부터 받아 올릴게요!","normal",1700),this.go("hoshi",F.host).then(()=>this.setPose("hoshi","idle")),this.setStatus("hoshi","홀 살피는 중","work");for(const g of["gemini","gpt","claude"])!a.some(d=>d.agent===g)&&this.agents[g].statusState==="rest"&&this.go(g,m[g].seat).then(()=>this.setPose(g,"idle"));this.syncClaudeStatus();for(let g=0;g<a.length;g++){const d=a[g];this.focus=d.agent,this.sceneFocus=d.agent;const p=m[d.agent],u=d.seat??p.seat,v=d.seat?O:p,y=d.seat?{x:d.seat.x+96,y:O.y+52}:p.tray;if(this.setStatus(d.agent,"주방에서 상 받는 중","work"),this.log(d.agent,d.seat?"연회석 상 받으러 주방으로":"1인 상차림 받으러 주방으로"),await this.go(d.agent,F.pass),this.setPose(d.agent,"present"),g===0&&this.say(d.agent,"뚝배기 나왔습니다~","normal",1500),await this.wait(620),this.agents[d.agent].carryTray=!0,this.setStatus(d.agent,`${d.workLabel} 준비 중`,"work"),await this.go(d.agent,u),this.agents[d.agent].carryTray=!1,this.setPose(d.agent,"cook"),this.serveTray(d.agent,v,y),this.setStatus(d.agent,d.workLabel,"work"),this.log(d.agent,d.log),this.hooks.onToast(`${I[d.agent].name} · ${d.workLabel}`,"info"),await this.wait(d.workMs+400),this.setPose(d.agent,"talk"),this.say(d.agent,d.done,"normal",2700),this.setStatus(d.agent,"한 상 완성 · 인계 준비","idle"),await this.wait(1150),g<a.length-1){const k=a[g+1];await this.go(d.agent,this.standNear(k.agent)),this.setPose(d.agent,"talk");const T=this.agents[d.agent],R=this.agents[k.agent];T.facing=R.pos.x>=T.pos.x?1:-1,R.facing=T.pos.x>=R.pos.x?1:-1,this.setPose(k.agent,"listen"),this.say(d.agent,"한 상 나왔습니다, 이어서 부탁해요","normal",3200),this.setStatus(k.agent,"인계 받는 중","work"),this.log(d.agent,`${I[k.agent].name}에게 작업 인계`),await this.wait(1500),this.say(k.agent,"확인! 바로 올릴게요","normal",1700),await this.wait(1200),this.setPose(d.agent,"idle"),this.go(d.agent,m[d.agent].seat).then(()=>{this.setPose(d.agent,"idle"),this.setStatus(d.agent,"한 상 완성 · 식탁","idle")})}}const l=a[a.length-1];this.focus=l.agent,this.sceneFocus=l.agent,this.setStatus(l.agent,"완성된 상 연회석으로 옮기는 중","work"),l.seat?(this.removeTrayOf(l.agent),this.agents[l.agent].carryTray=!0):(await this.go(l.agent,m[l.agent].seat),this.removeTrayOf(l.agent),this.agents[l.agent].carryTray=!0,await this.wait(320)),await this.go(l.agent,Lt),this.agents[l.agent].carryTray=!1,this.serveTray(l.agent,O,O.tray),this.setPose(l.agent,"talk"),this.say(l.agent,"대장님, 결과물 나왔습니다.","report",2400),await this.wait(1e3);let r;if(s){this.setStatus(l.agent,"실제 CLI 결과 기다리는 중","work"),this.log("system","로컬 브릿지에서 실제 CLI 실행 결과를 기다리는 중…");try{r=await s}catch{this.hooks.onToast("브릿지 응답이 없어 데모 결과로 대체했어요","warn"),this.log("system","브릿지 응답 실패 — 데모 결과로 대체"),r=St(e,l.agent,Ot())}}else r=St(e,l.agent,Ot());i.length&&!(e.kind||"").startsWith("kanji")&&(r.body=ne(a.map(g=>g.agent))+r.body),this.currentDeliverable=r,this.raiseHand(l.agent,r);let h=!1;for(;!h;){const g=await this.awaitReview();if(g==="approve"){h=!0;break}const d=g.revise;if(this.log("system",`수정 지시 — ${d}`,!0),this.agents[l.agent].showHand=!1,this.currentDeliverable=r,this.hooks.onTaskState("running","수정 반영 중"),this.setStatus("hoshi","수정 지시 전달 중","work"),this.say(l.agent,"네, 바로 한 상 더 올릴게요!","assign",2400),await this.go(l.agent,m[l.agent].seat),this.setPose(l.agent,"cook"),this.setStatus(l.agent,"수정 반영 중","work"),await this.wait(2600),o)try{r=await o(d,r)}catch{this.hooks.onToast("수정 실행에 실패해 데모 방식으로 반영했어요","warn"),r=wt(r,d)}else r=wt(r,d);this.currentDeliverable=r,this.setPose(l.agent,"talk"),this.removeTrayOf(l.agent),this.agents[l.agent].carryTray=!0,await this.go(l.agent,Lt),this.agents[l.agent].carryTray=!1,this.serveTray(l.agent,O,O.tray),await this.wait(500),this.raiseHand(l.agent,r),this.hooks.onDeliverable(r,!0)}this.agents[l.agent].showHand=!1,this.spawnConfetti(this.agents[l.agent].pos),this.log("hoshi","대표님 승인 완료 — 결과물 저장 준비 완료",!0),this.setStatus(l.agent,"승인 완료 · 저장 준비","idle"),this.hooks.onTaskState("done",e.label),this.hooks.onToast("승인 완료! 결과물을 저장할 준비가 됐어요","good"),this.setStatus("hoshi","승인 완료 · 보고 정리","idle"),this.setPose(l.agent,"cheer"),this.say("hoshi","고생하셨습니다! 다음 주문 기다릴게요.","report",3600),this.say(l.agent,"감사합니다! 또 불러주세요.","normal",3e3),await this.wait(2200),this.setPose(l.agent,"idle"),this.setStatus("hoshi","대표님 주문 대기 중","idle");for(const g of["gemini","gpt","claude"])this.setStatus(g,"대기 중 · 식탁","idle"),this.go(g,m[g].seat).then(()=>this.setPose(g,"idle"));this.syncClaudeStatus(),this.clearTrays(),this.go("hoshi",m.hoshi.seat).then(()=>this.setPose("hoshi","idle")),this.busy=!1,this.sceneFocus=null,this.hooks.onBusy(!1),this.loungeTimer=performance.now()+12e3}raiseHand(e,s){this.agents[e].showHand=!0,this.setPose(e,"present"),this.setStatus("hoshi","대표님 결재 대기 중","review"),this.setStatus(e,"확인 필요 · 결과물 도착","review"),this.hooks.onTaskState("review",s.title),this.log(e,`결과물 도착 — ${s.title} (v${s.version})`,!0),this.hooks.onDeliverable(s,!1)}awaitReview(){return new Promise(e=>{this.reviewResolve=e})}approveReview(){const e=this.reviewResolve;this.reviewResolve=null,e?.("approve")}reviseReview(e){const s=this.reviewResolve;this.reviewResolve=null,s?.({revise:e})}async loungeRoutine(){this.busy||this.lounging||(this.lounging=!0,this.log("hoshi","잠깐 쉬는 시간 — 다들 연회석에 앉아요"),this.setStatus("gemini","연회석으로 이동","rest"),this.setStatus("gpt","아이스 아메리카노 타러 이동","rest"),this.setStatus("claude","연회석으로 이동","rest"),await Promise.all([this.go("gemini",F.banquet[1]).then(()=>{this.agents.gemini.facing=-1,this.setPose("gemini","rest",!0),this.say("gemini","잠깐 눈 붙이고 올게요…","normal",3200),this.setStatus("gemini","연회석에서 쉬는 중","rest")}),this.go("gpt",F.banquet[0]).then(()=>{this.agents.gpt.facing=1,this.setPose("gpt","coffee",!0),this.say("gpt","아아 한 잔 하고 올게요.","normal",2800),this.setStatus("gpt","아이스 아메리카노 타는 중","rest")}),this.go("claude",F.banquet[3]).then(()=>{this.agents.claude.facing=-1,this.setPose("claude","rest",!0),this.say("claude","국물 냄새가 좋네요…","normal",3e3),this.setStatus("claude","연회석에서 쉬는 중","rest")}),this.go("hoshi",F.banquet[2]).then(()=>{this.agents.hoshi.facing=1,this.setPose("hoshi","rest",!0),this.setStatus("hoshi","연회석에서 한숨 돌리는 중","rest")})]),this.lounging=!1,this.loungeTimer=0,this.sceneFocus=null)}spawnConfetti(e){for(let s=0;s<64;s++){const o=-Math.PI/2+(Math.random()-.5)*2.4,i=90+Math.random()*230;this.confetti.push({x:e.x+(Math.random()-.5)*20,y:e.y-60,vx:Math.cos(o)*i,vy:Math.sin(o)*i,rot:Math.random()*Math.PI,vr:(Math.random()-.5)*12,color:$t[Math.floor(Math.random()*$t.length)],life:1.6+Math.random()*1.2,size:4+Math.random()*5})}}get isBusy(){return this.busy}get camera(){return{x:this.offsetX,y:this.offsetY,scale:this.scale}}setSkipClaude(e){this.skipClaude=e,this.syncClaudeStatus()}get claudeSkipped(){return this.skipClaude}syncClaudeStatus(){if(this.claudeSkipped){this.setStatus("claude","클로드 제외 중 · 한도 초과 대응","idle");const e=this.agents.claude;e.idlePose="idle",e.pose="idle"}else this.busy||this.setStatus("claude","대기 중 · 식탁","idle")}get deliverable(){return this.currentDeliverable}screenPosOf(e){const s=this.agents[e];return{x:this.offsetX+s.pos.x*this.scale,y:this.offsetY+(s.pos.y-60)*this.scale}}getAgentStatus(e){const s=this.agents[e];return{text:s.statusText,state:s.statusState}}hasHand(e){return this.agents[e].showHand}openReview(){return this.currentDeliverable?(this.hooks.onDeliverable(this.currentDeliverable,!0),!0):!1}get awaitingReview(){return this.reviewResolve!==null}dispatchPrompt(e,s){const o=Bt(e);this.dispatchTask(o,s)}zoneOf(e){return I[e].zone}debugSnapshot(){return{busy:this.busy,deliverable:this.currentDeliverable,agents:Object.keys(this.agents).map(e=>({id:e,x:Math.round(this.agents[e].pos.x),y:Math.round(this.agents[e].pos.y),pose:this.agents[e].pose,hand:this.agents[e].showHand,bubble:this.agents[e].bubble?.text??null})),zones:Object.values(le).map(e=>e.id)}}}const P={check:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>',pencil:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16v4zM14.5 5.5l4 4"/></svg>',close:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',spark:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 6.3L20.5 11l-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-1.7L12 3z"/></svg>',save:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h11l3 3v13H5zM8 4v6h8V4M8 20v-6h8v6"/></svg>',link:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1.5 1.5M14 11a4 4 0 00-5.7 0l-3 3A4 4 0 0011 19.7l1.5-1.5"/></svg>',copy:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 00-2 2v9"/></svg>'};function E(t){return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function G(t){let e=E(t);return e=e.replace(/`([^`]+)`/g,"<code>$1</code>"),e=e.replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>"),e=e.replace(/(^|[\s(])\*([^*\n]+)\*/g,"$1<em>$2</em>"),e}function ns(t){const e=t.replace(/\r/g,"").split(`
`),s=[];let o=null,i=null,a=[];const n=()=>{o&&(s.push(`</${o}>`),o=null)},l=()=>{if(!a.length)return;const h=a.filter(g=>!/^\|?[\s:|-]+\|?$/.test(g)).map(g=>g.replace(/^\|/,"").replace(/\|$/,"").split("|").map(d=>d.trim()));if(h.length){const g=h.shift();s.push('<div class="doc-table-wrap"><table class="doc-table"><thead><tr>'),g.forEach(d=>s.push(`<th>${G(d)}</th>`)),s.push("</tr></thead><tbody>"),h.forEach(d=>{s.push("<tr>"),d.forEach(p=>s.push(`<td>${G(p)}</td>`)),s.push("</tr>")}),s.push("</tbody></table></div>")}a=[]},r=()=>{n(),l()};for(const h of e){const g=h.trimEnd();if(i!==null){g.trim().startsWith("```")?(s.push(`<pre><code>${E(i.join(`
`))}</code></pre>`),i=null):i.push(h);continue}if(/^\s*```/.test(g)){r(),i=[];continue}if(g.trim().startsWith("|")){n(),a.push(g.trim());continue}else l();if(!g.trim()){n();continue}const d=/^(#{1,4})\s+(.*)$/.exec(g);if(d){n();const y=Math.min(4,d[1].length+1);s.push(`<h${y}>${G(d[2])}</h${y}>`);continue}if(/^---+$/.test(g.trim())){n(),s.push("<hr />");continue}if(g.startsWith(">")){n(),s.push(`<blockquote>${G(g.replace(/^>\s?/,""))}</blockquote>`);continue}const p=/^\s*(\d+)\.\s+(.*)$/.exec(g);if(p){o!=="ol"&&(n(),s.push("<ol>"),o="ol"),s.push(`<li>${G(p[2])}</li>`);continue}const u=/^\s*-\s+\[( |x|X)\]\s+(.*)$/.exec(g);if(u){o!=="ul"&&(n(),s.push('<ul class="doc-check">'),o="ul"),s.push(`<li><span class="tick">${u[1].trim()?"✓":""}</span>${G(u[2])}</li>`);continue}const v=/^\s*[-•]\s+(.*)$/.exec(g);if(v){o!=="ul"&&(n(),s.push("<ul>"),o="ul"),s.push(`<li>${G(v[1])}</li>`);continue}n(),s.push(`<p>${G(g)}</p>`)}return i!==null&&s.push(`<pre><code>${E(i.join(`
`))}</code></pre>`),r(),s.join(`
`)}const qt="ai-office.skipClaude";function ls(){try{return localStorage.getItem(qt)==="1"}catch{return!1}}class rs{constructor(e){b(this,"engine",null);b(this,"bridge");b(this,"logs",[]);b(this,"taskLabel","");b(this,"isBusy",!1);b(this,"skipClaude",ls());b(this,"modal",null);b(this,"logSeq",0);b(this,"unread",0);b(this,"progressAgent",null);b(this,"progressRows",[]);b(this,"el",{teamList:document.getElementById("teamList"),taskState:document.getElementById("taskState"),logFeed:document.getElementById("logFeed"),logFeedMobile:document.getElementById("logFeedMobile"),presetRow:document.getElementById("presetRow"),cmdForm:document.getElementById("cmdForm"),cmdInput:document.getElementById("cmdInput"),cmdSubmit:document.getElementById("cmdSubmit"),modeBtn:document.getElementById("modeBtn"),helpBtn:document.getElementById("helpBtn"),modalRoot:document.getElementById("modalRoot"),toastRoot:document.getElementById("toastRoot"),logToggle:document.getElementById("logToggle"),logBadge:document.getElementById("logBadge"),logSheet:document.getElementById("logSheet"),logSheetClose:document.getElementById("logSheetClose"),logClear:document.getElementById("logClear"),recenterBtn:document.getElementById("recenterBtn"),dock:document.getElementById("dock"),skipClaudeBtn:document.getElementById("skipClaudeBtn")});this.bridge=e,this.buildTeam(),this.buildPresets(),this.bind(),this.renderMode(),this.paintSkip();for(const s of[this.el.logFeed,this.el.logFeedMobile])s.innerHTML='<li class="log-empty">아직 기록이 없어요. 지시를 내려보세요.</li>'}attach(e){this.engine=e,e.setSkipClaude(this.skipClaude)}buildTeam(){this.el.teamList.innerHTML=vt.map(e=>{const s=I[e];return`<li class="team-item" data-agent="${e}" role="button" tabindex="0" aria-label="${s.name} 상태">
        <span class="avatar" style="--c1:${s.color};--c2:${s.color2}">${s.short}</span>
        <div class="team-meta">
          <div class="team-name">${s.name} <em>${s.role}</em></div>
          <div class="team-status">${e==="hoshi"?"대표님 주문 대기 중":"대기 중 · 식탁"}</div>
        </div>
        <span class="team-ping"></span>
      </li>`}).join(""),this.el.teamList.querySelectorAll(".team-item").forEach(e=>{const s=()=>{const o=e.dataset.agent;o&&this.engine?.hasHand(o)&&this.engine.openReview()};e.addEventListener("click",s),e.addEventListener("keydown",o=>{(o.key==="Enter"||o.key===" ")&&(o.preventDefault(),s())})})}buildPresets(){this.el.presetRow.innerHTML=kt.map((e,s)=>`<button class="preset-chip" type="button" data-preset="${e.id}"><span class="num">${s+1}</span>${e.chip}</button>`).join(""),this.el.presetRow.querySelectorAll(".preset-chip").forEach(e=>{e.addEventListener("click",()=>{const s=kt.find(i=>i.id===e.dataset.preset);if(!s)return;const o=dt[s.id];o&&this.startTask(o)})})}bind(){this.el.cmdForm.addEventListener("submit",e=>{e.preventDefault();const s=this.el.cmdInput.value.trim();if(!s){this.el.cmdInput.focus();return}this.el.cmdInput.value="",this.startTask(Bt(s))}),this.el.modeBtn.addEventListener("click",()=>this.openBridgeModal()),this.el.helpBtn.addEventListener("click",()=>this.openHelpModal()),this.el.skipClaudeBtn.addEventListener("click",()=>this.toggleSkipClaude()),this.el.logClear.addEventListener("click",()=>this.clearLog()),this.el.logToggle.addEventListener("click",()=>this.toggleLogSheet(!0)),this.el.logSheetClose.addEventListener("click",()=>this.toggleLogSheet(!1)),this.el.recenterBtn.addEventListener("click",()=>{this.engine?.recenter(),this.el.recenterBtn.hidden=!0}),document.addEventListener("keydown",e=>{e.key==="Escape"&&this.modal&&this.modal.close()})}get claudeSkipped(){return this.skipClaude}paintSkip(){const e=this.el.skipClaudeBtn;if(!e)return;e.setAttribute("aria-checked",String(this.skipClaude)),e.classList.toggle("is-on",this.skipClaude);const s=e.querySelector(".skip-label");s&&(s.innerHTML=this.skipClaude?"클로드 제외 <em>켜짐</em>":"클로드 제외 <em>(한도 초과 시)</em>")}toggleSkipClaude(){this.skipClaude=!this.skipClaude,this.paintSkip(),this.engine?.setSkipClaude(this.skipClaude);try{localStorage.setItem(qt,this.skipClaude?"1":"0")}catch{}this.skipClaude?(this.toast("클로드 제외 — 제미나이·챗지피티 결과로만 진행합니다","warn"),this.log("system","클로드 제외 모드 켜짐 — 클로드 없이 제미나이·챗지피티로 진행합니다",!0)):(this.toast("클로드를 다시 포함합니다","info"),this.log("system","클로드 제외 모드 꺼짐 — 다시 3명이 함께 작업합니다",!0))}log(e,s,o=!1){const i=new Date().toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"}),a=/검수 중\.\.\.|배치 \d+\/\d+ 완료|예문 데이터 준비 \d+\//.test(s);if(a&&this.progressAgent===e){const r=this.progressRows.filter(h=>h.isConnected);if(r.length){for(const g of r){const d=g.querySelector("time"),p=g.querySelector(".log-text");d&&(d.textContent=i),p&&(p.textContent=s)}const h=this.logs[this.logs.length-1];h&&h.agent===e&&/진행|검수 중|배치|예문 데이터 준비/.test(h.text)&&(h.text=s,h.ts=Date.now());return}}const n={id:`l${this.logSeq++}`,ts:Date.now(),agent:e,text:s,key:o};this.logs.push(n),this.logs.length>80&&this.logs.shift();const l=[];for(const r of[this.el.logFeed,this.el.logFeedMobile]){const h=r.querySelector(".log-empty");h&&h.remove();const g=document.createElement("li");g.className=`log-entry${o?" is-key":""}`,g.dataset.progress=a?"1":"0";const d=e==="system"?"시스템":I[e].name,p=e==="system"?"#9aa7b8":I[e].color;for(g.style.setProperty("--c",p),g.innerHTML=`<time>${i}</time><b>${d}</b> · <span class="log-text">${E(s)}</span>`,r.appendChild(g),l.push(g);r.children.length>60;)r.removeChild(r.firstElementChild);r.scrollTop=r.scrollHeight}this.progressAgent=a?e:null,this.progressRows=a?l:[],window.innerWidth<900&&this.el.logSheet.hidden&&(this.unread+=1,this.el.logBadge.textContent=String(this.unread),this.el.logBadge.hidden=!1)}status(e,s,o){const i=this.el.teamList.querySelector(`[data-agent="${e}"]`);if(!i)return;const a=i.querySelector(".team-status");a&&(a.textContent=s),i.classList.toggle("is-active",o==="work"),i.classList.toggle("is-review",o==="review");const n=a;n&&(n.classList.toggle("is-working",o==="work"),n.classList.toggle("is-review",o==="review"))}taskState(e,s){const o=this.el.taskState,i={idle:"대기 중",running:"작업 중",review:"확인 필요",done:"승인 완료"};o.textContent=i[e]??"대기 중",o.dataset.state=e,s&&(this.taskLabel=s),e==="running"&&(o.title=this.taskLabel)}deliverable(e,s){s?this.openReviewModal(e):(this.toast("결과물 도착 — 캐릭터를 누르면 검토할 수 있어요","good"),this.flashTeam(e.author))}flashTeam(e){this.el.teamList.querySelector(`[data-agent="${e}"]`)?.classList.add("is-review")}toast(e,s="info"){const o=document.createElement("div");o.className=`toast${s==="good"?" is-good":s==="warn"?" is-warn":""}`;const i=s==="good"?P.check:P.spark;for(o.innerHTML=`${i}<span>${E(e)}</span>`,this.el.toastRoot.appendChild(o),window.setTimeout(()=>{o.style.transition="opacity .3s ease, transform .3s ease",o.style.opacity="0",o.style.transform="translateY(6px)",window.setTimeout(()=>o.remove(),320)},3400);this.el.toastRoot.children.length>3;)this.el.toastRoot.firstElementChild?.remove()}busy(e){this.isBusy=e,this.el.cmdSubmit.disabled=e,this.el.cmdInput.disabled=e,this.el.presetRow.querySelectorAll("button").forEach(s=>{s.disabled=e}),e?this.el.cmdInput.placeholder="대장과 팀이 뚝배기를 올리는 중…":this.el.cmdInput.placeholder="예: 다음 주 숏츠 주제 3개만 뽑아줘"}camera(e){this.el.recenterBtn.hidden=!e}async startTask(e){if(!this.engine||this.isBusy)return;this.toggleLogSheet(!1);let s,o;if(this.bridge.mode==="live"){this.log("system","로컬 브릿지 모드 — 실제 CLI로 실행합니다",!0);const i=(n,l)=>{const r=vt.includes(n)?n:"system";this.log(r,l)},a={skipAgents:this.skipClaude?["claude"]:[],mode:e.kind};s=this.bridge.runTask(e.prompt,e.label,i,void 0,a),s.catch(()=>{}),o=(n,l)=>{const r=this.bridge.runRevision(l.id,n,i,void 0,a);return r.catch(()=>{}),r}}try{await this.engine.dispatchTask(e,s,o)}catch(i){this.toast(i instanceof Error?i.message:"작업 중 문제가 생겼어요","warn")}}openModal(e,s){this.closeModal();const o=document.createElement("div");o.className="modal-backdrop",o.appendChild(e);const i=()=>{o.remove(),document.body.style.removeProperty("overflow"),this.modal?.el===o&&(this.modal=null),s?.()};o.addEventListener("click",n=>{n.target===o&&Date.now()-a>320&&i()});const a=Date.now();this.el.modalRoot.appendChild(o),this.modal={el:o,close:i,openedAt:a}}closeModal(){this.modal&&this.modal.close(),this.modal=null}openReviewModal(e){const s=I[e.author],o=e.version>1,i=document.createElement("div");i.className="modal",i.setAttribute("role","dialog"),i.setAttribute("aria-modal","true"),i.setAttribute("aria-label","결과물 검토");const a=e.revisions.length?`<div class="revision-history"><b>대표님 수정 지시 ${e.revisions.length}건</b>${e.revisions.map((p,u)=>`<div>${u+1}. ${E(p)}</div>`).join("")}</div>`:"";i.innerHTML=`
      <div class="modal-head">
        <div class="modal-avatar" style="--c1:${s.color};--c2:${s.color2}">${s.short}</div>
        <div class="modal-titles">
          <div class="modal-eyebrow">
            결과물 검토 · 피쿠리 대장 결재 라인
            <span class="ver${o?" is-revised":""}">v${e.version}</span>
          </div>
          <h2>${E(e.title)}</h2>
          <p>${s.name} · ${s.role} · ${new Date(e.createdAt).toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"})} 작성</p>
        </div>
        <button class="modal-close" type="button" aria-label="닫기">${P.close}</button>
      </div>
      <div class="modal-body">
        ${a}
        <div class="doc">${ns(e.body)}</div>
      </div>
      <div class="modal-foot">
        <div class="revise-box" hidden>
          <label for="reviseInput">수정 지시</label>
          <textarea id="reviseInput" placeholder="예: 1편 훅을 더 세게, 썸네일 문구는 6자로"></textarea>
          <div class="quick-revises">
            ${Zt.map(p=>`<button type="button" data-quick="${E(p)}">${E(p)}</button>`).join("")}
          </div>
        </div>
        <p class="foot-note">${P.save}<span>승인하면 저장 준비가 끝나요. 수정 지시를 보내면 ${s.name}가 다시 작업합니다.</span></p>
        <div class="actions">
          <button class="btn btn--secondary btn--copy" type="button" data-act="copy" title="제미나이·챗지피티 결과 전체를 한 번에 복사">${P.copy}<span>결과 복사</span></button>
          <button class="btn btn--secondary" type="button" data-act="revise">${P.pencil}<span>수정 지시</span></button>
          <button class="btn btn--primary" type="button" data-act="approve">${P.check}<span>승인</span></button>
        </div>
      </div>`;const n=i.querySelector(".modal-foot"),l=i.querySelector(".revise-box"),r=i.querySelector("#reviseInput"),h=i.querySelector(".actions"),g=i.querySelector(".foot-note"),d=p=>{l.hidden=!p,g.hidden=p,h.innerHTML=p?`<button class="btn btn--ghost" type="button" data-act="cancel">취소</button>
           <button class="btn btn--primary" type="button" data-act="send">${P.pencil}<span>수정 지시 보내기</span></button>`:`<button class="btn btn--secondary" type="button" data-act="revise">${P.pencil}<span>수정 지시</span></button>
           <button class="btn btn--primary" type="button" data-act="approve">${P.check}<span>승인</span></button>`,p&&(r.focus(),n.scrollIntoView({block:"nearest"}))};i.querySelectorAll(".quick-revises button").forEach(p=>{p.addEventListener("click",()=>{const u=p.dataset.quick??"";r.value=r.value?`${r.value.replace(/\s*$/,"")}, ${u}`:u,r.focus()})}),h.addEventListener("click",p=>{const u=p.target.closest("button");if(!u)return;const v=u.dataset.act;if(v==="revise")d(!0);else if(v==="cancel")d(!1);else if(v==="copy")this.copyDeliverable(e,u);else if(v==="approve")u.disabled=!0,this.closeModal(),this.engine?.approveReview();else if(v==="send"){const y=r.value.trim()||"수정 방향은 담당자 판단에 맡깁니다.";u.disabled=!0,this.closeModal(),this.engine?.reviseReview(y),this.toast("수정 지시를 전달했어요","info")}}),i.querySelector(".modal-close").addEventListener("click",()=>this.closeModal()),this.openModal(i)}async copyDeliverable(e,s){const o=I[e.author],i=new Date(e.createdAt).toLocaleString("ko-KR",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}),a=`# ${e.title}

${e.body}

---
${o.name} · v${e.version} · ${i}`;let n=!1;try{navigator.clipboard?.writeText&&(await navigator.clipboard.writeText(a),n=!0)}catch{}if(!n)try{const r=document.createElement("textarea");r.value=a,r.setAttribute("readonly",""),r.style.position="fixed",r.style.top="-1000px",r.style.opacity="0",document.body.appendChild(r),r.select(),n=document.execCommand("copy"),r.remove()}catch{n=!1}if(!n){this.toast("자동 복사가 막혀 있어요 — 결과를 길게 눌러 복사해 주세요","warn");return}const l=s.querySelector("span");if(l){const r=l.textContent||"결과 복사";l.textContent="복사됨",window.setTimeout(()=>{l.textContent=r},1600)}this.toast("결과를 복사했어요 — 피쿠리에게 그대로 붙여넣으면 됩니다","good")}openBridgeModal(){const e=document.createElement("div");e.className="modal modal--narrow",e.innerHTML=`
      <div class="modal-head">
        <div class="modal-avatar" style="--c1:#3a6ae4;--c2:#1b3478">⚙</div>
        <div class="modal-titles">
          <div class="modal-eyebrow">LOCAL BRIDGE · WINDOWS PC</div>
          <h2>로컬 브릿지 연결</h2>
          <p>윈도우 PC에서 실제 AI CLI와 연결합니다</p>
        </div>
        <button class="modal-close" type="button" aria-label="닫기">${P.close}</button>
      </div>
      <div class="modal-body">
        <p style="font-size:12.5px;line-height:1.65;color:#4c5b70;margin:2px 0 14px">
          <b>데모 모드</b>에서는 모든 결과가 샘플로 만들어집니다. 윈도우 PC에서
          <code>bridge/start-windows.bat</code>을 실행하면 <b>Claude Code · Gemini CLI</b>가
          실제로 이 사무실의 지시를 받아 작업합니다. 클로드를 제외한 지시는 브릿지에도
          <code>skipAgents</code>로 전달되고, 클로드가 한도 초과를 돌려주면 자동으로 제외하고 완료합니다.
        </p>
        <div class="field">
          <label for="bridgeUrl">브릿지 주소</label>
          <input id="bridgeUrl" type="text" value="${E(this.bridge.url)}" placeholder="http://localhost:3456" />
          <p class="field-help">보통 <code>http://localhost:3456</code> 이에요. 브릿지가 사무실 화면까지 같이 띄우면 자동으로 연결됩니다.</p>
        </div>
        <div class="status-list" id="bridgeStatus">
          <div class="status-row"><span class="led"></span>브릿지 서버 <em>연결 안 됨</em></div>
          <div class="status-row"><span class="led"></span>Claude Code <em>-</em></div>
          <div class="status-row"><span class="led"></span>Gemini <em>-</em></div>
          <div class="status-row"><span class="led"></span>OpenAI API <em>-</em></div>
          <div class="status-row"><span class="led"></span>GitHub 공용 우체통 <em>-</em></div>
        </div>
        <p class="field-help" id="syncHint">브릿지를 연결하면 피쿠리와 주고받는 GitHub 우체통 상태도 여기서 보여요.</p>
        <div class="section-title">브릿지 준비 순서 (윈도우)</div>
        <ol class="steps-list">
          <li>Node.js LTS 설치 — <code>nodejs.org</code></li>
          <li><code>npm i -g @anthropic-ai/claude-code</code> 후 <code>claude</code> 로그인 (Claude Max)</li>
          <li><code>npm i -g @google/gemini-cli</code> 후 <code>gemini</code> 로그인 — 또는 <code>setx GEMINI_API_KEY "AIza..."</code> (CLI 없이 바로 동작)</li>
          <li>선택: <code>setx OPENAI_API_KEY "sk-..."</code></li>
          <li>선택: <code>setx GITHUB_TOKEN "ghp_..."</code> → 피쿠리와 GitHub 우체통 자동 연결</li>
          <li><code>bridge\\start-windows.bat</code> 실행 → 창을 켜둔 채로</li>
          <li>여기서 <b>연결 테스트</b> → 사무실에서 지시</li>
        </ol>
      </div>
      <div class="modal-foot">
        <p class="foot-note">${P.link}<span>연결에 실패해도 데모 모드는 그대로 동작합니다.</span></p>
        <div class="actions">
          ${this.bridge.mode==="live"?'<button class="btn btn--ghost" type="button" data-act="disconnect">데모로 전환</button>':""}
          <button class="btn btn--primary" type="button" data-act="connect">${P.spark}<span>연결 테스트</span></button>
        </div>
      </div>`;const s=e.querySelector("#bridgeUrl"),o=e.querySelector("#bridgeStatus"),i=e.querySelector("#syncHint"),a=e.querySelector('[data-act="connect"]'),n=()=>{const l=this.bridge.health,r=o.querySelectorAll(".status-row"),h=(k,T,R,it)=>{const K=r[k],ot=K.querySelector(".led");ot.className=`led${T===!0?" ok":T===!1?" bad":""}`,K.innerHTML=`<span class="led${T===!0?" ok":T===!1?" bad":""}"></span>${R} <em>${E(it)}</em>`};if(!l){h(0,!1,"브릿지 서버","연결 안 됨"),h(1,null,"Claude Code","-"),h(2,null,"Gemini CLI","-"),h(3,null,"OpenAI API","-"),h(4,null,"GitHub 공용 우체통","브릿지 연결 후 확인"),i.textContent="브릿지를 연결하면 피쿠리와 주고받는 GitHub 우체통 상태도 여기서 보여요.";return}h(0,!0,"브릿지 서버",`연결됨 · ${l.platform??"win32"}`);const g=l.clis?.claude,d=l.clis?.gemini,p=l.clis?.openai;h(1,!!g?.installed,"Claude Code",g?.installed?g.version||"설치됨":"미설치 (데모 응답)"),h(2,!!d?.installed,"Gemini",d?.installed?d.mode==="api"?`API (${d.model})`:d.version||"설치됨":"미설치 (데모 응답)"),h(3,!!p?.installed,"OpenAI API",p?.installed?p.model||"키 설정됨":"키 없음 (선택)");const u=l.sync,v=u?.mode??"none",y=!!u?.enabled;if(h(4,y,"GitHub 공용 우체통",y?v==="git"?"연결됨 (git)":v==="token"?"연결됨 (token)":"연결됨":"미설정 — GITHUB_TOKEN 또는 git 로그인 필요"),y){const k=u?.lastSyncAt?new Date(u.lastSyncAt):null,T=k&&!Number.isNaN(k.getTime())?k.toLocaleTimeString("ko-KR",{hour:"2-digit",minute:"2-digit"}):null,R=u?.pending?` · 처리 중 ${u.pending}건`:"";i.textContent=u?.lastError?`최근 문제: ${u.lastError.slice(0,90)}`:`피쿠리가 올린 지시를 15초마다 받아 실행하고, 결과를 GitHub(${u?.repo??"kangbitna90/Ai-office"})에 되돌려 올립니다${T?` · 마지막 ${T}`:""}${R}`}else i.textContent=`자동 주고받기 설정: 윈도우에서 setx GITHUB_TOKEN "ghp_..." 후 새 터미널로 브릿지 재실행 (저장소 Contents 읽기/쓰기 권한). ${u?.reason?String(u.reason).slice(0,80):""}`.trim()};n(),this.bridge.mode==="live"&&this.bridge.refreshHealth().then(()=>n()),a.addEventListener("click",async()=>{a.disabled=!0,a.querySelector("span").textContent="연결 중…";const l=await this.bridge.connect(s.value.trim());a.disabled=!1,a.querySelector("span").textContent="연결 테스트",n(),this.renderMode(),l.ok?(localStorage.setItem("ai-office.bridge",this.bridge.url),this.toast("로컬 브릿지에 연결됐어요","good"),this.log("system","로컬 브릿지 연결됨 — 이제 실제 CLI로 작업합니다",!0),window.setTimeout(()=>this.closeModal(),700)):this.toast("브릿지를 찾지 못했어요. start-windows.bat 실행을 확인해 주세요","warn")}),e.querySelector('[data-act="disconnect"]')?.addEventListener("click",()=>{this.bridge.disconnect(),this.renderMode(),this.toast("데모 모드로 돌아왔어요","info"),this.closeModal()}),e.querySelector(".modal-close").addEventListener("click",()=>this.closeModal()),this.openModal(e)}openHelpModal(){const e=document.createElement("div");e.className="modal modal--narrow",e.innerHTML=`
      <div class="modal-head">
        <div class="modal-avatar" style="--c1:#e0a52f;--c2:#b47f10">복</div>
        <div class="modal-titles">
          <div class="modal-eyebrow">HALMAE BOKGUK · GUEST GUIDE</div>
          <h2>24시간 돌아가는 막내할매집 사용법</h2>
          <p>대표님 주문 → 피쿠리 대장 → 팀이 상을 올림</p>
        </div>
        <button class="modal-close" type="button" aria-label="닫기">${P.close}</button>
      </div>
      <div class="modal-body">
        <ol class="steps-list">
          <li><b>아래 주문창</b>에서 준비된 4개 주문 중 하나를 누르거나, 자유롭게 주문을 입력하세요.</li>
          <li><b>피쿠리 대장</b>이 주방 패스에서 첫 주문을 넘기고, 담당자가 <b>1인 상차림(뚝배기·밥·반찬)</b>을 받아 식탁으로 옮깁니다.</li>
          <li>제미나이 → 챗지피티 → 클로드 순서로 <b>한 상씩 이어받아</b> 자기 식탁에서 일합니다. 식탁 위 뚝배기에서는 김이 계속 납니다.</li>
          <li>클로드 사용량이 한도에 걸리면 주문창 오른쪽 <b>클로드 제외</b>를 켜세요. 제미나이·챗지피티만으로 끝까지 진행합니다.</li>
          <li>마지막 담당자가 완성된 상을 <b>연회석</b>으로 옮기면 머리 위에 <b>확인 필요</b> 배지가 뜨고, 캐릭터나 팀 현황을 누르면 결과물을 볼 수 있습니다.</li>
          <li>검토 창에서 <b>결과 복사</b>로 보고서 전체를 한 번에 복사하거나, <b>승인</b>·<b>수정 지시</b>를 고르면 됩니다. 수정을 시키면 그 담당자가 한 상을 다시 올립니다.</li>
          <li>일이 없으면 팀은 <b>연회석</b>에 앉아 쉼니다. 챗지피티는 아이스 아메리카노를 들고 있어요.</li>
        </ol>
        <div class="section-title">모드</div>
        <p style="font-size:12px;line-height:1.7;color:#4c5b70;margin:0 0 8px">
          <b>데모 모드</b>는 브라우저만으로 동작하고, 결과물은 샘플입니다.<br />
          <b>로컬 브릿지</b>는 윈도우 PC의 Claude Code · Gemini CLI와 연결해 실제로 작업시킵니다.
          오른쪽 위 상태 버튼에서 전환하세요.
        </p>
        <p class="field-help">화면을 드래그하면 사무실을 둘러볼 수 있어요(모바일). 캐릭터를 누르면 현재 상태를 말합니다.</p>
      </div>
      <div class="modal-foot">
        <div class="actions">
          <button class="btn btn--primary" type="button" data-act="ok">알겠습니다</button>
        </div>
      </div>`,e.querySelector('[data-act="ok"]')?.addEventListener("click",()=>this.closeModal()),e.querySelector(".modal-close").addEventListener("click",()=>this.closeModal()),this.openModal(e)}renderMode(){const e=this.el.modeBtn,s=e.querySelector(".mode-label");this.bridge.mode==="live"?(e.dataset.mode="live",s.textContent="로컬 브릿지",e.title=`연결됨: ${this.bridge.url}`):this.bridge.mode==="connecting"?(e.dataset.mode="connecting",s.textContent="연결 확인 중"):(e.dataset.mode="demo",s.textContent="데모 모드",e.title="데모 모드 / 로컬 브릿지 전환")}toggleLogSheet(e){if(this.el.logSheet.hidden=!e,this.el.logToggle.setAttribute("aria-expanded",String(e)),e){this.unread=0,this.el.logBadge.hidden=!0;const s=this.el.logFeedMobile;s.scrollTop=s.scrollHeight}}clearLog(){this.logs=[];for(const e of[this.el.logFeed,this.el.logFeedMobile])e.innerHTML='<li class="log-empty">아직 기록이 없어요.</li>';this.unread=0,this.el.logBadge.hidden=!0}async tryAutoConnect(){const e=localStorage.getItem("ai-office.bridge"),s=window.location.port==="3456";if(!e&&!s)return;this.renderMode();const o=await this.bridge.connect(e||void 0);this.renderMode(),o.ok&&(this.log("system",`로컬 브릿지 연결됨 (${this.bridge.url})`,!0),this.toast("로컬 브릿지에 연결됐어요","good"))}}const hs=["hoshi","gemini","gpt","claude"];function ds(t){let e=t.trim();e||(e="localhost:3456"),/^[a-z]+:\/\//i.test(e)||(e=`http://${e}`);let s;try{s=new URL(e)}catch{s=new URL("http://localhost:3456")}const o=`${s.protocol==="https:"?"https":"http"}://${s.host}`,i=`${s.protocol==="https:"?"wss":"ws"}://${s.host}`;return{http:o,ws:i}}async function Z(t,e={},s=4e3){const o=new AbortController,i=window.setTimeout(()=>o.abort(),s);try{const a=await fetch(t,{...e,signal:o.signal});if(!a.ok)throw new Error(`HTTP ${a.status}`);return await a.json()}finally{window.clearTimeout(i)}}class bt{constructor(e){b(this,"url");b(this,"mode","demo");b(this,"health",null);b(this,"lastError","");this.url=e||bt.defaultUrl()}static defaultUrl(){return typeof window<"u"&&window.location.port==="3456"?window.location.origin:"http://localhost:3456"}get endpoints(){return ds(this.url)}get error(){return this.lastError}async connect(e){e&&(this.url=e),this.mode="connecting",this.lastError="";try{const s=await Z(`${this.endpoints.http}/api/health`,{},3500);if(!s||s.ok!==!0)throw new Error("브릿지 응답이 올바르지 않아요");return this.health=s,this.mode="live",{ok:!0,health:s}}catch(s){return this.mode="demo",this.health=null,this.lastError=s instanceof Error?s.message:String(s),{ok:!1,error:this.lastError}}}disconnect(){this.mode="demo",this.health=null}async refreshHealth(){if(this.mode!=="live")return this.health;try{const e=await Z(`${this.endpoints.http}/api/health`,{},3500);e&&e.ok===!0&&(this.health=e)}catch{}return this.health}async runTask(e,s,o,i,a={}){const{http:n}=this.endpoints,l=await Z(`${n}/api/task`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:e,title:s,skipAgents:a.skipAgents??[],activeAgents:a.activeAgents,mode:a.mode})},8e3);if(!l.id)throw new Error("작업 id를 받지 못했어요");return o?.("system","로컬 브릿지에서 CLI 실행을 시작했습니다"),this.poll(l.id,o,i)}async runRevision(e,s,o,i,a={}){const{http:n}=this.endpoints,l=await Z(`${n}/api/task/${e}/revision`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({instruction:s,skipAgents:a.skipAgents??[],activeAgents:a.activeAgents,mode:a.mode})},8e3);if(!l.id)throw new Error("수정 작업 id를 받지 못했어요");return o?.("system","수정 지시를 로컬 CLI로 다시 실행합니다"),this.poll(l.id,o,i)}async poll(e,s,o){const{http:i}=this.endpoints,a=Date.now();let n=0;for(;Date.now()-a<12*60*1e3;){await new Promise(h=>window.setTimeout(h,1300));const l=await Z(`${i}/api/task/${e}`,{},8e3);for(let h=n;h<(l.logs?.length??0);h++){const g=l.logs[h];s?.(g.agent||"system",g.text)}if(n=l.logs?.length??n,l.status==="done"){const h=l.deliverable;if(!h)throw new Error("브릿지가 결과물을 보내지 않았어요");const g=hs.includes(h.author)?h.author:"claude";return{id:l.id,taskId:"bridge",title:h.title,body:h.body,author:g,version:1,createdAt:Date.now(),revisions:[]}}if(l.status==="error")throw new Error(l.error||"브릿지 작업이 실패했어요");const r=l.logs?.[l.logs.length-1]?.text;r&&o?.(r)}throw new Error("브릿지 응답 시간이 초과됐어요")}}const gs=document.getElementById("stage"),Gt=new bt(localStorage.getItem("ai-office.bridge")),L=new rs(Gt),ct=new as(gs,{onLog:(t,e,s)=>L.log(t,e,s),onStatus:(t,e,s)=>L.status(t,e,s),onTaskState:(t,e)=>L.taskState(t,e),onDeliverable:(t,e)=>L.deliverable(t,e),onToast:(t,e)=>L.toast(t,e),onBusy:t=>L.busy(t),onCamera:t=>L.camera(t)});L.attach(ct);const fs=async()=>{try{await Promise.all([document.fonts.load("600 14px Pretendard"),document.fonts.load("800 14px Pretendard")]),await document.fonts.ready}catch{}ct.resize()};fs();L.tryAutoConnect();window.aiOffice={engine:ct,ui:L,bridge:Gt};
