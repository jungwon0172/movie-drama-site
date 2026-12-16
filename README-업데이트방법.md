# 오늘의 상영표 — 업데이트 방법 (2026.12 업그레이드판)

## 폴더 구성
- `data/titles.json` — 작품 데이터 원본 (이 파일만 고치면 됩니다)
- `data/moods.json` — "오늘 가볍게" 같은 기분·상황 추천 규칙
- `data/picks/YYYY-MM.json` — 월간 큐레이션 글 (`_template.json` 복사해서 사용)
- `js/` — 화면 기능 (boot.js: 다크모드·광고 동의·PWA / card.js: 카드 모양 / app.js: 필터·추천·비교 등)
- `_tools/build.mjs` — 정적 페이지 생성기 (배포에는 포함되지 않음, `.vercelignore`)

## 작품 추가·수정
1. `data/titles.json`에서 작품을 추가하거나 고칩니다. 확인되지 않은 값은 `null`로 둡니다(화면에 "확인 필요"로 표시).
   - `runtime`: 영화 러닝타임(분, 숫자)
   - `episodes`: 드라마 회차(숫자)
   - `age`: `"all"`, `"12"`, `"15"`, `"19"` 중 하나
   - `trailer`: 공식 유튜브 예고편 영상 ID 11자리 (예: `https://youtu.be/AbCdEfGhIjK` → `"AbCdEfGhIjK"`)
   - `audience`: 누적 관객 수 문자열 (예: `"1,693만명"`)
   - `id`는 기존 작품과 겹치지 않게 `t-` + 영문/숫자 8자리로 만듭니다.
2. 사이트 폴더에서 `node _tools/build.mjs` 실행 (Node 18 이상).
   → `index.html`(검색엔진용 카드·구조화 데이터·작품 수), `picks/`, `sitemap.xml`, `llms-full.txt`, `sw.js` 캐시 버전이 갱신됩니다.
3. 배포합니다.

## 월간 신작 글 쓰기
1. `data/picks/_template.json`을 복사해 `2026-12.json`으로 저장
2. `month`, `title`, `description`, `lead`를 채웁니다. 섹션은 공개일(`date`)이 그 달인 작품을 OTT·TV·극장으로 자동 분류합니다.
3. `node _tools/build.mjs` → `picks/2026-12.html` 생성, 목록·사이트맵 자동 반영

## Google 동의 관리(CMP) 켜기 — AdSense 콘솔에서 1회 설정
1. AdSense → 개인 정보 보호 및 메시지 → 유럽 규정(European regulations) 메시지 만들기
2. 사이트 `movie-drama-site.vercel.app` 선택, 언어 한국어·영어, "Google 인증 CMP" 사용으로 게시
3. 코드 변경은 필요 없습니다. 하단 "광고·쿠키 설정 → Google 동의 설정" 버튼이 Google CMP의 동의 변경 창을 엽니다.
   (EEA·영국·스위스 방문자에게만 표시되며, 국내 방문자에게는 사이트 자체 배너가 보입니다.)

## 주의
- 이번 묶음에는 기존 `/c/` 분류 페이지 폴더가 들어 있지 않습니다(업로드 파일에 없었음). 배포할 때 기존 `c/` 폴더를 같이 넣어 주세요. `sitemap.xml`에는 그대로 남겨 두었습니다.
