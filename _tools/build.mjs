// 오늘의 상영표 — 정적 페이지 생성 스크립트
// 사용법: 사이트 폴더에서  node _tools/build.mjs
// data/titles.json 을 고친 뒤 실행하면 아래 파일이 다시 만들어집니다.
//   index.html (검색엔진용 미리 그린 카드 + 구조화 데이터 + 작품 수)
//   picks/*.html (월간 큐레이션: data/picks/YYYY-MM.json 마다 한 페이지) + picks/index.html
//   sitemap.xml, llms-full.txt, sw.js 캐시 버전
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://movie-drama-site.vercel.app';
const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const wr = (p, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), s); };
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // KST

// 카드 템플릿은 브라우저와 같은 js/card.js 를 그대로 사용
const ctx = {}; vm.createContext(ctx); vm.runInContext(rd('js/card.js'), ctx);
const { cardHTML, esc } = ctx.SangCard;

const T = JSON.parse(rd('data/titles.json'));
// ---- 데이터 점검 ----
const ids = new Set();
for (const t of T) {
  for (const k of ['id', 'kind', 'era', 'title', 'year', 'genres', 'actors', 'desc', 'plat', 'ott']) if (t[k] === undefined) throw new Error(`${t.title || t.id}: ${k} 없음`);
  if (ids.has(t.id)) throw new Error(`id 중복: ${t.id}`);
  ids.add(t.id);
  if (t.age && !['all', '12', '15', '19'].includes(t.age)) throw new Error(`${t.title}: age 는 all/12/15/19 중 하나`);
  if (t.trailer && !/^[\w-]{11}$/.test(t.trailer)) throw new Error(`${t.title}: trailer 는 유튜브 영상 ID(11자)만 적어주세요`);
}
const movies = T.filter((t) => t.kind === 'movie').length, dramas = T.length - movies;

// ---- index.html ----
const itemList = {
  '@context': 'https://schema.org', '@type': 'ItemList', name: '오늘의 상영표 영화·드라마 추천 목록', numberOfItems: T.length,
  itemListElement: T.map((t, i) => {
    const it = { '@type': t.kind === 'movie' ? 'Movie' : 'TVSeries', name: t.title, url: `${SITE}/#${t.id}`, description: t.desc, inLanguage: 'ko', datePublished: t.date || String(t.year) };
    if (t.kind === 'movie' && t.by && t.by !== '—') it.director = { '@type': 'Person', name: t.by };
    if (t.actors.length && t.actors[0] !== '확인필요') it.actor = t.actors.map((a) => ({ '@type': 'Person', name: a }));
    if (t.genres.length) it.genre = t.genres;
    if (t.runtime && t.kind === 'movie') it.duration = `PT${t.runtime}M`;
    if (t.episodes && t.kind === 'drama') it.numberOfEpisodes = t.episodes;
    return { '@type': 'ListItem', position: i + 1, item: it };
  })
};
let idx = rd('_tools/index.template.html')
  .replace('<!--ITEMLIST-->', `<script type="application/ld+json">${JSON.stringify(itemList).replace(/</g, '\\u003c')}</script>`)
  .replace(/<!--CARDS:START-->[\s\S]*?<!--CARDS:END-->/, `<!--CARDS:START--><div class="grid">${T.map((t) => cardHTML(t)).join('')}</div><!--CARDS:END-->`)
  .replace(/(<b id="metaTotal">)\d+/, `$1${T.length}`).replace(/(<b id="metaMovie">)\d+/, `$1${movies}`).replace(/(<b id="metaDrama">)\d+/, `$1${dramas}`)
  .replace(/(<b id="resultCount">)\d+/, `$1${T.length}`)
  .replace(/영화·드라마 \d+편/g, `영화·드라마 ${T.length}편`)
  .replace(/"numberOfItems":\d+/, `"numberOfItems":${T.length}`);
wr('index.html', idx);

// ---- 큐레이션 페이지 ----
const shell = (title, desc, canon, crumbs, inner) => {
  const about = rd('about.html');
  const head = about.slice(0, about.indexOf('<title>'));
  const nav = about.slice(about.indexOf('<nav class="site-nav">'), about.indexOf('</nav>') + 6).replace(/class="current"/g, 'class=""').replace('class="" href="/picks/"', 'class="current" href="/picks/"');
  const footer = about.slice(about.indexOf('<footer'), about.indexOf('</footer>') + 9);
  const fonts = (about.match(/<link rel="preconnect"[\s\S]*?<link rel="stylesheet" href="\/style.css">/) || [''])[0];
  const adsense = (about.match(/<script async src="https:\/\/pagead2[^>]*><\/script>/) || [''])[0];
  const naver = (about.match(/<meta name="naver-site-verification"[^>]*>/) || [''])[0];
  return `${head}<title>${esc(title)} | 오늘의 상영표</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${canon}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#171b24">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${canon}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:locale" content="ko_KR">
<link rel="manifest" href="/manifest.webmanifest">
<script src="/js/boot.js"></script>
${adsense}
${naver}
${fonts}
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: SITE + u })) })}</script>
<script src="/js/card.js"></script>
</head>
<body>
${nav}
<main class="wrap cat-page picks-page">
<nav class="crumbs" aria-label="현재 위치">${crumbs.map(([n, u], i) => i < crumbs.length - 1 ? `<a href="${u}">${esc(n)}</a>` : `<b>${esc(n)}</b>`).join('<span>›</span>')}</nav>
${inner}
</main>
${footer}
</body>
</html>
`;
};

const picksDir = path.join(ROOT, 'data/picks');
const picks = fs.readdirSync(picksDir).filter((f) => /^\d{4}-\d{2}\.json$/.test(f)).sort().reverse()
  .map((f) => JSON.parse(fs.readFileSync(path.join(picksDir, f), 'utf8')));
const BY = Object.fromEntries(T.map((t) => [t.id, t]));
const fmtLead = (s) => esc(s).replace(/&lt;([^&]+?)&gt;/g, '&lt;<b>$1</b>&gt;');

for (const p of picks) {
  const used = new Set();
  const secs = p.sections.map((s) => {
    let list = s.ids ? s.ids.map((id) => { if (!BY[id]) throw new Error(`${p.slug}: 없는 작품 id ${id}`); return BY[id]; })
      : T.filter((t) => String(t.date || '').startsWith(p.month) && (!s.match.kind || t.kind === s.match.kind) && (!s.match.ottAny || t.ott.some((o) => s.match.ottAny.includes(o))));
    list = list.filter((t) => !used.has(t.id)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    list.forEach((t) => used.add(t.id));
    return { ...s, list };
  }).filter((s) => s.list.length);
  const inner = `<h1>${esc(p.title)}</h1>
<div class="cat-intro">${p.lead.map((l) => `<p>${fmtLead(l)}</p>`).join('')}
<p class="cat-note">총 ${used.size}편 · 카드 제목을 누르면 상영표에서 찜·비교·비슷한 작품을 볼 수 있어요.</p></div>
${secs.map((s) => `<h2>${esc(s.heading)}<span class="cnt">${s.list.length}편</span></h2>${s.note ? `<p class="cat-intro">${esc(s.note)}</p>` : ''}
<div class="grid">${s.list.map((t) => cardHTML(t, { static: true })).join('')}</div>`).join('\n')}
<p class="updated">작성 기준일 ${esc(p.updated || today)} · 공개일과 채널은 각 방송사·OTT 발표 기준이며 변경될 수 있습니다.</p>
<section class="cat-related"><h2>다른 달 큐레이션</h2><ul class="picks-list">${picks.map((q) => `<li>${q.slug === p.slug ? `<b>${esc(q.title)}</b>` : `<a href="/picks/${q.slug}.html">${esc(q.title)}</a>`}</li>`).join('')}</ul></section>`;
  wr(`picks/${p.slug}.html`, shell(p.title, p.description, `/picks/${p.slug}.html`, [['홈', '/'], ['이달의 신작', '/picks/'], [p.title, `/picks/${p.slug}.html`]], inner));
}
wr('picks/index.html', shell('월간 신작 큐레이션', '매달 새로 공개된 OTT 시리즈·TV 드라마·극장 영화를 정리한 큐레이션 모음입니다.', '/picks/', [['홈', '/'], ['이달의 신작', '/picks/']],
  `<h1>월간 신작 큐레이션</h1><div class="cat-intro"><p>매달 정기 갱신 때 새로 공개된 작품을 OTT·TV·극장으로 나눠 정리합니다.</p></div>
<ul class="picks-list big">${picks.map((q) => `<li><a href="/picks/${q.slug}.html">${esc(q.title)}</a><p>${esc(q.description)}</p></li>`).join('')}</ul>`));

// ---- sitemap.xml ----
const pages = ['/', '/picks/', ...picks.map((p) => `/picks/${p.slug}.html`), '/about.html', '/privacy.html', '/terms.html', '/contact.html'];
let sm = rd('sitemap.xml');
const catUrls = [...sm.matchAll(/<loc>([^<]*\/c\/[^<]*)<\/loc>/g)].map((m) => m[1].replace(SITE, ''));
sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...pages, ...catUrls].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
wr('sitemap.xml', sm);

// ---- llms-full.txt ----
const block = (t) => [
  `### ${t.title} (${t.year}, ${t.kind === 'movie' ? '영화' : '드라마'})`,
  t.by && t.by !== '—' ? `- 연출: ${t.by}` : null,
  t.actors.length && t.actors[0] !== '확인필요' ? `- 출연: ${t.actors.join(', ')}` : null,
  t.genres.length ? `- 장르: ${t.genres.join(', ')}` : null,
  `- 시청/상영: ${t.plat}`,
  t.runtime ? `- 러닝타임: ${t.runtime}분` : null,
  t.episodes ? `- 회차: ${t.episodes}부작` : null,
  t.age ? `- 연령 등급: ${ctx.SangCard.ageLabel(t.age)}` : null,
  t.rating != null ? `- 편집 평점: ${t.rating}/10` : null,
  t.metric ? `- 수치/일정: ${t.metric}` : null,
  `- 소개: ${t.desc}`,
  `- 링크: ${SITE}/#${t.id}`
].filter(Boolean).join('\n');
wr('llms-full.txt', `# 오늘의 상영표 — 전체 작품 데이터

> 갱신일 ${today} · 총 ${T.length}편 · 2026년 신작은 임의 별점 없이 공개 수치만 표기

## 2026년 최신작

${T.filter((t) => t.era === '2026').map(block).join('\n\n')}

## 오래된 명작

${T.filter((t) => t.era !== '2026').map(block).join('\n\n')}
`);

// ---- 서비스 워커 캐시 버전 ----
wr('sw.js', rd('sw.js').replace(/const VERSION = '[^']*'/, `const VERSION = 'v${today}-${Date.now().toString(36)}'`));

console.log(`완료: 작품 ${T.length}편 (영화 ${movies} / 드라마 ${dramas}), 큐레이션 ${picks.length}개, 기준일 ${today}`);
