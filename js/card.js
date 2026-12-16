/* 오늘의 상영표 — 작품 카드 템플릿 (브라우저와 _tools/build.mjs가 함께 사용) */
(function (root) {
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function hasActors(t) { return t.actors && t.actors.length && t.actors[0] !== '확인필요'; }
  function naverUrl(t) { return 'https://search.naver.com/search.naver?query=' + encodeURIComponent(t.title + ' ' + (t.kind === 'movie' ? '영화' : '드라마')); }
  function trailerSearchUrl(t) { return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(t.title + ' ' + (t.kind === 'movie' ? '영화' : '드라마') + ' 예고편'); }
  function ageLabel(a) {
    if (!a) return '';
    return a === 'all' ? '전체관람가' : a === '19' ? '청소년관람불가' : a + '세 이상';
  }
  function lengthLabel(t) {
    if (t.kind === 'movie') return t.runtime ? t.runtime + '분' : '';
    return t.episodes ? t.episodes + '부작' : '';
  }
  function footLeft(t) {
    if (t.rating !== null && t.rating !== undefined) return '<div class="t-rating"><span class="star">★</span>' + Number(t.rating).toFixed(1) + '</div>';
    if (t.metric) return '<div class="t-rating t-metric">' + esc(t.metric) + '</div>';
    return '<div class="t-rating t-metric">정보 집계 중</div>';
  }

  /* opts.static: 큐레이션 페이지처럼 버튼 없이 링크만 두는 카드 */
  function cardHTML(t, opts) {
    opts = opts || {};
    var kindLabel = t.kind === 'movie' ? '영화' : '드라마';
    var kindClass = t.kind === 'movie' ? 'k-movie' : 'k-drama';
    var byLine = (t.by && t.by !== '—') ? '연출 ' + esc(t.by) : '';
    var actors = hasActors(t)
      ? (opts.static ? esc(t.actors.join(', ')) : t.actors.map(function (a) { return '<button type="button" class="t-actor" data-actor="' + esc(a) + '">' + esc(a) + '</button>'; }).join(', '))
      : '출연진 확인 필요';
    var genres = (t.genres || []).filter(Boolean).map(function (g) { return '<span class="t-genre">' + esc(g) + '</span>'; }).join('');
    var badges = [lengthLabel(t), ageLabel(t.age)].filter(Boolean).map(function (b) { return '<span class="t-badge">' + esc(b) + '</span>'; }).join('');
    var title = opts.static
      ? '<a href="/#' + t.id + '">' + esc(t.title) + '</a>'
      : '<button type="button" class="t-open" data-open="' + t.id + '">' + esc(t.title) + '</button>';
    var actions = opts.static
      ? '<div class="t-links"><a class="t-naver" href="' + naverUrl(t) + '" target="_blank" rel="nofollow noopener noreferrer">네이버에서 검색 ↗</a></div>'
      : '<div class="t-actions">' +
          '<button type="button" class="t-act" data-fav="' + t.id + '" aria-pressed="false" title="찜하기"><span aria-hidden="true">♡</span> 찜</button>' +
          '<button type="button" class="t-act" data-seen="' + t.id + '" aria-pressed="false" title="봤어요"><span aria-hidden="true">✓</span> 봤어요</button>' +
          '<button type="button" class="t-act" data-cmp="' + t.id + '" aria-pressed="false" title="비교 담기"><span aria-hidden="true">⚖</span> 비교</button>' +
          '<a class="t-naver" href="' + naverUrl(t) + '" target="_blank" rel="nofollow noopener noreferrer" aria-label="' + esc(t.title) + ' 네이버 검색 (새 창)">네이버 ↗</a>' +
        '</div>';
    return '<article class="ticket" id="' + t.id + '">' +
      '<div class="t-head"><span class="t-kind ' + kindClass + '">' + kindLabel + '</span>' + badges + '<span class="t-year mono">' + t.year + '</span></div>' +
      '<h3 class="t-title">' + title + '</h3>' +
      '<div class="t-info mono">' + byLine + '</div>' +
      '<div class="t-info mono">출연 ' + actors + '</div>' +
      '<div class="t-desc">' + esc(t.desc) + '</div>' +
      '<div class="t-genres">' + genres + '</div>' +
      '<div class="t-foot">' + footLeft(t) + '<div class="t-plat mono">' + esc(t.plat) + '</div></div>' +
      actions +
      '</article>';
  }

  root.SangCard = { esc: esc, cardHTML: cardHTML, naverUrl: naverUrl, trailerSearchUrl: trailerSearchUrl, ageLabel: ageLabel, lengthLabel: lengthLabel, hasActors: hasActors };
})(typeof window !== 'undefined' ? window : globalThis);
