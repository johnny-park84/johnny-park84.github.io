/* 태블릿 뒤로가기 버튼: 지나간 화면으로 돌아가지 않게 하고(코인이 되살아나는 문제), 각 게임의 onBack()이 대신 처리함 */
(function () {
  var page = location.pathname.split('/').pop() || 'index.html', leaving = null, toastT = 0;
  if (!/^(index|fishing|forest|soup)\.html$/.test(page)) return;
  function guarded() { return !!(history.state && history.state.guard); }
  function arm() { if (!guarded()) history.pushState({ guard: 1 }, ''); }
  function go(url) {
    if (leaving) return; leaving = url;
    if (guarded()) { history.back(); setTimeout(function () { location.replace(url); }, 500); } else location.replace(url);
  }
  window.__go = go;
  /* 지갑과 맞지 않는 게임 화면(이미 끝난 게임, 다른 게임)은 게임 고르기로 */
  try {
    var need = { 'fishing.html': 'fish', 'forest.html': 'soup', 'soup.html': 'soup' }[page], w = JSON.parse(localStorage.getItem('rewardToday') || 'null');
    if (need && (!w || w.game !== need || w.back)) { if (w && !w.back) { w.back = true; localStorage.setItem('rewardToday', JSON.stringify(w)); } leaving = 'index.html'; location.replace('index.html'); return; }
  } catch (e) {}
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
  arm();
  function toast() {
    var t = document.getElementById('backToast');
    if (!t) { t = document.createElement('div'); t.id = 'backToast'; t.textContent = '한 번 더 누르면 앱이 닫혀요'; t.style.cssText = "position:fixed;left:50%;bottom:36px;transform:translateX(-50%);z-index:999;background:#2A1E10;color:#fff;padding:12px 26px;border-radius:26px;font:20px 'Jua',sans-serif;pointer-events:none"; document.body.appendChild(t); }
    t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = 'none'; arm(); }, 2500);
  }
  window.addEventListener('popstate', function () {
    if (leaving) { location.replace(leaving); return; }
    if (guarded()) return;
    var b = window.__board, handled = true;
    try { if (b && b.onBack) handled = b.onBack() !== false; } catch (e) {}
    if (leaving) return;
    if (handled) arm(); else toast();
  });
  document.addEventListener('pointerup', function () { if (!leaving) arm(); }, true);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented) return;
    var h = a.getAttribute('href'); if (/^[a-z]+\.html$/.test(h)) { e.preventDefault(); go(h); }
  });
})();
