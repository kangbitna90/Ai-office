# 鼻\sample 점검 보고 (2026-12-23)

## [1] 위치
Test-Path -LiteralPath 'C:\클로드코드_\鼻\sample' = True (다른 위치 검색 불필요)

## [2] 정밀 조사
전체 경로: C:\클로드코드_\鼻\sample

### cmd /c dir /a /q "\\?\C:\클로드코드_\鼻\sample"  (exit=0)
 Volume in drive \\?\C: has no label.
 Volume Serial Number is 9A32-34C8

 Directory of \\?\C:\클로드코드_\鼻\sample

2026-12-23  오후 07:50    <DIR>          ...                    .
2026-12-23  오후 07:50    <DIR>          ...                    ..
2026-12-17  오후 02:42                 0 KANGBITNA\user         nul
               1 File(s)              0 bytes
               2 Dir(s)  64,829,644,800 bytes free

### cmd /c dir /a /q "\\?\C:\클로드코드_\鼻"  (exit=0)
 Volume in drive \\?\C: has no label.
 Volume Serial Number is 9A32-34C8

 Directory of \\?\C:\클로드코드_\鼻

2026-12-23  오후 07:50    <DIR>          ...                    .
2026-12-23  오후 08:25    <DIR>          ...                    ..
2026-12-23  오후 07:50    <DIR>          KANGBITNA\user         sample
               0 File(s)              0 bytes
               3 Dir(s)  64,829,644,800 bytes free

### Get-Item (\\?\ 경로와 일반 경로 둘 다 동일)
Name=sample, Attributes=1048593 (0x100011 = ReadOnly|Directory|0x100000 Unpinned), CreationTime=2026-12-14 01:11:49, LastWriteTime=2026-12-23 19:50:59, LinkType=(없음), Target=\\?\ 경로에선 자기 자신 / 일반 경로에선 {}
fsutil reparsepoint query: "Error 4390: The file or directory is not a reparse point." (exit=1) → 리파스 포인트 아님

### Get-ChildItem -Force (\\?\ 경로·일반 경로 결과 동일)
[nul] Length=0, CreationTime=2026-12-15 04:24:18, LastWriteTime=2026-12-17 14:42:12, Attributes=Archive, LinkType=없음, 폴더=아님
이름 코드: U+006E U+0075 U+006C (끝 글자 U+006C 'l', 끝 공백·점 없음)
참고: 'nul'은 Windows 예약 장치 이름. 보통 셸에서 '> nul' 리디렉션이 잘못 실행돼 생긴 0바이트 파일.

개수: 파일 1개, 하위 폴더 0개

## [3] 삭제
삭제 안 함 — 파일 1개(nul, 0바이트, 수정 2026-12-17 14:42:12)가 있어 '완전히 빔' 조건 불충족. rd·Directory.Delete 시도하지 않음.
(지우려면 nul 파일을 먼저 지워야 하며, 예약 이름이라 '\\?\' 경로로만 지워짐: cmd /c del "\\?\C:\클로드코드_\鼻\sample\nul" — 승인 후 실행)

## [4] 鼻 바로 아래
[sample] 폴더, 안쪽 항목 1개, 만든 2026-12-14 01:11:49, 수정 2026-12-23 19:50:59
(그 외 항목 없음 — TTF 폴더 등은 현재 鼻 안에 없음)

## [5] 락_그림
확인 범위: C:\클로드코드_, C:\Users\user\Desktop, C:\Users\user\OneDrive\바탕화면 각 3단계까지(node_modules·.git·링크 제외), 1.8초에 전부 완료
- C:\클로드코드_\락_그림_두안.png  파일, 만든 2026-12-21 23:46:11, 수정 2026-12-21 23:46:11, 153514 바이트
- C:\클로드코드_\락_그림_전후.png  파일, 만든 2026-12-21 23:44:20, 수정 2026-12-21 23:44:20, 142559 바이트
바탕화면 두 곳에는 없음.