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
    /* 아래 시스템 버튼줄이 잠깐 올라와 창이 살짝 줄어들 때는 화면을 줄이지 않고 그대로 둠
       (가로/세로가 바뀌거나 화면 분할처럼 크게 바뀔 때만 다시 맞춤) */
    var best = {};
    function fit() {
      var w = window.innerWidth, hh = window.innerHeight, key = w >= hh ? 'L' : 'P';
      var b = best[key];
      if (b && w <= b.w && hh <= b.h && w >= b.w * 0.8 && hh >= b.h * 0.8) { w = b.w; hh = b.h; }
      else if (b && w >= b.w * 0.8 && hh >= b.h * 0.8) { best[key] = { w: Math.max(w, b.w), h: Math.max(hh, b.h) }; w = best[key].w; hh = best[key].h; }
      else best[key] = { w: w, h: hh };
      var s = Math.min(w / W, hh / H);
      stage.style.transform = 'translate(' + ((w - W * s) / 2) + 'px,' + ((hh - H * s) / 2) + 'px) scale(' + s + ')';
    }
    window.addEventListener('resize', fit);
    fit();
  };
})();
