/* ZonixStudio · interactions (no dependencies) */
(function () {
  "use strict";
  var EMAIL = "contact@zonixstudio.com";
  var d = document, de = d.documentElement, body = d.body;
  var RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtSize(b) { return b < 1024 ? b + " B" : b < 1048576 ? (b / 1024).toFixed(0) + " KB" : (b / 1048576).toFixed(1) + " MB"; }
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("on");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("on"); }, 2400);
  }
  function copy(text, msg, cb) {
    function ok() { toast(msg || "Copied"); if (cb) cb(); }
    function fallback() {
      var ta = d.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0"; body.appendChild(ta); ta.select();
      try { d.execCommand("copy"); ok(); } catch (e) { toast("Press Ctrl/Cmd + C to copy"); }
      body.removeChild(ta);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
  }
  function mailto(subject, text) {
    location.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
    toast("Opening your mail app…");
  }

  /* ---------- form delivery: Google Sheet (+ Drive for files), email as fallback ---------- */
  var SHEET_URL = "https://script.google.com/macros/s/AKfycbzaH52los28ZRMBt9v4jmKi-27JXNSCqDoVhvgHPf2rDkqYuJxpMVNuyoE5m-QXYdRD/exec";
  function readB64(f) {
    return new Promise(function (res, rej) {
      var r = new FileReader(); r.onload = function () { res({ name: f.name, type: f.type || "application/octet-stream", data: String(r.result).split(",")[1] || "" }); }; r.onerror = rej; r.readAsDataURL(f);
    });
  }
  function toSheet(formName, fields, files, hp) {
    return Promise.all((files || []).map(readB64)).then(function (enc) {
      fields["Page"] = location.pathname.split("/").pop() || "index.html";
      return fetch(SHEET_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ form: formName, fields: fields, files: enc, hp: hp || "" }), redirect: "follow" });
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.ok) throw new Error((j && j.error) || "Not saved"); return j; });
  }
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn._html = btn.innerHTML; btn.disabled = true; btn.setAttribute("aria-busy", "true"); btn.innerHTML = '<span class="spin" aria-hidden="true"></span><span>' + (label || "Sending…") + "</span>"; }
    else { btn.disabled = false; btn.removeAttribute("aria-busy"); if (btn._html) btn.innerHTML = btn._html; }
  }
  function sentState(form, title, text, onAgain) {
    var box = d.createElement("div"); box.className = "sent"; box.setAttribute("role", "status"); box.tabIndex = -1;
    box.innerHTML = '<span class="sent-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17 19 7"/></svg></span><h3></h3><p></p><button class="btn ghost sm" type="button"><span>Send another</span></button>';
    $("h3", box).textContent = title; $("p", box).textContent = text;
    form.hidden = true; form.parentNode.insertBefore(box, form); box.focus();
    var top = box.getBoundingClientRect().top + scrollY - 140; scrollTo({ top: top, behavior: RM ? "auto" : "smooth" });
    $("button", box).addEventListener("click", function () { box.remove(); form.hidden = false; if (onAgain) onAgain(); });
  }
  function hpVal(form) { var h = form.querySelector("[name=hp_site]"); return h ? h.value : ""; }

  /* ---------- page transitions: quick ink fade out, soft rise in ---------- */
  var pt = $(".pt");
  if (pt && de.classList.contains("pt-enter")) {
    requestAnimationFrame(function () { requestAnimationFrame(function () { pt.classList.add("leave"); de.classList.add("pt-in"); }); });
    setTimeout(function () { de.classList.remove("pt-enter", "pt-in"); pt.classList.remove("leave"); }, 1000);
  }
  d.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || !pt || RM || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var href = a.getAttribute("href");
    if (a.target === "_blank" || a.hasAttribute("download") || /^(mailto:|tel:|#|https?:)/.test(href)) return;
    if (!/\.html(\?|#|$)/.test(href)) return;
    var url = new URL(href, location.href);
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault(); ss("zs-pt", "1");
    pt.classList.add("go"); de.classList.add("pt-out");
    setTimeout(function () { location.href = url.href; }, 430);
  });
  addEventListener("pageshow", function (e) { if (e.persisted && pt) { pt.classList.remove("go"); de.classList.remove("pt-enter", "pt-out"); } });

  /* ---------- preloader ---------- */
  var pl = $("#pl"), started = false;
  function startPage() { if (started) return; started = true; body.classList.add("ready"); reveal(); heroIn(); }
  if (pl && !de.classList.contains("no-pl") && !RM) {
    var n = $("[data-pl-n]", pl), t0 = performance.now(), DUR = 1300, done = false;
    var finish = function () {
      if (done) return; done = true; ss("zs-seen", "1");
      pl.style.setProperty("--p", "100%"); n.textContent = "100";
      pl.classList.add("out"); setTimeout(startPage, 650); setTimeout(function () { pl.remove(); }, 1250);
    };
    (function tick(now) {
      if (done) return;
      var p = Math.min(1, (now - t0) / DUR), e = 1 - Math.pow(1 - p, 2.2);
      n.textContent = String(Math.round(e * 100)).padStart(3, "0"); pl.style.setProperty("--p", (e * 100).toFixed(1) + "%");
      if (p < 1) requestAnimationFrame(tick); else setTimeout(finish, 160);
    })(t0);
    $("[data-pl-skip]", pl).addEventListener("click", finish);
  } else { if (pl) pl.remove(); startPage(); }

  /* ---------- header, progress ---------- */
  var hd = $("#hd"), lastY = 0, sprog = $(".sprog");
  function onScroll() {
    var y = scrollY;
    if (hd && !body.classList.contains("menu-open")) {
      if (y > 240 && y > lastY + 4) hd.classList.add("hide");
      else if (y < lastY - 4 || y < 240) hd.classList.remove("hide");
    }
    lastY = y;
    if (hd) hd.classList.toggle("scrolled", y > 60);
    if (sprog) { var h = de.scrollHeight - innerHeight; sprog.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")"; }
  }
  addEventListener("scroll", onScroll, { passive: true });
  d.addEventListener("focusin", function (e) { if (hd && hd.contains(e.target)) hd.classList.remove("hide"); });
  var hact = $(".hd-act");
  if (hact) {
    var ck = d.createElement("span"); ck.className = "hd-clock"; ck.setAttribute("aria-hidden", "true"); hact.insertBefore(ck, hact.firstChild);
    var ckT = function () { try { ck.innerHTML = "<i></i>Dubai <b>" + new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Dubai", hour: "2-digit", minute: "2-digit" }) + "</b>"; } catch (e) { ck.remove(); } };
    ckT(); setInterval(ckT, 20000);
  }

  var mb = $(".menu-btn");
  if (mb) mb.addEventListener("click", function () {
    var open = !body.classList.contains("menu-open");
    body.classList.toggle("menu-open", open); mb.setAttribute("aria-expanded", open);
    mb.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  });
  $$(".mnav a").forEach(function (a) { a.addEventListener("click", function () { body.classList.remove("menu-open"); if (mb) mb.setAttribute("aria-expanded", "false"); }); });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && body.classList.contains("menu-open")) mb.click(); });

  /* ---------- sound (off by default) ---------- */
  var au = $("#theme"), sb = $(".snd"), lbl = $("[data-snd-lbl]");
  function setSnd(on) {
    if (!sb) return;
    sb.setAttribute("aria-pressed", on); sb.setAttribute("aria-label", on ? "Pause studio music" : "Play studio music");
    if (lbl) lbl.textContent = on ? "Pause the soundtrack" : "Play the studio soundtrack";
  }
  if (au && sb) {
    au.volume = 0.45;
    sb.addEventListener("click", function () {
      if (au.paused) {
        var p = au.play(); setSnd(true); ss("zs-snd", "1");
        if (p && p.catch) p.catch(function () { setSnd(false); ss("zs-snd", "0"); toast("Your browser blocked audio here"); });
      } else { au.pause(); setSnd(false); ss("zs-snd", "0"); }
    });
    if (ss("zs-snd") === "1") {
      var tpos = parseFloat(ss("zs-snd-t") || "0");
      au.preload = "auto";
      au.addEventListener("loadedmetadata", function () { try { au.currentTime = tpos; } catch (e) {} }, { once: true });
      var pr = au.play(); if (pr && pr.then) pr.then(function () { setSnd(true); }, function () { setSnd(false); });
    }
    addEventListener("pagehide", function () { if (!au.paused) ss("zs-snd-t", String(au.currentTime)); });
  }

  /* ---------- reveal, buddies, wipes, counters ---------- */
  function countUp(el) {
    var to = +el.dataset.count, pre = el.dataset.pre || "", suf = el.dataset.suf || "", t0 = performance.now(), dur = 1400;
    if (RM || !to || el.closest(".stat")) return;
    (function f(now) {
      var p = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - p, 3)));
      el.textContent = pre + v.toLocaleString("en-US") + suf;
      if (p < 1) requestAnimationFrame(f);
    })(t0);
  }
  function reveal() {
    var els = $$("[data-rv], .lines, [data-buddy], [data-count]");
    // clip-path hides wipes from the observer, so watch their parent instead
    $$("[data-rv-wipe]").forEach(function (w) { var p = w.parentElement; if (els.indexOf(p) < 0) { p.setAttribute("data-wipe-g", ""); els.push(p); } });
    if (!("IntersectionObserver" in window) || RM) { els.forEach(function (e) { e.classList.add("in"); }); $$("[data-rv-wipe]").forEach(function (w) { w.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        var t = en.target; t.classList.add("in"); io.unobserve(t);
        if (t.hasAttribute("data-wipe-g")) $$("[data-rv-wipe]", t).forEach(function (w) { w.classList.add("in"); });
        if (t.dataset.count) countUp(t);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- hero: wordmark + mascot cast ---------- */
  var zh = $(".zg") || $(".zh"), cast = zh ? $$(".zgm, .zg3d, .zm, .zm3d", zh) : [], zart = zh && $("[data-zart]", zh);
  function heroIn() { var h = $(".zg") || $(".zh"); if (h) setTimeout(function () { h.classList.add("on"); }, RM ? 0 : 80); }
  if (zh) {
    var mx = 0, my = 0, cmx = 0, cmy = 0, hraf = 0;
    var hmove = function () {
      cmx += (mx - cmx) * 0.07; cmy += (my - cmy) * 0.07;
      var sy = Math.min(scrollY, innerHeight * 1.2);
      if (zart) { zart.style.setProperty("--ry", (cmx * 4).toFixed(2) + "deg"); zart.style.setProperty("--rx", (cmy * -3).toFixed(2) + "deg"); }
      cast.forEach(function (c) {
        var k = +c.dataset.depth || 1;
        c.style.setProperty("--tx", (cmx * k * -30).toFixed(2) + "px");
        c.style.setProperty("--ty", (cmy * k * -22 - sy * k * 0.12).toFixed(2) + "px");
      });
      hraf = (Math.abs(mx - cmx) > 0.001 || Math.abs(my - cmy) > 0.001) ? requestAnimationFrame(hmove) : 0;
    };
    if (!RM) {
      if (FINE) addEventListener("mousemove", function (e) { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; if (!hraf) hraf = requestAnimationFrame(hmove); }, { passive: true });
      addEventListener("scroll", function () { if (!hraf && scrollY < innerHeight * 1.3) hraf = requestAnimationFrame(hmove); }, { passive: true });
    }
    $$(".zgm, .zm, .zspot", zh).forEach(function (m) {
      var say = $(".zm-say", m); say.textContent = m.dataset.say;
      m.addEventListener("click", function () { m.classList.remove("hop"); void m.offsetWidth; m.classList.add("hop"); clearTimeout(m._t); m._t = setTimeout(function () { m.classList.remove("hop"); }, 1600); });
    });
  }

  /* ---------- header: sliding orange indicator ---------- */
  var nav = $(".nav"), ind = nav && $(".nav-ind", nav), navLinks = nav ? $$("a", nav) : [];
  var cur = navLinks.filter(function (a) { return a.getAttribute("aria-current") === "page"; })[0];
  function indTo(a) {
    if (!ind) return;
    navLinks.forEach(function (x) { x.classList.toggle("ind", x === a); });
    if (!a) { ind.style.opacity = "0"; return; }
    ind.style.opacity = "1"; ind.style.width = a.offsetWidth + "px"; ind.style.transform = "translateX(" + a.offsetLeft + "px)";
  }
  if (nav) {
    navLinks.forEach(function (a) { a.addEventListener("mouseenter", function () { indTo(a); }); a.addEventListener("focus", function () { indTo(a); }); });
    nav.addEventListener("mouseleave", function () { indTo(cur); });
    addEventListener("load", function () { indTo(cur); }); addEventListener("resize", function () { indTo(cur); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { indTo(cur); });
  }

  /* ---------- statement: scroll-scrubbed word fill ---------- */
  var stm = $("[data-stm]");
  if (stm && !RM) {
    var ws = $$(".w", stm);
    var stmF = function () {
      var r = stm.getBoundingClientRect(), p = clamp((innerHeight * 0.85 - r.top) / (r.height * 0.75), 0, 1), n = Math.round(p * ws.length);
      ws.forEach(function (w, i) { w.classList.toggle("on", i < n); });
    };
    addEventListener("scroll", stmF, { passive: true }); stmF();
  } else if (stm) $$(".w", stm).forEach(function (w) { w.classList.add("on"); });

  /* ---------- process: mascot runs along the line ---------- */
  $$("[data-track]").forEach(function (tr) {
    var steps = tr.nextElementSibling, im = $("img", tr), lastP = -1, idle = 0;
    if (RM) { tr.style.setProperty("--tp", "100%"); return; }
    var f = function () {
      var r = steps.getBoundingClientRect(), p = clamp((innerHeight * 0.75 - r.top) / (r.height + innerHeight * 0.2), 0, 1);
      if (p === lastP) return;
      im.style.transform = "translateX(-70%)" + (p < lastP ? " scaleX(-1)" : "");
      lastP = p; tr.style.setProperty("--tp", (p * 100).toFixed(1) + "%");
      im.classList.add("run"); clearTimeout(idle); idle = setTimeout(function () { im.classList.remove("run"); }, 180);
    };
    addEventListener("scroll", f, { passive: true }); f();
  });

  /* ---------- pointer niceties ---------- */
  if (FINE) {
    d.addEventListener("pointermove", function (e) {
      var s = e.target.closest && e.target.closest(".spot");
      if (s) { var r = s.getBoundingClientRect(); s.style.setProperty("--mx", (e.clientX - r.left) + "px"); s.style.setProperty("--my", (e.clientY - r.top) + "px"); }
      var b = e.target.closest && e.target.closest(".btn");
      if (b) { var q = b.getBoundingClientRect(); b.style.setProperty("--px", (e.clientX - q.left) + "px"); b.style.setProperty("--py", (e.clientY - q.top) + "px"); }
    }, { passive: true });
    if (!RM) {
      $$("[data-tilt], [data-ptilt]").forEach(function (el) {
        var amt = el.hasAttribute("data-ptilt") ? 7 : 5;
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          el.classList.add("moving"); el.style.setProperty("--ry", (x * amt) + "deg"); el.style.setProperty("--rx", (-y * amt) + "deg");
        });
        el.addEventListener("pointerleave", function () { el.classList.remove("moving"); el.style.setProperty("--ry", "0deg"); el.style.setProperty("--rx", "0deg"); });
      });
      $$(".mag").forEach(function (b) {
        b.addEventListener("pointermove", function (e) {
          var r = b.getBoundingClientRect();
          b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.16) + "px," + ((e.clientY - r.top - r.height / 2) * 0.26) + "px)";
        });
        b.addEventListener("pointerleave", function () { b.style.transform = ""; });
      });
      // (cursor + liquid ripple live in their own module below)
    }
  }

  /* ---------- orange dot cursor + subtle liquid ripple (WebGL) ---------- */
  if (FINE) {
    var cdot = d.createElement("div"); cdot.className = "cdot hide"; cdot.setAttribute("aria-hidden", "true");
    cdot.innerHTML = "<i></i><span></span>"; body.appendChild(cdot); de.classList.add("has-cdot");
    var cdl = $("span", cdot), cx0 = -100, cy0 = -100, lastL = "";
    addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      cx0 = e.clientX; cy0 = e.clientY; cdot.style.transform = "translate3d(" + cx0 + "px," + cy0 + "px,0)";
      var tg = e.target, field = tg.closest && tg.closest("input, textarea, select, iframe");
      var lab = !field && tg.closest && tg.closest("[data-cursor]"), lnk = !field && !lab && tg.closest && tg.closest("a, button, label, [role=tab], summary");
      cdot.classList.toggle("hide", !!field); cdot.classList.toggle("lab", !!lab); cdot.classList.toggle("link", !!lnk);
      if (lab && lab.dataset.cursor !== lastL) { lastL = lab.dataset.cursor; cdl.textContent = lastL; }
    }, { passive: true });
    d.addEventListener("pointerleave", function () { cdot.classList.add("hide"); });
    addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") cdot.classList.add("down"); });
    addEventListener("pointerup", function () { cdot.classList.remove("down"); });

    if (!RM) (function () {
      var cv = d.createElement("canvas"); cv.className = "liq"; cv.setAttribute("aria-hidden", "true");
      var gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
      if (!gl) return;
      body.appendChild(cv);
      var CELL = 6, GW = 0, GH = 0, cur = null, prev = null, bytes = null, RES = 0.5;
      var vs = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
      var fs = "precision mediump float;uniform sampler2D h;uniform vec2 px;varying vec2 v;" +
        "float H(vec2 p){return texture2D(h,p).r-.5;}" +
        "void main(){vec2 n=vec2(H(v-vec2(px.x,0.))-H(v+vec2(px.x,0.)),H(v-vec2(0.,px.y))-H(v+vec2(0.,px.y)));" +
        "vec3 L=normalize(vec3(-.45,.55,1.));" +
        "float r=pow(max(dot(normalize(vec3(n*13.,1.)),L),0.),28.);" +
        "float g=pow(max(dot(normalize(vec3(n*14.5,1.)),L),0.),28.);" +
        "float b=pow(max(dot(normalize(vec3(n*16.,1.)),L),0.),28.);" +
        "float base=pow(L.z,28.);r=max(r-base,0.);g=max(g-base,0.);b=max(b-base,0.);" +
        "float sh=clamp(dot(n,vec2(.45,-.55))*14.,0.,1.)*.13;" +
        "vec3 c=vec3(r,g*.9,b)*.55;float al=max(max(c.r,c.b),sh);" +
        "gl_FragColor=vec4(c,al);}";
      function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
      var pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pg);
      if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) { cv.remove(); return; }
      gl.useProgram(pg);
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(pg, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      var uPx = gl.getUniformLocation(pg, "px");
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      function size() {
        GW = Math.ceil(innerWidth / CELL) + 2; GH = Math.ceil(innerHeight / CELL) + 2;
        cur = new Float32Array(GW * GH); prev = new Float32Array(GW * GH); bytes = new Uint8Array(GW * GH);
        cv.width = Math.round(innerWidth * RES); cv.height = Math.round(innerHeight * RES);
        gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uPx, 1 / GW, 1 / GH);
      }
      size(); addEventListener("resize", size);
      var running = false, lx = null, ly = null, idle = 0;
      function drop(x, y, s) {
        var gx = x / CELL + 1, gy = y / CELL + 1, R = 2.1;
        for (var j = Math.max(1, Math.floor(gy - R)); j <= Math.min(GH - 2, Math.ceil(gy + R)); j++)
          for (var i = Math.max(1, Math.floor(gx - R)); i <= Math.min(GW - 2, Math.ceil(gx + R)); i++) {
            var dd = Math.sqrt((i - gx) * (i - gx) + (j - gy) * (j - gy)); if (dd < R) cur[j * GW + i] += s * (1 - dd / R);
          }
      }
      function step() {
        var W = GW, n = prev, c = cur, damp = 0.89, mx = 0;
        for (var j = 1; j < GH - 1; j++) for (var i = 1; i < W - 1; i++) {
          var k = j * W + i, v = ((c[k - 1] + c[k + 1] + c[k - W] + c[k + W]) * 0.5 - n[k]) * damp;
          n[k] = v; var av = v < 0 ? -v : v; if (av > mx) mx = av;
        }
        prev = c; cur = n; return mx;
      }
      function frame() {
        var e1 = step();
        for (var k = 0, L = cur.length; k < L; k++) { var b = cur[k] * 90 + 128; bytes[k] = b < 0 ? 0 : b > 255 ? 255 : b; }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, GW, GH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        idle = e1 < 0.004 ? idle + 1 : 0;
        if (idle > 20) { running = false; gl.clear(gl.COLOR_BUFFER_BIT); return; }
        requestAnimationFrame(frame);
      }
      function wake() { if (!running && !d.hidden) { running = true; idle = 0; requestAnimationFrame(frame); } }
      addEventListener("pointermove", function (e) {
        if (e.pointerType && e.pointerType !== "mouse") return;
        var x = e.clientX, y = e.clientY;
        if (lx !== null) {
          var dx = x - lx, dy = y - ly, sp = Math.sqrt(dx * dx + dy * dy);
          if (sp > 1.5) { var st = Math.min(0.45, sp * 0.01); var n = Math.min(4, Math.ceil(sp / 18)); for (var q = 1; q <= n; q++) drop(lx + dx * q / n, ly + dy * q / n, st / n); wake(); }
        }
        lx = x; ly = y;
      }, { passive: true });
      addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") { drop(e.clientX, e.clientY, -0.7); wake(); } });
      d.addEventListener("visibilitychange", function () { if (d.hidden) running = false; });
    })();
  }

  /* ---------- text scramble / decode ---------- */
  var GLY = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&*+=/<>";
  function scramble(el, opt) {
    opt = opt || {};
    if (RM || el._scr) return;
    var nodes = [], tw = d.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nd;
    while ((nd = tw.nextNode())) if (nd.nodeValue.trim()) nodes.push({ n: nd, t: nd.nodeValue });
    if (!nodes.length) return;
    el._scr = true;
    var total = nodes.reduce(function (s, o) { return s + o.t.length; }, 0), dur = opt.dur || Math.min(700, 240 + total * 22), t0 = performance.now();
    if (opt.lock !== false && !el.style.minWidth && getComputedStyle(el).display !== "inline") el.style.minWidth = el.getBoundingClientRect().width + "px";
    (function f(now) {
      var p = Math.min(1, (now - t0) / dur), idx = 0;
      nodes.forEach(function (o) {
        var s = "";
        for (var i = 0; i < o.t.length; i++, idx++) {
          var ch = o.t[i], reveal = (idx / total) * 0.75 + 0.25;
          s += (p >= reveal || !/[A-Za-z0-9]/.test(ch)) ? ch : /[0-9]/.test(ch) ? String((Math.random() * 10) | 0) : GLY[(Math.random() * 24) | 0];
        }
        o.n.nodeValue = s;
      });
      if (p < 1) requestAnimationFrame(f); else { nodes.forEach(function (o) { o.n.nodeValue = o.t; }); el._scr = false; }
    })(t0);
  }
  window.zsScramble = scramble;
  // nav + menu + footer links decode on hover
  $$(".nav a, .mnav a, .ft-cols a, .crumb a").forEach(function (a) {
    var tgt = a;
    a.addEventListener("mouseenter", function () { scramble(tgt, { dur: 420 }); });
  });
  // headings & numbers decode as they come into view
  var scrEls = $$("[data-scr], .eyebrow, .zh-stats .stat b, .stats .stat b, .hd-clock b");
  if (!RM && "IntersectionObserver" in window) {
    var sio = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { sio.unobserve(x.target); setTimeout(function () { scramble(x.target, { lock: !x.target.matches(".eyebrow, [data-scr]") }); }, x.target.matches("[data-scr]") ? 350 : 120); } });
    }, { threshold: 0.6 });
    scrEls.forEach(function (el) { if (!el.matches(".hd-clock b")) sio.observe(el); });
  }
  $$(".stat").forEach(function (s) { s.addEventListener("mouseenter", function () { var b = $("b", s); if (b) scramble(b, { dur: 520 }); }); });

  /* ---------- copy helpers & misc ---------- */
  d.addEventListener("click", function (e) {
    var c = e.target.closest("[data-copy]");
    if (c) {
      e.preventDefault(); copy(c.getAttribute("data-copy"), c.classList.contains("swatch") ? c.getAttribute("data-copy") + " copied" : "Copied");
      c.classList.add("copied"); setTimeout(function () { c.classList.remove("copied"); }, 1400);
    }
    var t = e.target.closest("[data-top]");
    if (t) { e.preventDefault(); scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }); }
    var o = e.target.closest("button[data-open]:not(.hx-card)");
    if (o) { e.preventDefault(); if (PD && PD[o.dataset.open]) lbOpen(o.dataset.open); else location.href = "work.html?open=" + encodeURIComponent(o.dataset.open); }
  });
  var fc = $("[data-ft-char]"), says = ["Thanks for scrolling!", "Hi! I'm the studio mascot.", "Got a project? Hit Start.", "Drawn by Zonix, pixel by pixel.", "See you on X!"], si = 0;
  if (fc) fc.addEventListener("click", function () {
    si = (si + 1) % says.length; $("[data-ft-say]", fc).textContent = says[si];
    fc.classList.remove("jump"); void fc.offsetWidth; fc.classList.add("jump");
    setTimeout(function () { fc.classList.remove("jump"); }, 1800);
  });

  /* ---------- project data + lightbox ---------- */
  var PD = null; try { var pdn = $("#pdata"); if (pdn) PD = JSON.parse(pdn.textContent); } catch (e) {}
  var lb = $("#lb"), lbI = 0, lbP = null, lastFocus = null;
  function lbShow(i) {
    if (!lbP) return;
    var imgs = lbP.imgs; lbI = (i + imgs.length) % imgs.length;
    var im = $("[data-lb-img]", lb), src = imgs[lbI];
    im.classList.remove("ok");
    var n = new Image(); n.onload = function () { im.src = src.src; im.width = src.w; im.height = src.h; im.style.imageRendering = src.px ? "pixelated" : ""; im.alt = lbP.name + ", image " + (lbI + 1) + " of " + imgs.length; requestAnimationFrame(function () { im.classList.add("ok"); }); };
    n.src = src.src;
    $("[data-lb-count]", lb).textContent = String(lbI + 1).padStart(2, "0") + " / " + String(imgs.length).padStart(2, "0");
    $$("[data-lb-thumbs] button", lb).forEach(function (b, k) { b.setAttribute("aria-current", k === lbI); if (k === lbI) b.scrollIntoView({ block: "nearest", inline: "center" }); });
  }
  function lbOpen(slug) {
    if (!lb || !PD || !PD[slug]) { if (slug) location.href = "work.html?open=" + encodeURIComponent(slug); return; }
    lbP = PD[slug]; lastFocus = d.activeElement;
    $("[data-lb-name]", lb).textContent = lbP.name;
    $("[data-lb-desc]", lb).textContent = lbP.desc;
    var st = $("[data-lb-status]", lb); st.lastChild.textContent = lbP.status; st.className = "badge" + (lbP.status === "Live" ? " live" : " soon");
    $("[data-lb-facts]", lb).innerHTML = lbP.facts.map(function (f) { return "<div><dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd></div>"; }).join("");
    $("[data-lb-quote]", lb).innerHTML = lbP.quote ? '<blockquote class="q">&ldquo;' + esc(lbP.quote[0]) + '&rdquo;<cite>' + esc(lbP.quote[1]) + "</cite></blockquote>" : "";
    $("[data-lb-links]", lb).innerHTML = lbP.links.map(function (l) { return '<a class="btn sm ghost" href="' + esc(l[1]) + '" target="_blank" rel="noopener"><span>' + esc(l[0]) + '</span><svg class="ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>'; }).join("");
    var svc = lbP.cats.indexOf("Branding & Logos") === 0 ? "Branding & Logos" : (lbP.cats.indexOf("Collectibles & 3D") > -1 ? "Collectibles & 3D" : "Other / Custom");
    $("[data-lb-cta]", lb).href = "start.html?service=" + encodeURIComponent(svc) + "&note=" + encodeURIComponent("Something like " + lbP.name);
    $("[data-lb-thumbs]", lb).innerHTML = lbP.imgs.map(function (m, k) { return '<button type="button" aria-label="Image ' + (k + 1) + '"><img src="' + m.src + '" alt="" loading="lazy"' + (m.px ? ' style="image-rendering:pixelated"' : "") + "></button>"; }).join("");
    $$("[data-lb-thumbs] button", lb).forEach(function (b, k) { b.addEventListener("click", function () { lbShow(k); }); });
    lb.hidden = false; requestAnimationFrame(function () { lb.classList.add("on"); });
    body.classList.add("lb-open"); lbShow(0);
    setTimeout(function () { $("[data-lb-close]", lb).focus(); }, 50);
  }
  function lbClose() {
    if (!lb || lb.hidden) return;
    lb.classList.remove("on"); body.classList.remove("lb-open");
    setTimeout(function () { lb.hidden = true; }, 400);
    if (lastFocus) lastFocus.focus();
  }
  if (lb) {
    $("[data-lb-close]", lb).addEventListener("click", lbClose);
    $("[data-lb-prev]", lb).addEventListener("click", function () { lbShow(lbI - 1); });
    $("[data-lb-next]", lb).addEventListener("click", function () { lbShow(lbI + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lb-img")) lbClose(); });
    addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") lbClose();
      else if (e.key === "ArrowRight") lbShow(lbI + 1);
      else if (e.key === "ArrowLeft") lbShow(lbI - 1);
      else if (e.key === "Tab") {
        var f = $$("button, a[href]", lb).filter(function (x) { return x.offsetParent; }); if (!f.length) return;
        if (e.shiftKey && d.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && d.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    var sx = 0; lb.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) { var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) lbShow(lbI + (dx < 0 ? 1 : -1)); });
    var qo = new URLSearchParams(location.search).get("open");
    if (qo && PD && PD[qo]) setTimeout(function () { lbOpen(qo); }, 500);
  }

  /* ---------- 3D ring gallery ---------- */
  var cf = $("#cf");
  if (cf && cf.classList.contains("ring")) {
    var spin = $(".ring-spin", cf), items = $$(".ring-item", cf), N = items.length, STEP = 360 / N;
    var nameEl = $("[data-cf-name]"), subEl = $("[data-cf-sub]"), cntEl = $("[data-cf-count]");
    var rot = 0, target = null, vel = 0, dragging = false, hover = false, idleUntil = 0, R = 0, lastFront = -1;
    var setup = function () {
      var cw = Math.max(170, Math.min(300, innerWidth * (innerWidth < 680 ? .5 : .21)));
      cf.style.setProperty("--cw", cw + "px");
      R = Math.round((cw * 1.12 * N) / (2 * Math.PI));
      items.forEach(function (it, i) { it.style.transform = "rotateY(" + (i * STEP) + "deg) translateZ(" + R + "px)"; });
      spin.style.translate = "0 0 " + (-R * 0.55) + "px";
    };
    var frontIdx = function () { return ((Math.round(-rot / STEP) % N) + N) % N; };
    var render = function () {
      spin.style.transform = "rotateY(" + rot.toFixed(3) + "deg)";
      items.forEach(function (it, i) {
        var a = ((i * STEP + rot) % 360 + 540) % 360 - 180, c = Math.cos(a * Math.PI / 180);
        it.style.setProperty("--br", (0.35 + 0.65 * Math.max(0, c)).toFixed(3));
      });
      var f = frontIdx();
      if (f !== lastFront) {
        if (lastFront > -1) { items[lastFront].classList.remove("front"); items[lastFront].setAttribute("aria-hidden", "true"); }
        items[f].classList.add("front"); items[f].setAttribute("aria-hidden", "false"); lastFront = f;
        var it = items[f]; nameEl.textContent = it.dataset.name; subEl.textContent = it.dataset.sub + " · " + it.dataset.n + " pieces";
        cntEl.innerHTML = "<b>" + String(f + 1).padStart(2, "0") + "</b> / " + String(N).padStart(2, "0");
      }
    };
    var goTo = function (i) {
      var cur = frontIdx(), o = i - cur; if (o > N / 2) o -= N; if (o < -N / 2) o += N;
      target = Math.round(rot / STEP) * STEP - o * STEP; idleUntil = performance.now() + 5000;
    };
    setup(); render(); addEventListener("resize", function () { setup(); render(); });
    var visible = true;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(cf);
    (function tick() {
      if (visible && !dragging) {
        if (target !== null) { rot += (target - rot) * 0.1; if (Math.abs(target - rot) < 0.05) { rot = target; target = null; } }
        else if (Math.abs(vel) > 0.02) { rot += vel; vel *= 0.94; if (Math.abs(vel) <= 0.02) { target = Math.round(rot / STEP) * STEP; idleUntil = performance.now() + 4000; } }
        else if (!RM && !hover && performance.now() > idleUntil) rot -= 0.06;
        render();
      }
      requestAnimationFrame(tick);
    })();
    $("[data-cf-prev]").addEventListener("click", function () { goTo((frontIdx() - 1 + N) % N); });
    $("[data-cf-next]").addEventListener("click", function () { goTo((frontIdx() + 1) % N); });
    $("[data-cf-open]").addEventListener("click", function () { lbOpen(items[frontIdx()].dataset.slug); });
    cf.addEventListener("pointerenter", function () { hover = true; });
    cf.addEventListener("pointerleave", function () { hover = false; });
    cf.addEventListener("focus", function () { hover = true; }); cf.addEventListener("blur", function () { hover = false; });
    cf.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); goTo((frontIdx() + 1) % N); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo((frontIdx() - 1 + N) % N); }
      if (e.key === "Enter") lbOpen(items[frontIdx()].dataset.slug);
    });
    var sx = 0, sr = 0, lx = 0, lt = 0, moved = 0;
    cf.addEventListener("pointerdown", function (e) {
      dragging = true; moved = 0; sx = lx = e.clientX; sr = rot; lt = performance.now(); vel = 0; target = null;
      cf.classList.add("drag"); cf.setPointerCapture(e.pointerId);
    });
    cf.addEventListener("pointermove", function (e) {
      if (!dragging) return; var now = performance.now(), k = 0.22;
      moved = Math.max(moved, Math.abs(e.clientX - sx));
      rot = sr + (e.clientX - sx) * k; vel = (e.clientX - lx) * k / Math.max(1, now - lt) * 16; lx = e.clientX; lt = now; render();
    });
    var end = function (e) {
      if (!dragging) return; dragging = false; cf.classList.remove("drag"); idleUntil = performance.now() + 5000;
      if (moved < 6) {
        vel = 0; var el = d.elementFromPoint(e.clientX, e.clientY), it = el && el.closest(".ring-item");
        if (it) { var i = items.indexOf(it); if (i === frontIdx()) lbOpen(it.dataset.slug); else goTo(i); } else target = Math.round(rot / STEP) * STEP;
      }
    };
    cf.addEventListener("pointerup", end); cf.addEventListener("pointercancel", end);
  }

  /* ---------- reviews carousel ---------- */
  $$("[data-rv-track]").forEach(function (tr) {
    var wrap = tr.parentNode, ui = wrap.nextElementSibling, cardsR = $$(".rv", tr), bar = $(".rv-bar", ui), cnt = $("[data-rv-count]", ui);
    var step = function () { return cardsR[0].getBoundingClientRect().width + parseFloat(getComputedStyle(tr).columnGap || 16); };
    var upd = function () {
      var max = tr.scrollWidth - tr.clientWidth, p = max > 0 ? tr.scrollLeft / max : 0, vis = tr.clientWidth / tr.scrollWidth;
      bar.style.setProperty("--rp", (vis * 100) + "%"); bar.style.setProperty("--ro", (p * (1 / vis - 1) * 100) + "%");
      var i = Math.min(cardsR.length, Math.round(tr.scrollLeft / step()) + 1);
      cnt.innerHTML = "<b>" + String(i).padStart(2, "0") + "</b> / " + String(cardsR.length).padStart(2, "0");
    };
    var move = function (dir) {
      var max = tr.scrollWidth - tr.clientWidth;
      if (dir > 0 && tr.scrollLeft >= max - 4) tr.scrollTo({ left: 0, behavior: RM ? "auto" : "smooth" });
      else if (dir < 0 && tr.scrollLeft <= 4) tr.scrollTo({ left: max, behavior: RM ? "auto" : "smooth" });
      else tr.scrollBy({ left: dir * step(), behavior: RM ? "auto" : "smooth" });
    };
    $("[data-rv-prev]", ui).addEventListener("click", function () { move(-1); });
    $("[data-rv-next]", ui).addEventListener("click", function () { move(1); });
    tr.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { e.preventDefault(); move(1); } if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); } });
    tr.addEventListener("scroll", upd, { passive: true }); addEventListener("resize", upd); upd();
    // gentle autoplay: only while visible and not being used
    if (!RM && "IntersectionObserver" in window) {
      var inView = false, paused = false, timer = 0;
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting; }, { threshold: 0.4 }).observe(tr);
      ["pointerenter", "focusin", "touchstart"].forEach(function (ev) { wrap.addEventListener(ev, function () { paused = true; }, { passive: true }); });
      ["pointerleave", "focusout"].forEach(function (ev) { wrap.addEventListener(ev, function () { paused = false; }); });
      timer = setInterval(function () { if (inView && !paused && !d.hidden) move(1); }, 6000);
    }
  });

  /* ---------- work filters ---------- */
  var grid = $("#grid");
  if (grid) {
    var pcs = $$(".pc", grid), fbs = $$(".filters button"), empty = $("[data-empty]");
    var applyF = function (f) {
      var shown = 0;
      fbs.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.f === f); });
      pcs.forEach(function (c) {
        var show = f === "all" || c.dataset.cats.split("|").indexOf(f) > -1;
        c.hidden = !show; if (show) shown++;
        if (show && !RM) { c.classList.remove("in"); void c.offsetWidth; c.classList.add("in"); }
        var wide = f === "all" && c.hasAttribute("data-wide"); c.classList.toggle("wide", wide); $(".fr", c).classList.toggle("wide", wide);
      });
      if (empty) empty.classList.toggle("on", !shown);
    };
    fbs.forEach(function (b) { b.addEventListener("click", function () { applyF(b.dataset.f); try { history.replaceState(null, "", b.dataset.f === "all" ? location.pathname : "?f=" + encodeURIComponent(b.dataset.f)); } catch (e) {} }); });
    pcs.forEach(function (c) { c.addEventListener("click", function () { lbOpen(c.dataset.slug); }); });
    var qf = new URLSearchParams(location.search).get("f");
    if (qf && fbs.some(function (b) { return b.dataset.f === qf; })) applyF(qf);
  }

  /* ---------- FAQ topics ---------- */
  var fqb = $$("[data-faq]");
  fqb.forEach(function (b) {
    b.addEventListener("click", function () {
      fqb.forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      $$("[data-faq-g]").forEach(function (g) { g.hidden = !(b.dataset.faq === "all" || g.dataset.faqG === b.dataset.faq); });
    });
  });

  /* ---------- tabs (start page) ---------- */
  var tabs = $$("[role=tab]");
  if (tabs.length) {
    var selTab = function (t, focus) {
      tabs.forEach(function (x) {
        var on = x === t; x.setAttribute("aria-selected", on); x.tabIndex = on ? 0 : -1;
        d.getElementById(x.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) t.focus();
    };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { selTab(t); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") selTab(tabs[(i + 1) % tabs.length], true);
        if (e.key === "ArrowLeft") selTab(tabs[(i - 1 + tabs.length) % tabs.length], true);
      });
    });
    var h = location.hash.replace("#", "");
    if (h === "partner" || h === "investor") selTab(d.getElementById("t-" + h));
  }

  /* ---------- drop zones (reference files) ---------- */
  var OK_EXT = ["png", "jpg", "jpeg", "webp", "gif", "svg", "pdf", "zip", "rar", "7z", "psd", "ai", "fig", "mp4", "mov", "txt", "doc", "docx"];
  var MAX_FILES = 10, MAX_EACH = 25 * 1048576, MAX_TOTAL = 35 * 1048576;
  function dropzone(root, onChange) {
    var input = $("input[type=file]", root), zone = $(".dz", root), list = $("[data-dz-list]", root), err = $(".dz-err", root), count = $("[data-dz-count]", root), files = [];
    var render = function () {
      list.innerHTML = "";
      files.forEach(function (f, i) {
        var ext = (f.name.split(".").pop() || "").toLowerCase(), row = d.createElement("div"), isImg = /^image\//.test(f.type);
        row.className = "file";
        row.innerHTML = '<span class="th">' + (isImg ? "" : esc(ext)) + '</span><span><b></b><small>' + esc(ext.toUpperCase()) + " · " + fmtSize(f.size) + '</small></span><button type="button" aria-label="Remove ' + esc(f.name) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
        $("b", row).textContent = f.name;
        if (isImg) { var im = d.createElement("img"); im.alt = ""; im.src = URL.createObjectURL(f); im.onload = function () { URL.revokeObjectURL(im.src); }; $(".th", row).appendChild(im); }
        $("button", row).addEventListener("click", function () { files.splice(i, 1); render(); toast("Removed " + f.name); });
        list.appendChild(row);
      });
      var tot = files.reduce(function (a, f) { return a + f.size; }, 0);
      count.textContent = files.length ? files.length + " file" + (files.length > 1 ? "s" : "") + " · " + fmtSize(tot) : "No files selected";
      if (onChange) onChange(files);
    };
    var add = function (fl) {
      var msgs = [], tot = files.reduce(function (a, f) { return a + f.size; }, 0);
      Array.prototype.forEach.call(fl, function (f) {
        var ext = (f.name.split(".").pop() || "").toLowerCase();
        if (OK_EXT.indexOf(ext) < 0) msgs.push(f.name + ": this file type isn't supported");
        else if (f.size > MAX_EACH) msgs.push(f.name + ": larger than 25 MB");
        else if (files.length >= MAX_FILES) msgs.push("Up to " + MAX_FILES + " files");
        else if (tot + f.size > MAX_TOTAL) msgs.push("Total size is limited to 35 MB");
        else if (files.some(function (x) { return x.name === f.name && x.size === f.size; })) msgs.push(f.name + " is already added");
        else { files.push(f); tot += f.size; }
      });
      err.textContent = msgs.filter(function (m, i, a) { return a.indexOf(m) === i; }).join(". ");
      render();
    };
    input.addEventListener("change", function () { add(input.files); input.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove("over"); }); });
    zone.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files) add(e.dataTransfer.files); });
    return { files: function () { return files.slice(); }, clear: function () { files = []; err.textContent = ""; render(); } };
  }
  function fileLines(fs) { return fs.map(function (f) { return "- " + f.name + " (" + fmtSize(f.size) + ")"; }).join("\n"); }

  /* ---------- project brief ---------- */
  var bf = $("[data-brief]");
  if (bf) {
    var sum = $("[data-sum]", bf), sumBox = $(".sum", bf), say = $("[data-say]", bf), pctEl = $("[data-pct]", bf), barEl = $(".prog .bar", bf);
    var dz = dropzone($("[data-dz=files]", bf), function () { upd(); });
    var qs = new URLSearchParams(location.search), qsv = qs.get("service"), qp = qs.get("package"), qn = qs.get("note");
    if (qsv) $$("input[name=service]", bf).forEach(function (r) { if (r.value === qsv) r.checked = true; });
    if (qp) { var s = $("#package", bf); $$("option", s).forEach(function (o) { if (o.value === qp) s.value = qp; }); }
    if (qn) $("#idea", bf).value = qn + ": ";
    var service = function () { var r = $("input[name=service]:checked", bf); return r ? r.value : ""; };
    var syncCond = function (animate) {
      var sv = service();
      $$(".cond", bf).forEach(function (c) {
        var on = c.dataset.when === sv;
        if (on && c.hidden && animate) { c.classList.remove("anim"); void c.offsetWidth; c.classList.add("anim"); }
        c.hidden = !on;
        $$("input, select, textarea", c).forEach(function (el) { el.disabled = !on; });
      });
    };
    var fields = function () { return $$("input[data-s], select[data-s], textarea[data-s]", bf).filter(function (el) { return !el.disabled; }); };
    var val = function (el) {
      if (el.type === "radio" || el.type === "checkbox") {
        return $$('input[name="' + el.name + '"]:checked', bf).map(function (x) { return x.value; }).join(", ");
      }
      return (el.value || "").trim();
    };
    var text = function () {
      var out = ["PROJECT BRIEF · ZONIXSTUDIO", "==========================="], seen = {}, cur = "";
      fields().forEach(function (el) {
        var key = el.name; if (seen[key]) return; seen[key] = 1;
        var v = val(el), req = el.hasAttribute("required");
        if (!v && !req) return;
        if (el.type === "date" && v) v = new Date(v + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
        if (el.dataset.s !== cur) { cur = el.dataset.s; out.push("", cur.toUpperCase()); }
        if (el.tagName === "TEXTAREA") out.push(el.dataset.l + ":", v || "—");
        else out.push(el.dataset.l + ": " + (v || "—"));
      });
      var fs = dz.files();
      if (fs.length) out.push("", "REFERENCE FILES (attached to this email)", fileLines(fs));
      return out.join("\n");
    };
    var complete = function () {
      var keys = {}, done = 0, total = 0;
      fields().filter(function (el) { return el.hasAttribute("data-k"); }).forEach(function (el) { if (keys[el.name]) return; keys[el.name] = 1; total++; if (val(el)) done++; });
      return total ? Math.round(done / total * 100) : 0;
    };
    var reqOK = function () { return ["name", "email", "idea"].every(function (n) { var v = bf.elements[n].value.trim(); return v && (n !== "email" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)); }); };
    var lastMsg = "";
    var speak = function (m) { if (m === lastMsg) return; lastMsg = m; say.textContent = m; say.classList.remove("pop"); void say.offsetWidth; say.classList.add("pop"); };
    var upd = function () {
      sum.textContent = text();
      var p = complete(); pctEl.textContent = p + "%"; barEl.style.setProperty("--bp", p + "%");
      var ready = reqOK(); sumBox.classList.toggle("ready", ready);
      speak(ready ? (p >= 80 ? "Looks great. Ready to send!" : "Ready to send. More detail helps!") : p < 25 ? "Hi! Pick a service to start." : p < 60 ? "Nice. Tell me a bit more." : "Almost there: name, email, idea.");
    };
    bf.addEventListener("change", function (e) { if (e.target.name === "service") syncCond(true); upd(); });
    bf.addEventListener("input", upd);
    syncCond(false); upd();
    var check = function () {
      var ok = true;
      [["name", "Please add your name."], ["email", "Please add an email we can reply to."], ["idea", "A sentence or two about the idea helps a lot."]].forEach(function (f) {
        var el = bf.elements[f[0]], err = $("#e-" + f[0]), bad = !el.value.trim() || (f[0] === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
        err.textContent = bad ? f[1] : ""; el.setAttribute("aria-invalid", bad);
        if (bad && ok) { el.focus(); ok = false; }
      });
      if (!ok) speak("Just need your name, email and idea.");
      return ok;
    };
    var subj = function () { var p = bf.elements.project.value.trim(); return "Project brief: " + service() + (p ? " · " + p : ""); };
    $("[data-send]", bf).addEventListener("click", function () {
      if (!check()) return;
      var btn = this, data = {}, seen = {};
      fields().forEach(function (el) {
        if (seen[el.name]) return; seen[el.name] = 1;
        var v = val(el); if (!v) return;
        if (el.type === "date") v = new Date(v + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
        data[el.name === "service" ? "What do you need?" : el.dataset.l] = v;
      });
      busy(btn, true, dz.files().length ? "Uploading files…" : "Sending…"); speak("Sending your brief…");
      toSheet("Briefs", data, dz.files(), hpVal(bf)).then(function () {
        busy(btn, false);
        sentState(bf, "Brief received. Thank you, " + bf.elements.name.value.trim().split(" ")[0] + "!", "It's with the studio now, files included. We'll reply to " + bf.elements.email.value.trim() + " within one working day.", function () { bf.reset(); dz.clear(); syncCond(false); upd(); });
      }).catch(function () {
        busy(btn, false);
        var t = text(); if (dz.files().length) t += "\n\n(Please attach the files listed above to this email.)";
        toast("Couldn't send from here. Opening your email instead."); setTimeout(function () { mailto(subj(), t); }, 900); speak("Opening your email. Attach your files!");
      });
    });
    $("[data-copy-brief]", bf).addEventListener("click", function () { copy(text(), "Brief copied. Paste it anywhere.", function () { speak("Copied! Paste it anywhere."); }); });
    var shareB = $("[data-share]", bf);
    try {
      if (navigator.canShare && navigator.canShare({ files: [new File(["x"], "x.txt", { type: "text/plain" })] })) {
        shareB.hidden = false;
        shareB.addEventListener("click", function () {
          if (!check()) return;
          var fs = dz.files(), payload = { title: subj(), text: text() };
          if (fs.length && navigator.canShare({ files: fs })) payload.files = fs;
          navigator.share(payload).catch(function () {});
        });
      }
    } catch (e) {}
  }

  /* ---------- hiring form ---------- */
  var hf = $("[data-hire]");
  if (hf) {
    var hdz = dropzone($("[data-dz=hfiles]", hf)), roleSel = $("#h-role", hf), why = $("#h-why", hf), cntW = $("[data-cnt]", hf);
    $$("input[name=role]", hf).forEach(function (r) { r.addEventListener("change", function () { roleSel.value = r.value; }); });
    roleSel.addEventListener("change", function () { $$("input[name=role]", hf).forEach(function (r) { r.checked = r.value === roleSel.value; }); });
    why.addEventListener("input", function () { cntW.textContent = why.value.length + " / 1500"; });
    var appText = function () {
      var L = [["Role", roleSel.value], ["Name", $("#h-name").value], ["Contact", $("#h-contact").value], ["Portfolio", $("#h-port").value], ["X / Instagram", $("#h-social").value], ["Expected pay", $("#h-pay").value], ["Availability", $("#h-avail").value]];
      var out = ["APPLICATION · ZONIXSTUDIO", "========================="].concat(L.filter(function (x) { return x[1].trim(); }).map(function (x) { return x[0] + ": " + x[1].trim(); }));
      out.push("", "Experience & why me:", why.value.trim() || "—");
      var fs = hdz.files(); if (fs.length) out.push("", "WORK SAMPLES (attached to this email)", fileLines(fs));
      return out.join("\n");
    };
    var hcheck = function () {
      var ok = true;
      ["h-name", "h-contact", "h-port", "h-why", "h-pay", "h-ok"].forEach(function (id) {
        var el = $("#" + id), bad = el.type === "checkbox" ? !el.checked : !el.value.trim();
        if (id === "h-port" && !bad && !/^https?:\/\/\S+\.\S+/.test(el.value.trim())) bad = true;
        var err = $("#e-" + id); if (err) err.textContent = bad ? (id === "h-port" ? "Add a full link, starting with https://" : id === "h-ok" ? "Please confirm to continue." : "Please fill this in.") : "";
        el.setAttribute("aria-invalid", bad); if (bad && ok) { el.focus(); ok = false; }
      });
      return ok;
    };
    hf.addEventListener("submit", function (e) {
      e.preventDefault(); if (!hcheck()) return;
      var btn = $("button[type=submit]", hf), data = {};
      [["Role", roleSel.value], ["Name", $("#h-name").value], ["Email / contact", $("#h-contact").value], ["Portfolio", $("#h-port").value], ["X / Instagram", $("#h-social").value], ["Expected pay", $("#h-pay").value], ["Availability", $("#h-avail").value], ["Experience & why me", why.value]].forEach(function (x) { if ((x[1] || "").trim()) data[x[0]] = x[1].trim(); });
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data["Email / contact"] || "")) data["Email"] = data["Email / contact"];
      busy(btn, true, hdz.files().length ? "Uploading samples…" : "Sending…");
      toSheet("Hiring", data, hdz.files(), hpVal(hf)).then(function () {
        busy(btn, false);
        sentState(hf, "Application received. Thanks, " + $("#h-name").value.trim().split(" ")[0] + "!", "We read every application and reply if there's a fit for the " + roleSel.value + " role.", function () { hf.reset(); hdz.clear(); cntW.textContent = "0 / 1500"; });
      }).catch(function () {
        busy(btn, false); toast("Couldn't send from here. Opening your email instead.");
        setTimeout(function () { mailto("Application: " + roleSel.value + " · " + $("#h-name").value.trim(), appText()); }, 900);
      });
    });
    $("[data-copy-app]", hf).addEventListener("click", function () { copy(appText(), "Application copied"); });
  }

  /* ---------- partner / investor forms ---------- */
  $$("[data-simple]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var flds = $$("input, select, textarea", f).filter(function (el) { return el.name !== "hp_site"; }), ok = true, lines = [(f.dataset.subject || "Enquiry").toUpperCase() + " · ZONIXSTUDIO", ""], data = {};
      flds.forEach(function (el) {
        var lab = $("label[for=" + el.id + "]", f).textContent.replace(" *", ""), err = $("#e-" + el.id);
        var bad = el.required && (!el.value.trim() || (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())));
        if (err) err.textContent = bad ? (el.type === "email" && el.value.trim() ? "Please enter a valid email." : "Please fill this in.") : ""; el.setAttribute("aria-invalid", bad);
        if (bad && ok) { el.focus(); ok = false; }
        lines.push(lab + ": " + el.value.trim()); if (el.value.trim()) data[lab] = el.value.trim();
      });
      if (!ok) return;
      var btn = $("button[type=submit]", f), isInv = f.dataset.simple === "investor", nm = (data["Your name"] || "").split(" ")[0];
      busy(btn, true);
      toSheet(isInv ? "Investors" : "Partners", data, [], hpVal(f)).then(function () {
        busy(btn, false);
        sentState(f, (isInv ? "Thanks for your interest" : "Partnership request received") + (nm ? ", " + nm : "") + "!", "Our team will get back to " + (data["Email"] || "you") + " as quickly as possible.", function () { f.reset(); });
      }).catch(function () {
        busy(btn, false); toast("Couldn't send from here. Opening your email instead.");
        setTimeout(function () { mailto(f.dataset.subject, lines.join("\n")); }, 900);
      });
    });
  });
})();
