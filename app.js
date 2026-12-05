(function () {
  "use strict";
  var APP_VERSION = "v1.0";
  var SETTINGS_KEY = "lp-settings";
  var QUEUE_KEY = "lp-queue";
  var MIN_ELAPSED = 4500;           // never send sooner than this after the form opened (server drops < 4 s)
  var ENDPOINT = ((window.LAUNCHPAD_CONFIG || {}).endpoint || "").trim();

  function $(id) { return document.getElementById(id); }

  /* ---------------- text ---------------- */
  var UI = {
    en: {
      home: "Home", enterData: "Enter Data", settings: "Settings", yourInfo: "Your information",
      intro: "Tell us where the project is and how to reach you. It takes about a minute.",
      clientName: "Client Name", namePh: "e.g. John Smith", street: "Street Address", streetPh: "e.g. 123 Green Ave",
      city: "City", cityPh: "e.g. Palm Beach Gardens", state: "State", zip: "Zip", zipPh: "33410",
      phone: "Phone", phonePh: "(561) 555-0123", email: "Email", emailPh: "e.g. jane@email.com",
      errName: "Please enter your full name.", errStreet: "Please enter the house number and street.",
      errCity: "Please enter the city.", errState: "2 letters, e.g. FL", errZip: "5 digits",
      errPhone: "Please enter a 10-digit phone number.", errEmail: "Please check the email address.",
      contactHint: "A phone number or an email is needed so we can reach you.",
      contactNeed: "Please add a phone number or an email so we can reach you.",
      submit: "Submit", language: "Language", appearance: "Appearance", dark: "Dark", light: "Light",
      connection: "Connection", checking: "Checking…", connected: "Connected", notConnected: "Not connected",
      transmitting: "Secure transmission", b1: "Connecting to servers", b2: "Securing encryption",
      b3: "Sending private data", b4: "Closing secure channel",
      failed: "Transmission failed", failText: "Your information was not sent. Nothing you typed was lost.",
      failRate: "Our system is busy right now. Please try again in a few minutes. Nothing you typed was lost.",
      failInvalid: "Something in the form doesn't look right. Please check it and try again.",
      tryAgain: "Try again", back: "Back to form",
      success: "Successful Transmission", thanks: "Thanks! Artistry Pavers will reach out soon to schedule your visit.",
      queuedTitle: "Saved on this device",
      queuedText: "There's no connection right now. Your information will send automatically as soon as you're back online. If you close this page, just open the link again later."
    },
    es: {
      home: "Inicio", enterData: "Ingresar datos", settings: "Ajustes", yourInfo: "Su información",
      intro: "Díganos dónde es el proyecto y cómo comunicarnos con usted. Toma alrededor de un minuto.",
      clientName: "Nombre del cliente", namePh: "ej. Juan Pérez", street: "Dirección", streetPh: "ej. 123 Green Ave",
      city: "Ciudad", cityPh: "ej. Palm Beach Gardens", state: "Estado", zip: "Código postal", zipPh: "33410",
      phone: "Teléfono", phonePh: "(561) 555-0123", email: "Correo electrónico", emailPh: "ej. ana@correo.com",
      errName: "Por favor escriba su nombre completo.", errStreet: "Por favor escriba el número y la calle.",
      errCity: "Por favor escriba la ciudad.", errState: "2 letras, ej. FL", errZip: "5 dígitos",
      errPhone: "Por favor escriba un teléfono de 10 dígitos.", errEmail: "Por favor revise el correo electrónico.",
      contactHint: "Necesitamos un teléfono o un correo electrónico para comunicarnos con usted.",
      contactNeed: "Por favor agregue un teléfono o un correo electrónico para comunicarnos con usted.",
      submit: "Enviar", language: "Idioma", appearance: "Apariencia", dark: "Oscuro", light: "Claro",
      connection: "Conexión", checking: "Verificando…", connected: "Conectado", notConnected: "Sin conexión",
      transmitting: "Transmisión segura", b1: "Conectando con los servidores", b2: "Asegurando el cifrado",
      b3: "Enviando datos privados", b4: "Cerrando el canal seguro",
      failed: "Transmisión fallida", failText: "Su información no se envió. No se perdió nada de lo que escribió.",
      failRate: "Nuestro sistema está ocupado. Por favor intente de nuevo en unos minutos. No se perdió nada de lo que escribió.",
      failInvalid: "Algo en el formulario no se ve bien. Por favor revíselo e intente de nuevo.",
      tryAgain: "Intentar de nuevo", back: "Volver al formulario",
      success: "Transmisión exitosa", thanks: "¡Gracias! Artistry Pavers se comunicará pronto para programar su visita.",
      queuedTitle: "Guardado en este dispositivo",
      queuedText: "No hay conexión en este momento. Su información se enviará automáticamente cuando vuelva a tener conexión. Si cierra esta página, abra el enlace de nuevo más tarde."
    }
  };

  var settings = { lang: /^es\b/i.test(navigator.language || "") ? "es" : "en", theme: "dark" };
  try { var s0 = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"); if (s0) { if (s0.lang === "en" || s0.lang === "es") settings.lang = s0.lang; if (s0.theme === "dark" || s0.theme === "light") settings.theme = s0.theme; } } catch (e) {}
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }
  function t(k) { var tb = UI[settings.lang] || UI.en; return tb[k] != null ? tb[k] : (UI.en[k] != null ? UI.en[k] : k); }

  /* ---------------- sound (same files and approach as Artistry Estimates / Templates) ---------------- */
  var audioCtx = null, buffers = { click: null, coin: null }, soundsLoaded = false, htmlAudio = {};
  function getCtx() { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; if (!audioCtx) { try { audioCtx = new C(); } catch (e) { return null; } } return audioCtx; }
  function decode(ctx, data) {
    return new Promise(function (res, rej) {
      var done = false;
      function ok(b) { if (!done) { done = true; res(b); } }
      function no(e) { if (!done) { done = true; rej(e); } }
      try { var r = ctx.decodeAudioData(data, ok, no); if (r && r.then) r.then(ok, no); } catch (e) { no(e); }
    });
  }
  function loadSounds() {
    if (soundsLoaded) return; soundsLoaded = true;
    var ctx = getCtx();
    ["click", "coin"].forEach(function (n) {
      try { var a = new Audio("./sounds/" + n + ".mp3"); a.preload = "auto"; htmlAudio[n] = a; } catch (e) {}
      if (!ctx) return;
      fetch("./sounds/" + n + ".mp3").then(function (r) { return r.arrayBuffer(); })
        .then(function (d) { return decode(ctx, d); }).then(function (b) { buffers[n] = b; }).catch(function () {});
    });
  }
  function unlockAudio() {
    var ctx = getCtx(); if (!ctx) return;
    if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
    try { var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
  }
  // Must be called inside the tap handler so iOS allows it.
  function playSound(name) {
    var ctx = getCtx();
    if (ctx && buffers[name]) {
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
      try { var s = ctx.createBufferSource(); s.buffer = buffers[name]; s.connect(ctx.destination); s.start(0); return; } catch (e) {}
    }
    var a = htmlAudio[name];
    if (a) { try { a.currentTime = 0; var p = a.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    else loadSounds();
  }
  ["pointerdown", "touchstart", "keydown"].forEach(function (ev) {
    document.addEventListener(ev, function () { loadSounds(); unlockAudio(); }, { once: true, passive: true, capture: true });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b || b.disabled) return;
    var snd = b.getAttribute("data-sound"); if (snd === "none") return;
    playSound(snd || "click");
  });

  /* ---------------- navigation (same feel as the other Artistry apps) ---------------- */
  var startEl = $("start"), appEl = $("app");
  var views = { form: $("view-form"), settings: $("view-settings") };
  var started = false, currentView = null;
  function showView(name, push) {
    for (var v in views) views[v].classList.toggle("hidden", v !== name);
    currentView = name;
    if (name === "settings") { renderSettings(); runPing(); }
    if (name === "form") onFormShown();
    window.scrollTo(0, 0);
    if (push !== false) { try { history.pushState({ view: name }, ""); } catch (e) {} }
  }
  function enterFromStart(name) {
    var first = !started; started = true;
    loadSounds(); playSound("click");
    showView(name);
    startEl.classList.toggle("quick", !first);
    document.body.classList.add("is-ready"); document.body.classList.remove("on-start");
    appEl.removeAttribute("aria-hidden"); startEl.setAttribute("aria-hidden", "true");
    startEl.classList.add("fade-out");
    setTimeout(function () { if (startEl.classList.contains("fade-out")) startEl.style.visibility = "hidden"; }, first ? 1500 : 500);
  }
  function goHome(fromPop) {
    startEl.style.visibility = ""; startEl.classList.add("quick"); startEl.removeAttribute("aria-hidden");
    void startEl.offsetWidth;
    startEl.classList.remove("fade-out"); document.body.classList.add("on-start");
    appEl.setAttribute("aria-hidden", "true"); currentView = null;
    if (!fromPop) { try { history.pushState({ view: "start" }, ""); } catch (e) {} }
  }
  $("go-form").addEventListener("click", function () { enterFromStart("form"); });
  $("go-settings").addEventListener("click", function () { enterFromStart("settings"); });
  $("home-btn").addEventListener("click", function () { if (!sending) goHome(false); });
  try { history.replaceState({ view: "start" }, ""); } catch (e) {}
  window.addEventListener("popstate", function (e) {
    if (!started || sending) return;
    var v = e.state && e.state.view;
    if (!v || v === "start") goHome(true);
    else {
      if (!startEl.classList.contains("fade-out")) { startEl.classList.add("fade-out"); document.body.classList.remove("on-start"); appEl.removeAttribute("aria-hidden"); }
      showView(v, false);
    }
  });

  /* ---------------- form ---------------- */
  var F = { name: $("f-name"), street: $("f-street"), city: $("f-city"), state: $("f-state"), zip: $("f-zip"), phone: $("f-phone"), email: $("f-email"), hp: $("f-hp") };
  var btn = $("submit-btn");
  var touched = {}, formOpenedAt = 0, sid = null, sending = false, triedSubmit = false;
  function newSid() {
    var a = new Uint8Array(12);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }
  function onFormShown() { if (!formOpenedAt) formOpenedAt = Date.now(); validate(); }

  function clean(v) { return String(v || "").replace(/\s+/g, " ").trim(); }
  function phoneDigits(v) { var d = String(v || "").replace(/\D/g, ""); if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1); return d; }
  var RX = {
    name: function (v) { v = clean(v); return v.length >= 2 && /[A-Za-zÀ-ÿ]/.test(v) && !/^[=+\-@]/.test(v); },
    street: function (v) { v = clean(v); return v.length >= 3 && /\d/.test(v) && /[A-Za-zÀ-ÿ]/.test(v) && !/^[=+\-@]/.test(v); },
    city: function (v) { v = clean(v); return v.length >= 2 && /^[A-Za-zÀ-ÿ .'\-]+$/.test(v); },
    state: function (v) { return /^[A-Za-z]{2}$/.test(clean(v)); },
    zip: function (v) { return /^\d{5}$/.test(clean(v)); },
    phone: function (v) { if (!clean(v)) return true; return /^[2-9]\d{2}[2-9]\d{6}$/.test(phoneDigits(v)); },
    email: function (v) { v = clean(v); if (!v) return true; return v.length <= 120 && /^[^\s@=+]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v); }
  };
  function fieldOk(k) { return RX[k](F[k].value); }
  function hasContact() { return !!(clean(F.phone.value) || clean(F.email.value)); }
  function validate() {
    var all = true;
    Object.keys(RX).forEach(function (k) {
      var ok = fieldOk(k); if (!ok) all = false;
      var show = !ok && (touched[k] || triedSubmit);
      $("e-" + k).classList.toggle("hidden", !show);
      F[k].classList.toggle("need", show);
    });
    var contact = hasContact(); if (!contact) all = false;
    var ch = $("contact-hint");
    var needMsg = !contact && (touched.phone && touched.email);
    ch.textContent = needMsg ? t("contactNeed") : t("contactHint");
    ch.classList.toggle("warn", needMsg);
    if (!sending) btn.disabled = !all;
    return all;
  }
  function formatPhone(v) {
    var d = String(v).replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    d = d.slice(0, 10);
    if (d.length < 4) return d;
    if (d.length < 7) return "(" + d.slice(0, 3) + ") " + d.slice(3);
    return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
  }
  Object.keys(RX).forEach(function (k) {
    F[k].addEventListener("input", function () {
      if (k === "zip") { var z = F.zip.value.replace(/\D/g, "").slice(0, 5); if (z !== F.zip.value) F.zip.value = z; }
      if (k === "state") { var s = F.state.value.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase(); if (s !== F.state.value) F.state.value = s; }
      if (k === "phone" && !(window.InputEvent && arguments[0] && arguments[0].inputType === "deleteContentBackward")) {
        var f = formatPhone(F.phone.value); if (f !== F.phone.value) F.phone.value = f;
      }
      sid = null; // content changed: this is a new entry
      validate();
    });
    F[k].addEventListener("blur", function () { touched[k] = true; validate(); });
  });
  function resetForm() {
    ["name", "street", "city", "zip", "phone", "email", "hp"].forEach(function (k) { F[k].value = ""; });
    F.state.value = "FL";
    touched = {}; triedSubmit = false; sid = null; formOpenedAt = 0;
    validate();
  }

  /* ---------------- sending ---------------- */
  function payloadFromForm() {
    if (!sid) sid = newSid();
    return {
      name: clean(F.name.value), street: clean(F.street.value), city: clean(F.city.value),
      state: clean(F.state.value).toUpperCase(), zip: clean(F.zip.value),
      phone: clean(F.phone.value), email: clean(F.email.value).toLowerCase(),
      hp: F.hp.value, sid: sid, openedAt: formOpenedAt || Date.now()
    };
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function fetchJson(url, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms);
    return fetch(url, { method: "GET", cache: "no-store", credentials: "omit", redirect: "follow", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw { http: r.status }; return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }
  // -> {status: "ok"} | {status: "error", error} | {status: "offline"}
  function sendOnce(p) {
    if (!ENDPOINT) return Promise.resolve({ status: "error", error: "not_configured" });
    if (navigator.onLine === false) return Promise.resolve({ status: "offline" });
    var body = { name: p.name, street: p.street, city: p.city, state: p.state, zip: p.zip, phone: p.phone, email: p.email,
      hp: p.hp, sid: p.sid, elapsed: Math.max(0, Date.now() - p.openedAt) };
    var url = ENDPOINT + (ENDPOINT.indexOf("?") < 0 ? "?" : "&") + "action=submit&p=" + encodeURIComponent(JSON.stringify(body)) + "&n=" + Date.now();
    return fetchJson(url, 20000).then(function (j) {
      if (j && j.ok === true) return { status: "ok" };
      return { status: "error", error: (j && j.error) || "server", field: j && j.field };
    }, function (err) {
      if (err && err.http) return { status: "error", error: "http_" + err.http };
      return { status: "offline" };
    });
  }
  function send(p) {
    return sendOnce(p).then(function (r) {
      if (r.status !== "offline" || navigator.onLine === false) return r;
      return sleep(1500).then(function () { return sendOnce(p); }); // one quick retry for a flaky signal
    });
  }

  /* offline queue (silent) */
  function loadQueue() { try { var q = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
  function storeQueue(q) { try { if (q.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); else localStorage.removeItem(QUEUE_KEY); } catch (e) {} }
  function enqueue(p) { var q = loadQueue().filter(function (x) { return x.sid !== p.sid; }); q.push(p); storeQueue(q); }
  var flushing = false;
  function flushQueue() {
    if (flushing || !ENDPOINT || navigator.onLine === false) return;
    var q = loadQueue(); if (!q.length) return;
    flushing = true;
    (function next() {
      var q2 = loadQueue(); if (!q2.length) { flushing = false; return; }
      var p = q2[0];
      sendOnce(p).then(function (r) {
        if (r.status === "ok" || (r.status === "error" && (r.error === "invalid" || r.error === "bad_request"))) {
          storeQueue(loadQueue().filter(function (x) { return x.sid !== p.sid; }));
          next();
        } else flushing = false;
      });
    })();
  }
  window.addEventListener("online", function () { setTimeout(flushQueue, 800); });
  setInterval(flushQueue, 45000);
  setTimeout(flushQueue, 2000);

  /* ---------------- transmission popup ---------------- */
  var tx = $("tx"), txCard = $("tx-card"), done = $("done");
  var bars = [0, 1, 2, 3].map(function (i) { return { el: $("b" + i), pct: $("p" + i), row: $("b" + i).closest(".bar-row") }; });
  function rand(a, b) { return a + Math.random() * (b - a); }
  function planBars() {
    var total = rand(4000, 6000), starts = [], durs = [], s = 0;
    for (var i = 0; i < 4; i++) { var d = rand(1100, 2300); starts.push(s); durs.push(d); s += d * rand(0.45, 0.9); }
    var end = starts[3] + durs[3], k = total / end;
    return bars.map(function (b, i) {
      // random keyframes so each bar speeds up and stalls differently every time
      var n = 2 + Math.floor(Math.random() * 3), pts = [[0, 0]], ts = [], ps = [];
      for (var j = 0; j < n; j++) { ts.push(Math.random()); ps.push(Math.random()); }
      ts.sort(); ps.sort();
      for (j = 0; j < n; j++) pts.push([ts[j], ps[j]]);
      pts.push([1, 1]);
      return { start: starts[i] * k, dur: durs[i] * k, pts: pts };
    });
  }
  function valueAt(plan, el) {
    var x = (el - plan.start) / plan.dur; if (x <= 0) return 0; if (x >= 1) return 1;
    for (var i = 1; i < plan.pts.length; i++) {
      var a = plan.pts[i - 1], b = plan.pts[i];
      if (x <= b[0]) { var f = b[0] === a[0] ? 1 : (x - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * f; }
    }
    return 1;
  }
  function setBar(i, v) {
    var p = Math.round(v * 100);
    bars[i].el.style.width = p + "%"; bars[i].pct.textContent = p + "%";
    bars[i].row.classList.toggle("complete", p >= 100);
  }
  function runBars(resultPromise) {
    // Resolves with the server result once the animation has played out (last bar waits for the server).
    return new Promise(function (resolve) {
      var plan = planBars(), t0 = performance.now(), result = null, lastV = 0, finishFrom = null;
      resultPromise.then(function (r) { result = r; });
      for (var i = 0; i < 4; i++) setBar(i, 0);
      (function frame(now) {
        var el = now - t0, end3 = plan[3].start + plan[3].dur;
        if (result && result.status !== "ok" && el > 1600) { resolve(result); return; }  // stop where they are
        for (var i = 0; i < 3; i++) setBar(i, valueAt(plan[i], el));
        var v;
        if (!result || result.status !== "ok") v = Math.min(valueAt(plan[3], el), 0.92);              // last bar waits for the server
        else if (el < end3) v = Math.max(lastV, valueAt(plan[3], el));        // confirmed early: follow the plan
        else {                                                                // confirmed late: close the gap quickly
          if (finishFrom === null) finishFrom = { at: now, from: lastV };
          v = finishFrom.from + (1 - finishFrom.from) * Math.min(1, (now - finishFrom.at) / 380);
        }
        lastV = v; setBar(3, v);
        if (v >= 1) { for (i = 0; i < 3; i++) setBar(i, 1); setTimeout(function () { resolve(result); }, 350); return; }
        requestAnimationFrame(frame);
      })(t0);
    });
  }
  function showOverlay(el) { el.classList.remove("hidden"); void el.offsetWidth; el.classList.add("show"); }
  function hideOverlay(el) { el.classList.remove("show"); return sleep(460).then(function () { el.classList.add("hidden"); }); }

  function startTransmission() {
    var p = payloadFromForm();
    txCard.classList.remove("failed"); $("tx-fail").classList.add("hidden");
    showOverlay(tx);
    var wait = Math.max(0, MIN_ELAPSED - (Date.now() - p.openedAt));
    var result = sleep(wait).then(function () { return send(p); });
    runBars(result).then(function (r) {
      if (r.status === "ok") return hideOverlay(tx).then(function () { showDone(false); });
      if (r.status === "offline") { enqueue(p); return hideOverlay(tx).then(function () { showDone(true); }); }
      // failed: keep everything typed
      txCard.classList.add("failed");
      $("fail-text").textContent = r.error === "rate_limited" || r.error === "busy" ? t("failRate") : r.error === "invalid" ? t("failInvalid") : t("failText");
      $("tx-fail").classList.remove("hidden");
      $("tx-retry").focus();
    });
  }
  function showDone(queued) {
    done.classList.toggle("queued", queued);
    $("done-title").textContent = queued ? t("queuedTitle") : t("success");
    $("done-text").textContent = queued ? t("queuedText") : t("thanks");
    showOverlay(done);
    var closed = false;
    function close() {
      if (closed) return; closed = true;
      hideOverlay(done).then(function () { resetForm(); sending = false; validate(); goHome(false); });
    }
    setTimeout(close, queued ? 6500 : 3800);
    done.onclick = close;
  }
  $("intake").addEventListener("submit", function (e) {
    e.preventDefault();
    if (sending) return;
    triedSubmit = true;
    if (!validate()) return;
    sending = true; btn.disabled = true;      // lock right away; stays grey for the whole sequence
    playSound("coin");                        // inside the tap, so iOS plays it
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    startTransmission();
  });
  $("tx-retry").addEventListener("click", function () { startTransmission(); });
  $("tx-close").addEventListener("click", function () {
    hideOverlay(tx).then(function () { sending = false; validate(); });
  });

  /* ---------------- settings ---------------- */
  var pingSeq = 0;
  function setConn(state) {
    $("conn").setAttribute("data-state", state);
    $("conn-text").textContent = state === "ok" ? t("connected") : state === "bad" ? t("notConnected") : t("checking");
  }
  function runPing() {
    var my = ++pingSeq; setConn("checking");
    var t0 = Date.now();
    var check = !ENDPOINT || navigator.onLine === false ? Promise.resolve(false)
      : fetchJson(ENDPOINT + (ENDPOINT.indexOf("?") < 0 ? "?" : "&") + "action=ping&n=" + Date.now(), 9000)
          .then(function (j) { return !!(j && j.ok === true); }, function () { return false; });
    check.then(function (ok) {
      setTimeout(function () { if (my === pingSeq) setConn(ok ? "ok" : "bad"); }, Math.max(0, 1500 - (Date.now() - t0)));
    });
  }
  function renderSettings() {
    document.querySelectorAll("[data-setting]").forEach(function (b) {
      var on = settings[b.dataset.setting] === b.dataset.value;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("version-label").textContent = "Artistry Launchpad · " + APP_VERSION;
  }
  $("view-settings").addEventListener("click", function (e) {
    var b = e.target.closest("[data-setting]"); if (!b) return;
    settings[b.dataset.setting] = b.dataset.value; saveSettings();
    if (b.dataset.setting === "theme") applyTheme();
    if (b.dataset.setting === "lang") applyLanguage();
    renderSettings();
  });
  function applyTheme() {
    var light = settings.theme === "light";
    document.body.classList.toggle("light", light); document.documentElement.classList.toggle("light", light);
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", light ? "#355e3b" : "#000000");
  }
  function applyLanguage() {
    document.documentElement.lang = settings.lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (el) { el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph"))); });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) { el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria"))); });
    var st = $("conn").getAttribute("data-state"); setConn(st);
    validate();
  }

  $("start-version").textContent = APP_VERSION;
  applyTheme(); applyLanguage(); resetForm();

  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
