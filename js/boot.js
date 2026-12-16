/* 오늘의 상영표 — 모든 페이지 <head>에서 가장 먼저 불러오는 스크립트
   1) 다크모드 깜빡임 방지  2) 광고 동의(맞춤 광고 끄기) 반영  3) Google 동의 관리(CMP) 연결
   4) 쿠키 안내 배너  5) 테마 토글 버튼  6) PWA 서비스 워커 등록 */
(function () {
  var doc = document.documentElement;
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  /* 1) 테마: 저장값 > 시스템 설정 */
  var saved = LS.get('theme');
  var sysDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var theme = saved || (sysDark ? 'dark' : 'light');
  doc.setAttribute('data-theme', theme);

  /* 2) 맞춤 광고 끄기: AdSense 요청 전에 비개인화 광고로 설정 */
  var adPref = LS.get('adConsent'); // 'all' | 'npa' | null
  window.adsbygoogle = window.adsbygoogle || [];
  if (adPref === 'npa') window.adsbygoogle.requestNonPersonalizedAds = 1;

  /* 3) Google 인증 CMP(개인정보 보호 및 메시지) 콜백 큐 — AdSense 콘솔에서 메시지를 게시하면 동작 */
  window.googlefc = window.googlefc || {};
  window.googlefc.callbackQueue = window.googlefc.callbackQueue || [];

  function setTheme(t) {
    theme = t;
    doc.setAttribute('data-theme', t);
    LS.set('theme', t);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0b0d12' : '#171b24');
    var btn = document.getElementById('themeToggle');
    if (btn) { btn.textContent = t === 'dark' ? '☀ 라이트' : '☾ 다크'; btn.setAttribute('aria-pressed', t === 'dark'); }
  }

  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }

  ready(function () {
    /* 5) 테마 토글 버튼을 상단 메뉴에 붙임 */
    var links = document.querySelector('.site-nav .links');
    if (links && !document.getElementById('themeToggle')) {
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'themeToggle'; b.className = 'theme-toggle';
      b.addEventListener('click', function () { setTheme(theme === 'dark' ? 'light' : 'dark'); });
      links.appendChild(b);
    }
    setTheme(theme);

    /* 푸터에 '광고·쿠키 설정' 링크 */
    var foot = document.querySelector('.foot-links');
    if (foot && !document.getElementById('privacySettingsLink')) {
      var a = document.createElement('a');
      a.href = '#'; a.id = 'privacySettingsLink'; a.textContent = '광고·쿠키 설정';
      a.addEventListener('click', function (e) { e.preventDefault(); openBanner(true); });
      foot.appendChild(a);
    }

    /* 4) 쿠키 안내 배너: 동의 / 맞춤 광고 끄기 / (EEA 등) Google 동의 설정 */
    if (!adPref) openBanner(false);
  });

  function openBanner(fromSettings) {
    var old = document.getElementById('consentBanner');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'consentBanner';
    el.className = 'cookie-banner show';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '광고 쿠키 설정');
    el.innerHTML =
      '<span>이 사이트는 Google AdSense 광고를 게재하며, Google 등 제3자가 쿠키로 맞춤 광고를 제공할 수 있습니다. ' +
      '찜·봤어요·테마 설정은 이 브라우저에만 저장되고 서버로 전송되지 않습니다. <a href="/privacy.html">개인정보처리방침</a></span>' +
      '<div class="cb-actions">' +
      '<button type="button" data-c="all">모두 허용</button>' +
      '<button type="button" data-c="npa" class="cb-secondary">맞춤 광고 끄기</button>' +
      (fromSettings ? '<button type="button" data-c="gfc" class="cb-secondary">Google 동의 설정</button>' : '') +
      '</div>';
    el.addEventListener('click', function (e) {
      var c = e.target.getAttribute && e.target.getAttribute('data-c');
      if (!c) return;
      if (c === 'gfc') {
        /* EEA·영국·스위스 방문자에게는 Google CMP 동의 철회/변경 창이 열림 */
        window.googlefc.callbackQueue.push(function () {
          if (window.googlefc.showRevocationMessage) window.googlefc.showRevocationMessage();
        });
        el.remove();
        return;
      }
      var changed = LS.get('adConsent') !== c;
      LS.set('adConsent', c);
      el.remove();
      if (fromSettings && changed) location.reload(); // 광고 요청을 새 설정으로 다시 받기 위해
    });
    document.body.appendChild(el);
  }

  /* 6) PWA: 서비스 워커 등록 (https 또는 localhost에서만) */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }
})();
