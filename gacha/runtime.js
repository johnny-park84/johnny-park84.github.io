/* 작은 화면 엔진: 보드 템플릿({{값}}, sc-if, sc-for)을 Preact로 그려 줌 */
(function () {
  var P = window.preact, h = P.h;

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p) {
    var next = typeof p === 'function' ? p(this.state) : p;
    Object.assign(this.state, next || {});
    if (this.__host) this.__host.schedule();
  };
  window.DCLogic = DCLogic;

  var WHOLE = /^\{\{\s*([A-Za-z_$][\w$.]*)\s*\}\}$/;
  var PART = /\{\{\s*([A-Za-z_$][\w$.]*)\s*\}\}/g;

  function lookup(path, scope) {
    var parts = path.split('.');
    var v = scope;
    for (var i = 0; i < parts.length; i++) {
      if (v == null) return undefined;
      v = v[parts[i]];
    }
    return v;
  }
  function attrValue(raw, scope) {
    var m = raw.match(WHOLE);
    if (m) return lookup(m[1], scope);
    if (raw.indexOf('{{') < 0) return raw;
    return raw.replace(PART, function (_, p) { var v = lookup(p, scope); return v == null ? '' : String(v); });
  }

  /* 템플릿 노드를 "scope를 받아 vnode 목록을 돌려주는 함수"로 바꿈 */
  function compile(node) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (!t.trim() && t.indexOf('\n') >= 0) return null;
      if (t.indexOf('{{') < 0) return function () { return [t]; };
      return function (scope) { return [attrValue(t, scope)]; };
    }
    if (node.nodeType !== 1) return null;
    var tag = node.localName;
    var kids = compileChildren(node);
    if (tag === 'sc-if') {
      var cond = node.getAttribute('value') || '';
      /* 항상 한 덩어리로 돌려줘야 뒤에 오는 형제 요소의 자리가 밀리지 않음 */
      return function (scope) { return [h(P.Fragment, null, attrValue(cond, scope) ? kids(scope) : null)]; };
    }
    if (tag === 'sc-for') {
      var listExpr = node.getAttribute('list') || '', as = node.getAttribute('as') || 'item';
      return function (scope) {
        var list = attrValue(listExpr, scope) || [];
        var out = [];
        for (var i = 0; i < list.length; i++) {
          var sc = Object.create(scope); sc[as] = list[i];
          var it = list[i], key = (it && typeof it === 'object' && (it.id != null ? it.id : it.key)) ;
          out.push(h(P.Fragment, { key: key != null ? 'k' + key : 'i' + i }, kids(sc)));
        }
        return [h(P.Fragment, null, out)];
      };
    }
    var attrs = [];
    for (var a = 0; a < node.attributes.length; a++) {
      var at = node.attributes[a];
      if (at.name.indexOf('hint-') === 0) continue;
      attrs.push([at.name, at.value]);
    }
    return function (scope) {
      var props = {};
      for (var k = 0; k < attrs.length; k++) {
        var name = attrs[k][0], v = attrValue(attrs[k][1], scope);
        if (name.indexOf('on') === 0 && typeof v !== 'function') continue;
        props[name] = v;
      }
      return [h.apply(null, [tag, props].concat(kids(scope)))];
    };
  }
  function compileChildren(node) {
    var fs = [];
    var ch = node.localName === 'template' ? node.content.childNodes : node.childNodes;
    for (var i = 0; i < ch.length; i++) { var f = compile(ch[i]); if (f) fs.push(f); }
    return function (scope) {
      var out = [];
      for (var i = 0; i < fs.length; i++) { var r = fs[i](scope); for (var j = 0; j < r.length; j++) out.push(r[j]); }
      return out;
    };
  }

  window.mountBoard = function (opts) {
    var tpl = document.getElementById(opts.template);
    var render = compileChildren(tpl);
    var Comp = opts.component;
    var inst = new Comp(opts.props || {});
    var stage = document.getElementById(opts.stage);
    var queued = false;
    var host = {
      schedule: function () {
        if (queued) return; queued = true;
        Promise.resolve().then(function () { queued = false; host.draw(); });
      },
      draw: function () {
        var vals = inst.renderVals ? inst.renderVals() : {};
        P.render(h(P.Fragment, null, render(vals)), stage);
      }
    };
    inst.__host = host;
    window.__board = inst;
    host.draw();
    if (inst.componentDidMount) inst.componentDidMount();
    window.addEventListener('pagehide', function () { if (inst.componentWillUnmount) inst.componentWillUnmount(); });

    /* 1280x800 화면을 기기 크기에 맞게 늘이고 줄이기 */
    var W = opts.width || 1280, H = opts.height || 800;
    /* 버튼줄이 잠깐 올라와 가로나 세로 한쪽만 조금 줄 때는 잠시 크기를 유지하고, 계속 줄어 있으면 다시 맞춤.
       배율이 바뀐 경우(가로세로가 같이 줄거나 화면 밀도가 바뀜)에는 바로 다시 맞춤.
       브라우저가 화면을 확대해도 보이는 영역에 맞춰 거꾸로 줄여서 늘 같은 크기로 보이게 함. */
    var keep = null, keepTimer = null, vv = window.visualViewport, maxZoom = 1, info = null, last = 0;
    function fit(force) {
      var w = window.innerWidth, hh = window.innerHeight, d = window.devicePixelRatio || 1, z = vv ? vv.scale : 1;
      var smaller = keep && keep.d === d && w <= keep.w && hh <= keep.h && w >= keep.w * 0.8 && hh >= keep.h * 0.8 &&
        (w < keep.w - 1) !== (hh < keep.h - 1);
      clearTimeout(keepTimer);
      if (smaller && force !== true) { keepTimer = setTimeout(function () { fit(true); }, 5000); w = keep.w; hh = keep.h; }
      else keep = { w: w, h: hh, d: d };
      var ox = 0, oy = 0;
      if (z > 1.01) { w = vv.width; hh = vv.height; ox = vv.offsetLeft; oy = vv.offsetTop; }
      var sc = Math.min(w / W, hh / H);
      stage.style.transform = 'translate(' + (ox + (w - W * sc) / 2) + 'px,' + (oy + (hh - H * sc) / 2) + 'px) scale(' + sc + ')';
      last = sc; if (z > maxZoom) maxZoom = z;
      show();
    }
    /* 테스트 모드에서만: 확대 원인을 가리기 위한 화면 상태 글 */
    function show() {
      var on = false; try { on = !!(JSON.parse(localStorage.getItem('rewardOpts') || '{}') || {}).test; } catch (e) {}
      if (!on) { if (info) { info.remove(); info = null; } return; }
      if (!info) {
        info = document.createElement('div');
        info.id = 'zoominfo';
        info.style.cssText = 'position:absolute;left:8px;bottom:4px;z-index:99;font:14px sans-serif;color:#2A1E10;background:rgba(255,255,255,.85);padding:2px 8px;border-radius:8px;pointer-events:none';
        document.body.appendChild(info);
      }
      if (vv) { info.style.bottom = 'auto'; info.style.transformOrigin = '0 100%'; info.style.whiteSpace = 'nowrap'; info.style.left = (vv.offsetLeft + 8 / vv.scale) + 'px'; info.style.top = (vv.offsetTop + vv.height - 24) + 'px'; info.style.transform = 'scale(' + (1 / vv.scale) + ')'; }
      var mode = ['fullscreen', 'standalone', 'minimal-ui', 'browser'].filter(function (m) { return window.matchMedia('(display-mode: ' + m + ')').matches; })[0] || '?';
      var cr = (navigator.userAgent.match(/(SamsungBrowser|Chrome)\/(\d+)/) || []);
      info.textContent = '창 ' + window.innerWidth + 'x' + window.innerHeight + ' | 기기 ' + screen.width + 'x' + screen.height + ' | 밀도 ' + (+(window.devicePixelRatio || 1).toFixed(2)) +
        ' | 확대 ' + (vv ? vv.scale.toFixed(2) : '?') + ' (최고 ' + maxZoom.toFixed(2) + ') | 게임 ' + last.toFixed(3) + ' | ' + mode + ' ' + (cr[1] || '') + (cr[2] || '');
    }
    window.addEventListener('resize', fit);
    if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    setInterval(show, 1000);
    fit();
  };
})();
