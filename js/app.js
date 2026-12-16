/* 오늘의 상영표 — 메인 페이지 기능
   데이터: /data/titles.json (작품), /data/moods.json (기분·상황 규칙)
   개인 기록(찜·봤어요·비교)은 이 브라우저의 localStorage에만 저장됩니다. */
(function () {
  'use strict';
  var C = window.SangCard, esc = C.esc;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var GENRE_CHIPS = ['드라마', '범죄', '액션', '스릴러', '코미디', '시대극', '미스터리', '멜로', '로맨스', '청춘', '판타지', '법정', 'SF', '좀비', '복수', '의학'];
  var OTT_CHIPS = ['넷플릭스', '티빙', '웨이브', '디즈니+', '왓챠', '쿠팡플레이', 'tvN', 'SBS', 'MBC', 'KBS', 'ENA', 'MBN', 'HBO Max', '극장'];
  var LENGTH_CHIPS = [
    ['m120', '영화 2시간 이내', function (t) { return t.kind === 'movie' && t.runtime && t.runtime <= 120; }],
    ['m121', '영화 2시간 넘음', function (t) { return t.kind === 'movie' && t.runtime && t.runtime > 120; }],
    ['e16', '16부작 이하', function (t) { return t.kind === 'drama' && t.episodes && t.episodes <= 16; }],
    ['e17', '17부작 이상', function (t) { return t.kind === 'drama' && t.episodes && t.episodes > 16; }]
  ];
  var AGE_CHIPS = [['all', '전체관람가'], ['12', '12세'], ['15', '15세'], ['19', '청소년관람불가']];
  var MINE_CHIPS = [['fav', '♡ 찜한 작품'], ['seen', '✓ 봤어요'], ['unseen', '아직 안 본 작품']];

  var TITLES = [], BY_ID = {}, MOODS = [];
  var st = { kind: 'all', era: 'all', genre: 'all', ott: 'all', mood: 'all', len: 'all', age: 'all', mine: 'all', view: 'list' };

  /* ---------- 개인 기록 (localStorage) ---------- */
  function loadSet(k) { try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch (e) { return new Set(); } }
  function saveSet(k, s) { try { localStorage.setItem(k, JSON.stringify(Array.from(s))); } catch (e) {} }
  var fav = loadSet('sang.fav'), seen = loadSet('sang.seen');
  var cmp = [];
  try { cmp = JSON.parse(sessionStorage.getItem('sang.cmp') || '[]'); } catch (e) {}

  function toggle(set, key, id) { set.has(id) ? set.delete(id) : set.add(id); saveSet(key, set); syncAll(); }
  function toggleCmp(id) {
    var i = cmp.indexOf(id);
    if (i >= 0) cmp.splice(i, 1);
    else { cmp.push(id); if (cmp.length > 2) cmp.shift(); }
    try { sessionStorage.setItem('sang.cmp', JSON.stringify(cmp)); } catch (e) {}
    syncAll();
  }

  /* ---------- 필터 ---------- */
  function moodMatch(t, m) {
    if (m.kind && t.kind !== m.kind) return false;
    if (m.noAges && t.age && m.noAges.indexOf(t.age) >= 0) return false;
    if (m.ages && t.age && m.ages.indexOf(t.age) >= 0) return true;
    var g = t.genres || [];
    if (m.none && g.some(function (x) { return m.none.indexOf(x) >= 0; })) return false;
    if (m.any) return g.some(function (x) { return m.any.indexOf(x) >= 0; });
    return true;
  }
  function hay(t) { return (t.title + ' ' + t.by + ' ' + t.genres.join(' ') + ' ' + t.actors.join(' ') + ' ' + t.plat).toLowerCase(); }

  function filtered(except) {
    var q = $('#searchInput').value.trim().toLowerCase();
    return TITLES.filter(function (t) {
      if (st.kind !== 'all' && t.kind !== st.kind) return false;
      if (st.era !== 'all' && t.era !== st.era) return false;
      if (st.genre !== 'all' && except !== 'genre' && t.genres.indexOf(st.genre) < 0) return false;
      if (st.ott !== 'all' && t.ott.indexOf(st.ott) < 0) return false;
      if (st.mood !== 'all') { var m = MOODS.filter(function (x) { return x.id === st.mood; })[0]; if (m && !moodMatch(t, m)) return false; }
      if (st.len !== 'all') { var L = LENGTH_CHIPS.filter(function (x) { return x[0] === st.len; })[0]; if (L && !L[2](t)) return false; }
      if (st.age !== 'all' && t.age !== st.age) return false;
      if (st.mine === 'fav' && !fav.has(t.id)) return false;
      if (st.mine === 'seen' && !seen.has(t.id)) return false;
      if (st.mine === 'unseen' && seen.has(t.id)) return false;
      if (q && hay(t).indexOf(q) < 0) return false;
      return true;
    });
  }

  /* ---------- 칩 ---------- */
  function chipRow(el, key, items, allLabel) {
    el.innerHTML = [['all', allLabel]].concat(items).map(function (it) {
      return '<button type="button" class="chip' + (st[key] === it[0] ? ' active' : '') + '" data-v="' + esc(it[0]) + '"' + (it[2] ? ' title="' + esc(it[2]) + '"' : '') + '>' + esc(it[1]) + '</button>';
    }).join('');
    el.onclick = function (e) {
      var c = e.target.closest('.chip'); if (!c) return;
      setFilter(key, c.getAttribute('data-v'));
    };
  }
  function setFilter(key, v) {
    st[key] = v;
    $$('[data-key="' + key + '"] .chip').forEach(function (c) { c.classList.toggle('active', c.getAttribute('data-v') === v); });
    render();
  }
  function buildChips() {
    var pairs = function (a) { return a.map(function (v) { return [v, v]; }); };
    chipRow($('#kindChips'), 'kind', [['movie', '영화'], ['drama', '드라마']], '전체');
    chipRow($('#eraChips'), 'era', [['2026', '2026 최신'], ['classic', '오래된 명작']], '전체 시대');
    chipRow($('#genreChips'), 'genre', pairs(GENRE_CHIPS), '전체 장르');
    chipRow($('#ottChips'), 'ott', pairs(OTT_CHIPS), '전체 OTT');
    chipRow($('#moodChips'), 'mood', MOODS.map(function (m) { return [m.id, m.label, m.hint]; }), '상관없음');
    var cnt = function (fn) { return TITLES.filter(fn).length; };
    chipRow($('#lenChips'), 'len', LENGTH_CHIPS.map(function (L) { return [L[0], L[1] + ' · ' + cnt(L[2])]; }), '전체');
    chipRow($('#ageChips'), 'age', AGE_CHIPS.map(function (a) { return [a[0], a[1] + ' · ' + cnt(function (t) { return t.age === a[0]; })]; }), '전체');
    chipRow($('#mineChips'), 'mine', MINE_CHIPS, '전체');
    var known = TITLES.filter(function (t) { return t.runtime || t.episodes || t.age; }).length;
    $('#dataNote').textContent = '러닝타임·회차·연령 등급은 확인된 작품만 걸러집니다. 현재 확인된 작품 ' + known + '편 / 전체 ' + TITLES.length + '편 (나머지는 "확인 필요")';
  }

  /* ---------- 렌더 ---------- */
  function render() {
    var list = filtered();
    var box = $('#results');
    $('#resultCount').textContent = list.length + '편';
    $$('.view-tabs button').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-view') === st.view); });
    if (st.view === 'timeline') { box.innerHTML = timelineHTML(list); syncAll(); return; }
    if (st.view === 'map') { box.innerHTML = mapHTML(filtered('genre')); return; }
    if (!list.length) { box.innerHTML = '<div class="empty">일치하는 작품이 없어요. 검색어나 필터를 바꿔보세요.</div>'; return; }
    box.innerHTML = '<div class="grid">' + list.map(function (t) { return C.cardHTML(t); }).join('') + '</div>';
    syncAll();
  }

  function timelineHTML(list) {
    if (!list.length) return '<div class="empty">일치하는 작품이 없어요.</div>';
    var groups = {};
    list.forEach(function (t) {
      var key = t.year === 2026 && /^2026-\d\d/.test(t.date) ? t.date.slice(0, 7) : String(t.year);
      (groups[key] = groups[key] || []).push(t);
    });
    var keys = Object.keys(groups).sort().reverse();
    var max = Math.max.apply(null, keys.map(function (k) { return groups[k].length; }));
    return '<div class="timeline">' + keys.map(function (k) {
      var label = k.length === 7 ? k.replace('-', '.') : k;
      var items = groups[k];
      return '<div class="tl-row"><div class="tl-year mono">' + label + '</div>' +
        '<div class="tl-bar" title="' + label + ' · ' + items.length + '편"><span style="width:' + Math.max(6, items.length / max * 100) + '%"></span><b class="mono">' + items.length + '</b></div>' +
        '<div class="tl-items">' + items.map(function (t) {
          return '<button type="button" class="tl-item ' + (t.kind === 'movie' ? 'is-movie' : 'is-drama') + '" data-open="' + t.id + '">' + esc(t.title) + '</button>';
        }).join('') + '</div></div>';
    }).join('') + '</div><p class="tl-legend mono"><span class="lg lg-movie"></span>영화 <span class="lg lg-drama"></span>드라마 · 2026년은 월별, 이전 작품은 연도별로 묶었습니다.</p>';
  }

  function mapHTML(list) {
    var c = {};
    list.forEach(function (t) { t.genres.forEach(function (g) { c[g] = (c[g] || 0) + 1; }); });
    var arr = Object.keys(c).map(function (g) { return [g, c[g]]; }).sort(function (a, b) { return b[1] - a[1]; });
    if (!arr.length) return '<div class="empty">일치하는 작품이 없어요.</div>';
    var max = arr[0][1];
    return '<p class="map-lead">현재 조건의 작품 ' + list.length + '편을 장르별로 나눴습니다. 칸이 크고 진할수록 작품이 많아요. 장르를 누르면 목록으로 이동합니다.</p>' +
      '<div class="gmap">' + arr.map(function (a) {
        var r = a[1] / max, step = r > 0.66 ? 4 : r > 0.4 ? 3 : r > 0.2 ? 2 : 1;
        return '<button type="button" class="gm-tile gm-' + step + '" style="flex-grow:' + a[1] + '" data-genre="' + esc(a[0]) + '" title="' + esc(a[0]) + ' · ' + a[1] + '편">' +
          '<span class="gm-name">' + esc(a[0]) + '</span><span class="gm-n mono">' + a[1] + '편</span></button>';
      }).join('') + '</div>';
  }

  /* 버튼 상태(찜·봤어요·비교)와 상단 카운터 동기화 */
  function syncAll() {
    $$('[data-fav]').forEach(function (b) { var on = fav.has(b.getAttribute('data-fav')); b.setAttribute('aria-pressed', on); b.firstChild.textContent = on ? '♥' : '♡'; });
    $$('[data-seen]').forEach(function (b) { b.setAttribute('aria-pressed', seen.has(b.getAttribute('data-seen'))); });
    $$('[data-cmp]').forEach(function (b) { b.setAttribute('aria-pressed', cmp.indexOf(b.getAttribute('data-cmp')) >= 0); });
    $$('.ticket').forEach(function (el) { el.classList.toggle('is-seen', seen.has(el.id)); });
    $('#favCount').textContent = fav.size;
    var tray = $('#cmpTray');
    tray.hidden = cmp.length === 0;
    tray.querySelector('.cmp-names').innerHTML = cmp.map(function (id) { return '<span>' + esc(BY_ID[id] ? BY_ID[id].title : '') + '</span>'; }).join('<i>vs</i>') + (cmp.length < 2 ? '<em>한 편 더 담아주세요</em>' : '');
    tray.querySelector('[data-action="compare"]').disabled = cmp.length < 2;
  }

  /* ---------- 모달 ---------- */
  var dlg = $('#modal'), body = $('#modalBody');
  function openModal(html, cls) {
    body.innerHTML = html;
    dlg.className = 'modal ' + (cls || '');
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
    body.scrollTop = 0;
    syncAll();
  }
  function closeModal() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeModal(); });

  function similar(t, n) {
    return TITLES.filter(function (x) { return x.id !== t.id; }).map(function (x) {
      var s = 0;
      x.genres.forEach(function (g) { if (t.genres.indexOf(g) >= 0) s += 2; });
      if (C.hasActors(t)) x.actors.forEach(function (a) { if (t.actors.indexOf(a) >= 0) s += 3; });
      if (t.by && t.by !== '—' && x.by === t.by) s += 3;
      if (x.kind === t.kind) s += 1;
      if (x.era === t.era) s += 0.5;
      return [x, s];
    }).filter(function (p) { return p[1] >= 3; })
      .sort(function (a, b) { return b[1] - a[1] || (b[0].rating || 0) - (a[0].rating || 0); })
      .slice(0, n || 6).map(function (p) { return p[0]; });
  }

  function mini(t) {
    return '<button type="button" class="mini" data-open="' + t.id + '"><span class="mini-k ' + (t.kind === 'movie' ? 'k-movie' : 'k-drama') + '">' + (t.kind === 'movie' ? '영화' : '드라마') + '</span>' +
      '<b>' + esc(t.title) + '</b><span class="mono">' + t.year + (t.rating ? ' · ★' + t.rating.toFixed(1) : '') + ' · ' + esc(t.plat) + '</span></button>';
  }

  function actionBar(t) {
    return '<div class="d-actions">' +
      '<button type="button" class="t-act" data-fav="' + t.id + '"><span>♡</span> 찜</button>' +
      '<button type="button" class="t-act" data-seen="' + t.id + '"><span>✓</span> 봤어요</button>' +
      '<button type="button" class="t-act" data-cmp="' + t.id + '"><span>⚖</span> 비교 담기</button>' +
      '<a class="t-naver" href="' + C.naverUrl(t) + '" target="_blank" rel="nofollow noopener noreferrer">네이버 ↗</a></div>';
  }

  function trailerHTML(t) {
    if (t.trailer) {
      return '<div class="trailer" data-yt="' + esc(t.trailer) + '"><button type="button" class="trailer-play" data-action="play">▶ 예고편 재생 <small>(YouTube)</small></button></div>';
    }
    return '<p class="trailer-none">공식 예고편 링크 확인 필요 · <a href="' + C.trailerSearchUrl(t) + '" target="_blank" rel="nofollow noopener noreferrer">YouTube에서 예고편 찾기 ↗</a></p>';
  }

  function openDetail(id) {
    var t = BY_ID[id]; if (!t) return;
    var len = C.lengthLabel(t) || '확인 필요';
    var rows = [
      ['종류', t.kind === 'movie' ? '영화' : '드라마'],
      ['공개', t.date || t.year],
      ['연출', t.by && t.by !== '—' ? t.by : '확인 필요'],
      [t.kind === 'movie' ? '러닝타임' : '회차', len],
      ['연령 등급', C.ageLabel(t.age) || '확인 필요'],
      ['평점·지표', t.rating != null ? '★ ' + t.rating.toFixed(1) + ' (편집 평점)' : (t.metric || '정보 집계 중')],
      ['볼 수 있는 곳', t.plat]
    ];
    var actors = C.hasActors(t) ? t.actors.map(function (a) { return '<button type="button" class="pill" data-actor="' + esc(a) + '">' + esc(a) + '</button>'; }).join('') : '<span class="muted">출연진 확인 필요</span>';
    var sim = similar(t, 6);
    openModal(
      '<p class="d-eyebrow mono">' + (t.era === '2026' ? '2026 최신' : '오래된 명작') + ' · ' + t.genres.map(esc).join(' · ') + '</p>' +
      '<h2 class="d-title">' + esc(t.title) + '</h2>' +
      '<p class="d-desc">' + esc(t.desc) + '</p>' + actionBar(t) +
      '<dl class="d-meta">' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' +
      '<h3 class="d-h">출연진 <small>이름을 누르면 이 배우가 나온 다른 작품</small></h3><div class="pills">' + actors + '</div>' +
      '<h3 class="d-h">예고편</h3>' + trailerHTML(t) +
      '<h3 class="d-h">비슷한 작품</h3>' + (sim.length ? '<div class="minis">' + sim.map(mini).join('') + '</div>' : '<p class="muted">비슷한 작품을 찾지 못했어요.</p>'),
      'm-detail');
    try { history.replaceState(null, '', '#' + t.id); } catch (e) {}
  }

  function openActor(name) {
    var works = TITLES.filter(function (t) { return t.actors.indexOf(name) >= 0; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var co = {};
    works.forEach(function (t) { t.actors.forEach(function (a) { if (a !== name) co[a] = (co[a] || 0) + 1; }); });
    var coList = Object.keys(co).filter(function (a) { return co[a] >= 2; }).sort(function (a, b) { return co[b] - co[a]; });
    openModal(
      '<p class="d-eyebrow mono">배우 연결 탐색</p><h2 class="d-title">' + esc(name) + ' <small class="mono">' + works.length + '편</small></h2>' +
      '<div class="minis">' + works.map(mini).join('') + '</div>' +
      (coList.length ? '<h3 class="d-h">자주 함께 나온 배우</h3><div class="pills">' + coList.map(function (a) { return '<button type="button" class="pill" data-actor="' + esc(a) + '">' + esc(a) + ' · ' + co[a] + '</button>'; }).join('') + '</div>' : '') +
      '<p class="muted small">이 사이트에 등록된 145편 안에서만 찾습니다.</p>',
      'm-actor');
  }

  function openRandom() {
    var pool = filtered().filter(function (t) { return !seen.has(t.id); });
    if (!pool.length) pool = filtered();
    if (!pool.length) { openModal('<h2 class="d-title">뽑을 작품이 없어요</h2><p>필터를 조금 풀어보세요.</p>'); return; }
    var t = pool[Math.floor(Math.random() * pool.length)];
    openDetail(t.id);
    body.insertAdjacentHTML('afterbegin', '<div class="rand-bar"><span class="mono">🎲 지금 조건 ' + pool.length + '편 중 랜덤 · 봤어요 표시한 작품은 빼고 뽑아요</span><button type="button" class="btn" data-action="random">다시 뽑기</button></div>');
  }

  /* ---------- 퀴즈형 추천 ---------- */
  var QUIZ = [
    { q: '누구와 보나요?', a: [['solo', '혼자'], ['date', '연인·친구와'], ['family', '가족과']] },
    { q: '지금 어떤 기분이에요?', a: [['light', '가볍게 웃고 싶어요'], ['tense', '긴장감 넘치는 게 좋아요'], ['moving', '여운이 남는 이야기'], ['flutter', '설레고 싶어요']] },
    { q: '시간은 얼마나 있나요?', a: [['one', '두 시간쯤, 한 편'], ['binge', '주말 내내 몰아보기'], ['any', '상관없어요']] }
  ];
  var MOOD_G = {
    light: ['코미디', '블랙코미디', '청춘', '힐링', '가족', '뮤지컬', '애니메이션', '로맨스'],
    tense: ['스릴러', '범죄', '미스터리', '호러', '좀비', '서바이벌', '느와르', '첩보', '액션'],
    moving: ['드라마', '멜로', '휴먼드라마', '시대극', '옴니버스'],
    flutter: ['로맨스', '멜로', '청춘', '판타지']
  };
  var DARK = ['호러', '좀비', '느와르', '복수', '서바이벌'];
  var quizAns = [];
  function quizStep() {
    var i = quizAns.length;
    if (i >= QUIZ.length) return quizResult();
    var Q = QUIZ[i];
    openModal('<p class="d-eyebrow mono">3문항 추천 · ' + (i + 1) + '/3</p><h2 class="d-title">' + Q.q + '</h2>' +
      '<div class="quiz-opts">' + Q.a.map(function (a) { return '<button type="button" class="btn quiz-opt" data-quiz="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      (i ? '<button type="button" class="linkbtn" data-action="quiz-back">← 이전 질문</button>' : ''), 'm-quiz');
  }
  function quizResult() {
    var who = quizAns[0], mood = quizAns[1], time = quizAns[2];
    var scored = TITLES.filter(function (t) {
      if (seen.has(t.id)) return false;
      if (time === 'one' && t.kind !== 'movie') return false;
      if (time === 'binge' && t.kind !== 'drama') return false;
      if (who === 'family' && (t.age === '19' || t.genres.some(function (g) { return DARK.indexOf(g) >= 0; }))) return false;
      return true;
    }).map(function (t) {
      var s = 0;
      t.genres.forEach(function (g) { if (MOOD_G[mood].indexOf(g) >= 0) s += 3; });
      if (who === 'date' && t.genres.some(function (g) { return g === '로맨스' || g === '멜로'; })) s += 2;
      if (who === 'family' && t.genres.some(function (g) { return ['가족', '코미디', '애니메이션', '힐링'].indexOf(g) >= 0; })) s += 2;
      if (who === 'family' && (t.age === 'all' || t.age === '12')) s += 2;
      if (t.rating) s += (t.rating - 8) * 1.5;
      if (fav.has(t.id)) s += 1;
      s += Math.random() * 1.2; // 같은 점수끼리는 매번 조금씩 다르게
      return [t, s];
    }).filter(function (p) { return p[1] >= 3; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3).map(function (p) { return p[0]; });
    var summary = QUIZ.map(function (Q, i) { return Q.a.filter(function (a) { return a[0] === quizAns[i]; })[0][1]; }).join(' · ');
    openModal('<p class="d-eyebrow mono">3문항 추천 결과</p><h2 class="d-title">이 세 편을 골라봤어요</h2><p class="muted">' + esc(summary) + '</p>' +
      (scored.length ? '<div class="minis minis-big">' + scored.map(mini).join('') + '</div>' : '<p>조건에 맞는 작품을 찾지 못했어요. 다른 답으로 다시 해보세요.</p>') +
      '<div class="d-actions"><button type="button" class="btn" data-action="quiz">처음부터 다시</button><button type="button" class="btn btn-ghost" data-action="quiz-again">같은 답으로 다른 추천</button></div>', 'm-quiz');
  }

  /* ---------- 비교 ---------- */
  function openCompare() {
    if (cmp.length < 2) return;
    var a = BY_ID[cmp[0]], b = BY_ID[cmp[1]];
    var same = function (x, y) { return x.filter(function (v) { return y.indexOf(v) >= 0; }); };
    var cg = same(a.genres, b.genres), ca = C.hasActors(a) && C.hasActors(b) ? same(a.actors, b.actors) : [], co = same(a.ott, b.ott);
    var tagList = function (arr, common) { return arr.length ? arr.map(function (v) { return '<span class="' + (common.indexOf(v) >= 0 ? 'hl' : '') + '">' + esc(v) + '</span>'; }).join(', ') : '확인 필요'; };
    var rows = [
      ['종류', function (t) { return t.kind === 'movie' ? '영화' : '드라마'; }],
      ['공개', function (t) { return esc(t.date || t.year); }],
      ['평점', function (t) { return t.rating != null ? '★ ' + t.rating.toFixed(1) : '<span class="muted">별점 없음 (2026 신작)</span>'; }],
      ['관객 수', function (t) { return t.audience ? esc(t.audience) : '<span class="muted">' + (t.kind === 'drama' ? '해당 없음' : '확인 필요') + '</span>'; }],
      ['기타 지표', function (t) { return t.metric ? esc(t.metric) : '—'; }],
      ['러닝타임·회차', function (t) { return C.lengthLabel(t) || '<span class="muted">확인 필요</span>'; }],
      ['연령 등급', function (t) { return C.ageLabel(t.age) || '<span class="muted">확인 필요</span>'; }],
      ['OTT·채널', function (t) { return tagList(t.ott, co); }],
      ['연출', function (t) { return t.by && t.by !== '—' ? esc(t.by) : '<span class="muted">확인 필요</span>'; }],
      ['출연진', function (t) { return C.hasActors(t) ? tagList(t.actors, ca) : '<span class="muted">확인 필요</span>'; }],
      ['장르', function (t) { return tagList(t.genres, cg); }]
    ];
    openModal('<p class="d-eyebrow mono">두 작품 나란히 비교</p>' +
      '<table class="cmp-table"><thead><tr><th></th><th><button type="button" class="linkbtn" data-open="' + a.id + '">' + esc(a.title) + '</button></th><th><button type="button" class="linkbtn" data-open="' + b.id + '">' + esc(b.title) + '</button></th></tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1](a) + '</td><td>' + r[1](b) + '</td></tr>'; }).join('') +
      '</tbody></table><p class="muted small"><span class="hl">밑줄</span>은 두 작품에 공통인 항목입니다.</p>' +
      '<div class="d-actions"><button type="button" class="btn btn-ghost" data-action="cmp-clear">비교 목록 비우기</button></div>', 'm-compare');
  }

  function openMine() {
    var favs = TITLES.filter(function (t) { return fav.has(t.id); });
    var seens = TITLES.filter(function (t) { return seen.has(t.id); });
    openModal('<p class="d-eyebrow mono">내 목록 · 이 브라우저에만 저장</p><h2 class="d-title">♡ 찜한 작품 ' + favs.length + '편</h2>' +
      (favs.length ? '<div class="minis">' + favs.map(mini).join('') + '</div>' : '<p class="muted">카드의 ♡ 찜 버튼을 누르면 여기에 모입니다.</p>') +
      '<h3 class="d-h">✓ 봤어요 ' + seens.length + '편</h3>' +
      (seens.length ? '<div class="minis">' + seens.map(mini).join('') + '</div>' : '<p class="muted">본 작품에 ✓ 표시를 해두면 랜덤·퀴즈 추천에서 빠집니다.</p>'),
      'm-mine');
  }

  /* ---------- 이벤트 (위임) ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-fav],[data-seen],[data-cmp],[data-open],[data-actor],[data-action],[data-quiz],[data-genre],[data-view]');
    if (!el) return;
    if (el.hasAttribute('data-fav')) return toggle(fav, 'sang.fav', el.getAttribute('data-fav'));
    if (el.hasAttribute('data-seen')) return toggle(seen, 'sang.seen', el.getAttribute('data-seen'));
    if (el.hasAttribute('data-cmp')) return toggleCmp(el.getAttribute('data-cmp'));
    if (el.hasAttribute('data-open')) return openDetail(el.getAttribute('data-open'));
    if (el.hasAttribute('data-actor')) return openActor(el.getAttribute('data-actor'));
    if (el.hasAttribute('data-quiz')) { quizAns.push(el.getAttribute('data-quiz')); return quizStep(); }
    if (el.hasAttribute('data-genre')) { st.view = 'list'; setFilter('genre', el.getAttribute('data-genre')); $('#results').scrollIntoView({ behavior: 'smooth' }); return; }
    if (el.hasAttribute('data-view')) { st.view = el.getAttribute('data-view'); return render(); }
    var act = el.getAttribute('data-action');
    if (act === 'close') return closeModal();
    if (act === 'random') return openRandom();
    if (act === 'quiz') { quizAns = []; return quizStep(); }
    if (act === 'quiz-back') { quizAns.pop(); return quizStep(); }
    if (act === 'quiz-again') return quizResult();
    if (act === 'compare') return openCompare();
    if (act === 'cmp-clear') { cmp = []; try { sessionStorage.removeItem('sang.cmp'); } catch (er) {} syncAll(); return closeModal(); }
    if (act === 'mine') return openMine();
    if (act === 'reset') {
      Object.keys(st).forEach(function (k) { if (k !== 'view') st[k] = 'all'; });
      $('#searchInput').value = ''; buildChips(); return render();
    }
    if (act === 'play') {
      var box = el.closest('.trailer'), id = box.getAttribute('data-yt');
      box.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0" title="예고편" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>';
    }
  });
  dlg.addEventListener('close', function () {
    if (/^#t-/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
  });

  /* ---------- 시작 ---------- */
  function start(data, moods) {
    TITLES = data; MOODS = moods || [];
    TITLES.forEach(function (t) { BY_ID[t.id] = t; });
    $('#metaTotal').textContent = TITLES.length;
    $('#metaMovie').textContent = TITLES.filter(function (t) { return t.kind === 'movie'; }).length;
    $('#metaDrama').textContent = TITLES.filter(function (t) { return t.kind === 'drama'; }).length;
    try { var q0 = new URLSearchParams(location.search).get('q'); if (q0) $('#searchInput').value = q0; } catch (e) {}
    buildChips();
    render();
    $('#searchInput').addEventListener('input', render);
    $('#appControls').hidden = false;
    var h = location.hash.slice(1);
    if (BY_ID[h]) {
      var card = document.getElementById(h);
      if (card) { card.scrollIntoView({ block: 'center' }); card.classList.add('flash'); }
      openDetail(h);
    }
  }

  Promise.all([
    fetch('/data/titles.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
    fetch('/data/moods.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; })
  ]).then(function (res) { start(res[0], res[1]); })
    .catch(function (err) {
      /* 데이터를 못 받으면 미리 그려 둔 정적 카드를 그대로 둡니다 */
      console.warn('작품 데이터를 불러오지 못했습니다:', err);
    });
})();
