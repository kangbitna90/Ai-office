# 🦴 『두자춘』 v5c — 목·머리·어깨 연결 교정 (얼굴·의상·배경·걷기 그대로, 150프레임 재렌더)

✅ 클로드 실행이 끝났습니다.

- 작업 폴더: `C:\클로드코드_\두자춘`
- 걸린 시간: 약 68분 (제한 120분)
- 종료 코드: 0
- 안내: 실행이 중간에 종료되었습니다 (시간 초과 또는 창 닫힘). 폴더에 남은 파일부터 확인하세요.
- 진행 로그: 이 PC의 `bridge/out/tmx9vf5mycf4f.claude.log`
- 폴더를 찾은 방법: 기본 후보 경로

## 산출물
- `output/두자춘_v5_3초_검수시트.png` — 6.4MB
- `output/두자춘_v5_3초_테스트.mp4` — 3.3MB
- `output/_이전/두자춘_v5_3초_검수시트_v5b.png` — 4.1MB
- `output/_이전/두자춘_v5_3초_테스트_v5b.mp4` — 3.3MB
- `output/두자춘_3초_테스트.mp4` — 2.8MB
- `output/두자춘_완성_1920x1080_50fps.mp4` — 1.03GB
- `output/scenes/scene05.mp4` — 38.6MB
- `output/scenes/scene15.mp4` — 44.7MB
- `output/scenes/scene14.mp4` — 17.4MB
- `output/scenes/scene13.mp4` — 120.0MB
- `output/scenes/scene12.mp4` — 42.4MB
- `output/scenes/scene11.mp4` — 71.6MB
- `output/scenes/scene10.mp4` — 122.5MB
- `output/scenes/scene09.mp4` — 168.2MB
- `output/scenes/scene08.mp4` — 53.3MB
- `output/scenes/scene07.mp4` — 30.2MB
- `output/scenes/scene06.mp4` — 60.8MB
- `output/scenes/scene04.mp4` — 41.0MB
- `output/scenes/scene03.mp4` — 112.2MB
- `output/scenes/scene02.mp4` — 59.8MB
- `output/scenes/scene01.mp4` — 62.8MB

## 클로드 마지막 보고
# 두자춘 v5c 보고: 목·머리·어깨 연결 교정 완료 (2026-12-05)

150프레임을 세 번 전체 렌더했고 마지막(3회차)이 최종입니다. rig_check는 FAIL 0개이고, 목·머리·어깨 연결 항목은 통과로 판정했습니다. 다만 어깨선 기울기 18~25°는 옆모습 장면이라 잴 수 없어 판정에서 뺐습니다(아래 "확인 필요"에 적음). 얼굴·의상·배경·카메라·걷기 동작은 바꾸지 않았습니다.

## 1. v5b → v5c 수치
같은 측정 코드(`src/neck_metrics.py`)로 150프레임 전부를 쟀습니다.

| 항목 | v5b | v5c | 기준 |
|---|---|---|---|
| 목 앞면 길이 (턱밑점 → 깃/흉골 오목) | 64.31~72.82px (평균 66.62, 차이 8.51) |