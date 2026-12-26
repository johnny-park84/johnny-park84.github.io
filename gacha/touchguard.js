/* 연속 탭 확대 막기: 빠르게 이어진 탭은 브라우저의 확대 동작으로 넘기지 않고 직접 클릭으로 처리 */
(function () {
  var lastEnd = 0, lastTarget = null, cur = null, QUICK = 600, FREE = 'input,textarea,select';
  function scroller(el) {
    for (; el && el !== document.body && el.nodeType === 1; el = el.parentElement) {
      var o = getComputedStyle(el).overflowY;
      if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true;
    }
    return false;
  }
  function stop(e) { if (e.cancelable) e.preventDefault(); }
  var opt = { passive: false, capture: true };
  document.addEventListener('touchstart', function (e) {
    var el = e.target.nodeType === 1 ? e.target : e.target.parentElement;
    if (e.touches.length > 1) { stop(e); if (cur) cur.multi = true; return; }
    var t = e.touches[0], free = !!(el && el.closest(FREE));
    cur = { el: el, x: t.clientX, y: t.clientY, moved: false, multi: false, free: free, scroll: scroller(el), quick: !free && e.timeStamp - lastEnd < QUICK };
    if (cur.quick) stop(e);
  }, opt);
  document.addEventListener('touchmove', function (e) {
    var t = e.touches[0];
    if (cur && Math.hypot(t.clientX - cur.x, t.clientY - cur.y) > 15) cur.moved = true;
    if (e.touches.length > 1 || !cur || cur.quick || !(cur.free || cur.scroll)) stop(e);
  }, opt);
  document.addEventListener('touchend', function (e) {
    var c = cur; lastEnd = e.timeStamp;
    if (e.touches.length) return;
    cur = null;
    if (!c || !c.quick) return;
    stop(e);
    if (c.moved || c.multi || !c.el || !c.el.isConnected) return;
    var b = c.el.closest('button,a,label,[role=button]') || c.el;
    if (!b.disabled) c.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: c.x, clientY: c.y }));
  }, opt);
  document.addEventListener('touchcancel', function (e) { cur = null; lastEnd = e.timeStamp; }, opt);
  document.addEventListener('dblclick', stop, opt);
})();
