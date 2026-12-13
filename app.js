(function () {
  "use strict";
  var APP_VERSION = "v1.11.1";
  var SETTINGS_KEY = "lp-settings";
  var QUEUE_KEY = "lp-sheet-queue";
  var CACHE_KEY = "lp-clients";
  var SUITE_CONN_KEY = "artistry-suite-connection";   // shared with Estimates and the other Artistry apps
  var APP_NAME = "Launchpad";                        // addedBy / updatedBy
  var MIN_ELAPSED = 4500;                             // the popup always plays at least this long after the form opened
  // Public door: the keyless Launchpad Apps Script URL (ends in /exec). Safe to ship in the app
  // because that script can only add a row or answer a ping; it never returns client data.
  // Leave it empty until Victor sends the URL; clients then see "Not connected".
  var PUBLIC_DOOR = String(((window.LAUNCHPAD_CONFIG || {}).publicDoor) || "").trim();

  function $(id) { return document.getElementById(id); }
  function escapeHtml(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------------- text ---------------- */
  var UI = {
    en: {
      home: "Home", enterData: "Enter Data", settings: "Settings", yourInfo: "Your information",
      intro: "Tell us where the project is and how to reach you. It takes about a minute.",
      clientName: "Name", namePh: "e.g. John Smith", street: "Street", streetPh: "e.g. 123 Green Ave", sugAttrib: "Suggestions: Photon · © OpenStreetMap contributors",
      city: "City", cityPh: "e.g. Palm Beach Gardens", state: "State", statePh: "FL", zip: "Zip", zipPh: "33410",
      phone: "Phone", phonePh: "561-555-0123", email: "Email", emailPh: "e.g. jane@email.com",
      errName: "Please enter your name.", errStreet: "Please enter the house number and street.",
      errCity: "Please enter just the city name, for example Palm Beach Gardens.", errState: "2 letters, e.g. FL", errZip: "5 digits (or 9 with a dash)",
      errPhone: "Please enter a real 10-digit U.S. phone number with its area code, for example 561-555-0123.", errEmail: "Please enter a valid email, for example jane@email.com.",
      warnNote: "You can still submit.",
      contactHint: "",
      contactNeed: "",
      hub: "Hub", share: "Share link", shareTitle: "Artistry Pavers – Client info", shareText: "Please fill in your info for your Artistry Pavers estimate.", linkCopied: "Link copied", optional: "(optional)", work: "Brief description of the work needed", workPh: "e.g. New paver driveway, about 600 sq ft", heard: "How did you hear about us?", heardPh: "e.g. A neighbor, Google, Instagram", langEn: "English", langEs: "Spanish",
      photo: "Add a photo of the area", photoTake: "Take photo", photoGallery: "Choose from gallery", photoRemove: "Remove photo", photoBusy: "Getting your photo ready…",
      photoHint: "One photo is plenty: just the area where the work will be done.", photoReady: "Photo ready ({kb} KB)",
      photoErrType: "That file isn't a photo. Please choose a picture, or send your information without one.",
      photoErrRead: "We couldn't open that photo (some iPhone photo types can't be read here). Please pick a different one, or send your information without a photo. Everything else will still go through.",
      photoErrBig: "That photo is too large to prepare. Please pick a different one, or send without a photo.",
      thanksNoPhoto: "Thanks! Your information was sent, but the photo didn't make it. Artistry Pavers may ask you to text it to them. We'll reach out soon to schedule your visit.",
      submit: "Submit", language: "Language", appearance: "Appearance", dark: "Dark", light: "Light",
      connection: "Connection", checking: "Checking…", connected: "Connected", notConnected: "Not connected",
      sheetTitle: "Client list connection", sheetD: "Shared with other Artistry apps on this device.",
      sheetUrl: "Connection URL", sheetKey: "Private key", sheetKeyPh: "Paste your key", testConn: "Test connection",
      testOk: "Connected. {n} clients found.", testBad: "Could not connect. Check the URL and your connection.",
      testKey: "The key doesn't match. Check it and try again.",
      transmitting: "Secure transmission", b1: "Connecting to servers", b2: "Securing encryption",
      b3: "Sending private data", b4: "Closing secure channel",
      failed: "Transmission failed", failText: "Your information was not sent. Nothing you typed was lost.",
      failNotSetup: "This device isn't connected to the client list yet, so nothing was sent. Nothing you typed was lost.",
      failRate: "Our system is busy right now. Please try again in a few minutes. Nothing you typed was lost.",
      failInvalid: "Something in the form doesn't look right. Please check it and try again.", failField: "One thing needs fixing: {msg}",
      failKey: "The connection key was not accepted. Nothing you typed was lost.",
      tryAgain: "Try again", back: "Back to form",
      success: "Successful Transmission", thanks: "Thanks! Artistry Pavers will reach out soon to schedule your visit.",
      queuedTitle: "Saved on this device",
      queuedText: "There's no connection right now. Your information will send automatically as soon as you're back online. If you close this page, just open the link again later.",
      pickClient: "Pick client from list", pickSearchPh: "Search by name, street or city", close: "Close",
      pickLoading: "Loading clients…", pickNone: "No client matches.", pickEmpty: "The list is empty.",
      pickCached: "Offline. Showing the copy saved on this device from {when}.", pickPicked: "Client picked. Changes update that client.",
      linked: "Linked to {id}",
      updateReady: "New version ready, tap to refresh"
    },
    es: {
      home: "Inicio", enterData: "Ingresar datos", settings: "Ajustes", yourInfo: "Su información",
      intro: "Díganos dónde es el proyecto y cómo comunicarnos con usted. Toma alrededor de un minuto.",
      clientName: "Nombre", namePh: "ej. Juan Pérez", street: "Calle", streetPh: "ej. 123 Green Ave", sugAttrib: "Sugerencias: Photon · © colaboradores de OpenStreetMap",
      city: "Ciudad", cityPh: "ej. Palm Beach Gardens", state: "Estado", statePh: "FL", zip: "Código postal", zipPh: "33410",
      phone: "Teléfono", phonePh: "561-555-0123", email: "Correo electrónico", emailPh: "ej. ana@correo.com",
      errName: "Por favor escriba su nombre.", errStreet: "Por favor escriba el número y la calle.",
      errCity: "Por favor escriba solo el nombre de la ciudad, por ejemplo Palm Beach Gardens.", errState: "2 letras, ej. FL", errZip: "5 dígitos (o 9 con un guion)",
      errPhone: "Por favor escriba un número real de 10 dígitos de EE. UU. con su código de área, por ejemplo 561-555-0123.", errEmail: "Por favor escriba un correo válido, por ejemplo ana@correo.com.",
      warnNote: "Aun así puede enviar.",
      contactHint: "",
      contactNeed: "",
      hub: "Central", share: "Compartir enlace", shareTitle: "Artistry Pavers – Client info", shareText: "Por favor llene su información para su estimado de Artistry Pavers.", linkCopied: "Enlace copiado", optional: "(opcional)", work: "Breve descripción del trabajo que necesita", workPh: "ej. Entrada nueva de adoquines, unos 600 pies cuadrados", heard: "¿Cómo se enteró de nosotros?", heardPh: "ej. Un vecino, Google, Instagram", langEn: "Inglés", langEs: "Español",
      photo: "Agregue una foto del área", photoTake: "Tomar foto", photoGallery: "Elegir de la galería", photoRemove: "Quitar foto", photoBusy: "Preparando su foto…",
      photoHint: "Una sola foto es suficiente: solo el área donde se hará el trabajo.", photoReady: "Foto lista ({kb} KB)",
      photoErrType: "Ese archivo no es una foto. Por favor elija una imagen, o envíe su información sin ella.",
      photoErrRead: "No pudimos abrir esa foto (algunos tipos de foto de iPhone no se pueden leer aquí). Por favor elija otra, o envíe su información sin foto. Todo lo demás se enviará igual.",
      photoErrBig: "Esa foto es demasiado grande para prepararla. Por favor elija otra, o envíe sin foto.",
      thanksNoPhoto: "¡Gracias! Su información se envió, pero la foto no llegó. Artistry Pavers podría pedirle que se la envíe por mensaje de texto. Nos comunicaremos pronto para programar su visita.",
      submit: "Enviar", language: "Idioma", appearance: "Apariencia", dark: "Oscuro", light: "Claro",
      connection: "Conexión", checking: "Verificando…", connected: "Conectado", notConnected: "Sin conexión",
      sheetTitle: "Conexión de la lista de clientes", sheetD: "Compartida con otras apps de Artistry en este dispositivo.",
      sheetUrl: "URL de conexión", sheetKey: "Clave privada", sheetKeyPh: "Pegue su clave", testConn: "Probar conexión",
      testOk: "Conectado. {n} clientes encontrados.", testBad: "No se pudo conectar. Revise la URL y su conexión.",
      testKey: "La clave no coincide. Revísela e intente de nuevo.",
      transmitting: "Transmisión segura", b1: "Conectando con los servidores", b2: "Asegurando el cifrado",
      b3: "Enviando datos privados", b4: "Cerrando el canal seguro",
      failed: "Transmisión fallida", failText: "Su información no se envió. No se perdió nada de lo que escribió.",
      failNotSetup: "Este dispositivo aún no está conectado a la lista de clientes, así que no se envió nada. No se perdió nada de lo que escribió.",
      failRate: "Nuestro sistema está ocupado. Por favor intente de nuevo en unos minutos. No se perdió nada de lo que escribió.",
      failInvalid: "Algo en el formulario no se ve bien. Por favor revíselo e intente de nuevo.", failField: "Algo necesita corrección: {msg}",
      failKey: "No se aceptó la clave de conexión. No se perdió nada de lo que escribió.",
      tryAgain: "Intentar de nuevo", back: "Volver al formulario",
      success: "Transmisión exitosa", thanks: "¡Gracias! Artistry Pavers se comunicará pronto para programar su visita.",
      queuedTitle: "Guardado en este dispositivo",
      queuedText: "No hay conexión en este momento. Su información se enviará automáticamente cuando vuelva a tener conexión. Si cierra esta página, abra el enlace de nuevo más tarde.",
      pickClient: "Elegir cliente de la lista", pickSearchPh: "Buscar por nombre, calle o ciudad", close: "Cerrar",
      pickLoading: "Cargando clientes…", pickNone: "Ningún cliente coincide.", pickEmpty: "La lista está vacía.",
      pickCached: "Sin conexión. Mostrando la copia guardada en este dispositivo del {when}.", pickPicked: "Cliente elegido. Los cambios actualizan a ese cliente.",
      linked: "Vinculado a {id}",
      updateReady: "Nueva versión lista, toque para actualizar"
    }
  };

  function fmt(s, vars) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; }); }
  var settings = { lang: /^es\b/i.test(navigator.language || "") ? "es" : "en", theme: "dark" };
  try { var s0 = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"); if (s0) { if (s0.lang === "en" || s0.lang === "es") settings.lang = s0.lang; if (s0.theme === "dark" || s0.theme === "light") settings.theme = s0.theme; } } catch (e) {}
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify({ lang: settings.lang, theme: settings.theme })); } catch (e) {} }
  function t(k, vars) { var tb = UI[settings.lang] || UI.en; return fmt(tb[k] != null ? tb[k] : (UI.en[k] != null ? UI.en[k] : k), vars); }

  /* ---------------- shared connection (same key and shape as Artistry Estimates v1.4) ---------------- */
  // Stored only on this device, never in the code or repo. Clients' phones have none, so they cannot read or write the list.
  var conn = { url: "", key: "" };
  function readSharedConnection() {
    try {
      var c = JSON.parse(localStorage.getItem(SUITE_CONN_KEY) || "null");
      if (c && typeof c === "object") { conn.url = String(c.url || ""); conn.key = String(c.key || ""); }
    } catch (e) {}
  }
  function writeSharedConnection() { try { localStorage.setItem(SUITE_CONN_KEY, JSON.stringify({ url: conn.url, key: conn.key })); } catch (e) {} }
  readSharedConnection();
  function sheetConfigured() { return !!(conn.url && conn.key); }
  function hasPublicDoor() { return /^https:\/\//i.test(PUBLIC_DOOR); }
  function canSend() { return sheetConfigured() || hasPublicDoor(); }
  // The setup fields are not shown to clients: only on a device that already has a saved connection, or when Victor opens the link ending in #setup once.
  function staffMode() { return sheetConfigured() || /(^|[#&])setup\b/.test(location.hash); }

  /* ---------------- sound (same files and approach as Artistry Estimates / Templates) ---------------- */
  var audioCtx = null, buffers = { click: null }, soundsLoaded = false, htmlAudio = {};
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
    ["click"].forEach(function (n) {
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
  var FIELDS = ["name", "street", "city", "state", "zip", "phone", "email"];
  var F = { name: $("f-name"), street: $("f-street"), city: $("f-city"), state: $("f-state"), zip: $("f-zip"), phone: $("f-phone"), email: $("f-email"), work: $("f-work"), heard: $("f-heard"), hp: $("f-hp") };
  var btn = $("submit-btn");
  var touched = {}, formOpenedAt = 0, sending = false, triedSubmit = false, picked = null, swUpdateWaiting = false;
  function onFormShown() { if (!formOpenedAt) formOpenedAt = Date.now(); renderPickBtn(); validate(); }

  function clean(v) { return String(v || "").replace(/\s+/g, " ").trim(); }
  function safe(v) { return clean(v).replace(/^[=+\-@\t\r]+/, "").trim(); }   // a value must never start like a spreadsheet formula
  var WORK_MAX = 1000, HEARD_MAX = 200;
  // Optional free text: trim, collapse spaces (keep line breaks in the work description), strip formula-like starts, limit length.
  function freeText(v, max, keepLines) {
    var s = String(v || "").replace(/\r\n?/g, "\n");
    s = keepLines ? s.replace(/[^\S\n]+/g, " ") : s.replace(/\s+/g, " ");
    if (keepLines) s = s.split("\n").map(function (l) { return l.trim(); }).join("\n").replace(/\n{3,}/g, "\n\n");
    s = s.trim().replace(/^[=+\-@\t\r]+/, "").trim();
    if (s.length > max) s = s.slice(0, max).trim().replace(/^[=+\-@\t\r]+/, "").trim();
    return s;
  }
  function digits(v) { return String(v || "").replace(/\D/g, ""); }
  function looksLikeEmail(v) { v = clean(v); return v.length <= 120 && /^[^\s@=+]+@[^\s@]+\.[A-Za-z]{2,}$/.test(v); }
  function looksLikeZip(v) { return /^\d{5}(-\d{4})?$|^\d{9}$/.test(clean(v)); }
  // US mobile: strip a leading country code 1 / +1 only when there are exactly 11 digits
  // (a 10-digit number that happens to start with 1, like 111-222-3555, must not lose a digit).
  // Stored as 561-555-0100, the same text format the public-door script already uses.
  function nationalDigits(v) {
    var d = String(v || "").replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    return d;
  }
  function formatPhone(v) {
    var d = nationalDigits(v);
    if (!d.length) return "";
    if (d.length < 4) return d;
    if (d.length < 7) return d.slice(0, 3) + "-" + d.slice(3);
    if (d.length <= 10) return d.slice(0, 3) + "-" + d.slice(3, 6) + "-" + d.slice(6);
    return d;
  }
  // Same rule as the script: 10 digits, area code and exchange start with 2-9 (so 123-456-7890 or 000-000-0000 are not accepted).
  function looksLikePhone(v) { return /^[2-9]\d{2}[2-9]\d{6}$/.test(nationalDigits(v)); }
  function applyPhoneFormat(el) {
    var start = el.selectionStart, before = (el.value || "").slice(0, start);
    var bd = nationalDigits(before);
    if (bd.length > 10) bd = bd.slice(0, 10);
    var next = formatPhone(el.value);
    if (next === el.value) return;
    el.value = next;
    var pos = 0, seen = 0;
    while (pos < next.length && seen < bd.length) { if (/\d/.test(next.charAt(pos))) seen++; pos++; }
    try { el.setSelectionRange(pos, pos); } catch (e) {}
  }
  function bindPhoneField(el) {
    function run() { applyPhoneFormat(el); validate(); }
    ["input", "change", "keyup", "compositionend"].forEach(function (ev) {
      el.addEventListener(ev, run);
    });
    el.addEventListener("blur", function () { applyPhoneFormat(el); touched.phone = true; validate(); });
    el.addEventListener("paste", function () { setTimeout(run, 0); });
  }
  var REQ = {
    name: function (v) { v = safe(v); return v.length >= 2 && /[A-Za-zÀ-ÿ]/.test(v); },
    street: function (v) { v = safe(v); return v.length >= 3 && /\d/.test(v) && /[A-Za-zÀ-ÿ]/.test(v); },
    city: function (v) { v = safe(v); return v.length >= 2 && v.length <= 60 && /^[A-Za-zÀ-ÿ .'\-]+$/.test(v); },   // same letters-only rule as the script
    state: function (v) { return /^[A-Za-z]{2}$/.test(clean(v)); },
    zip: looksLikeZip,
    phone: looksLikePhone,
    email: function (v) { v = clean(v); return !v || looksLikeEmail(v); }   // optional, but valid if filled in
  };
  var serverRejected = {};   // field -> the exact text the script refused; editing the field clears it
  function validate() {
    var all = true;
    Object.keys(REQ).forEach(function (k) {
      var ok = REQ[k](F[k].value) && serverRejected[k] !== F[k].value; if (!ok) all = false;
      var show = !ok && (touched[k] || triedSubmit);
      $("e-" + k).classList.toggle("hidden", !show);
      F[k].classList.toggle("need", show);
      F[k].classList.remove("warnfield");
    });
    var ready = all && !photoBusy;      // wait for a photo that is still being prepared
    if (!sending) btn.disabled = !ready;
    return ready;
  }
  FIELDS.forEach(function (k) {
    if (k === "phone") { bindPhoneField(F.phone); return; }
    F[k].addEventListener("input", function () {
      if (k === "zip") { var z = F.zip.value.replace(/[^\d-]/g, "").slice(0, 10); if (z !== F.zip.value) F.zip.value = z; }
      if (k === "state") { var s = F.state.value.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase(); if (s !== F.state.value) F.state.value = s; }
      validate();
    });
    F[k].addEventListener("blur", function () { touched[k] = true; validate(); });
  });

  /* ---------------- address suggestions (same approach as Artistry Route: Photon, free, no key) ----------------
     Photon (photon.komoot.io, OpenStreetMap data) needs no API key, so nothing secret ships in this public app.
     Only the street text the client typed is sent, after a 300 ms pause, and only once they have typed 3+ characters.
     If the lookup fails or is offline the list simply stays hidden and normal typing works exactly as before. */
  var STATES = { Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT", Delaware: "DE", "District of Columbia": "DC", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA", Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV", "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT", Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY" };
  var PHOTON = "https://photon.komoot.io/api/";
  var BIAS = { lat: 26.82, lon: -80.14 };               // Palm Beach Gardens / Palm Beach County
  var FL_BBOX = "-87.7,24.4,-79.8,31.1";                // Florida first, then anywhere in the US
  function photonUrl(q, limit, bbox) {
    return PHOTON + "?q=" + encodeURIComponent(q) + "&limit=" + limit + "&lang=en&lat=" + BIAS.lat + "&lon=" + BIAS.lon + "&location_bias_scale=0.6" + (bbox ? "&bbox=" + FL_BBOX : "");
  }
  function parsePhoton(j, typed) {
    var out = [], seen = {}, num = /^\s*(\d+[A-Za-z]?)\b/.exec(typed || "");
    ((j && j.features) || []).forEach(function (f) {
      var p = f.properties || {};
      if (p.countrycode !== "US") return;
      var st = p.housenumber ? p.street : (p.street || (p.type === "street" ? p.name : ""));
      if (!st) return;
      var line = p.housenumber ? p.housenumber + " " + st : (num ? num[1] + " " + st : st);
      var zip = String(p.postcode || "").replace(/\D/g, "").slice(0, 5);           // 5-digit zip only
      var it = { street: line, city: p.city || p.locality || p.district || "", state: STATES[p.state] || "", zip: zip.length === 5 ? zip : "" };
      var k = [it.street, it.city, it.zip].join("|").toLowerCase();
      if (!seen[k]) { seen[k] = 1; out.push(it); }
    });
    return out;
  }
  function photonSearch(q, signal) {
    function go(bbox) {
      return fetch(photonUrl(q, 8, bbox), { headers: { "Accept": "application/json" }, signal: signal }).then(function (r) {
        if (!r.ok) throw new Error("http-" + r.status); return r.json();
      }).then(function (j) { return parsePhoton(j, q); });
    }
    return go(true).then(function (l) { return l.length ? l : go(false); });
  }
  var sugBox = $("sugg"), sugTimer = null, sugSeq = 0, sugAbort = null, sugCache = {}, sugItems = [];
  function hideSugg() {
    sugSeq++; if (sugTimer) clearTimeout(sugTimer);
    if (sugAbort) { try { sugAbort.abort(); } catch (e) {} sugAbort = null; }
    sugBox.classList.add("hidden"); sugBox.innerHTML = ""; sugItems = [];
    F.street.setAttribute("aria-expanded", "false");
  }
  function renderSugg(list) {
    sugItems = list;
    if (!list.length) { sugBox.classList.add("hidden"); sugBox.innerHTML = ""; F.street.setAttribute("aria-expanded", "false"); return; }
    sugBox.innerHTML = list.map(function (it, i) {
      var l2 = [it.city, [it.state, it.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      return '<button type="button" role="option" class="sugg-item" data-sug="' + i + '"><span class="sn">' + escapeHtml(it.street) + '</span><span class="sa">' + escapeHtml(l2) + "</span></button>";
    }).join("") + '<p class="sugg-attr">' + escapeHtml(t("sugAttrib")) + "</p>";
    sugBox.classList.remove("hidden");
    F.street.setAttribute("aria-expanded", "true");
  }
  function onStreetInput() {
    var q = clean(F.street.value);
    if (sugTimer) clearTimeout(sugTimer);
    if (q.length < 3) { hideSugg(); return; }
    sugTimer = setTimeout(function () {                          // debounce: one lookup after the typing pauses
      if (navigator.onLine === false) { hideSugg(); return; }
      var key = q.toLowerCase();
      if (sugCache[key]) { renderSugg(sugCache[key]); return; }
      var seq = ++sugSeq; if (sugAbort) { try { sugAbort.abort(); } catch (e) {} }
      sugAbort = window.AbortController ? new AbortController() : null;
      photonSearch(q, sugAbort && sugAbort.signal).then(function (list) {
        if (seq !== sugSeq) return;
        list = list.slice(0, 5); sugCache[key] = list; renderSugg(list);
      }, function () { if (seq === sugSeq) { sugBox.classList.add("hidden"); sugBox.innerHTML = ""; } });   // offline / blocked: typing keeps working
    }, 300);
  }
  F.street.addEventListener("input", onStreetInput);
  F.street.addEventListener("keydown", function (e) { if (e.key === "Escape") hideSugg(); });
  F.street.addEventListener("blur", function () { setTimeout(function () { if (document.activeElement !== F.street) { sugBox.classList.add("hidden"); F.street.setAttribute("aria-expanded", "false"); } }, 350); });
  F.street.addEventListener("focus", function () { if (sugItems.length && clean(F.street.value).length >= 3) { sugBox.classList.remove("hidden"); F.street.setAttribute("aria-expanded", "true"); } });
  sugBox.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sug]"); if (!b) return;
    var it = sugItems[Number(b.dataset.sug)]; if (!it) return;
    F.street.value = it.street;
    if (it.city) F.city.value = it.city;
    if (it.zip) F.zip.value = it.zip;
    if (it.state) F.state.value = it.state;
    ["street", "city", "state", "zip"].forEach(function (k) { touched[k] = true; });   // fields stay editable; this only runs validation
    hideSugg(); validate();
  });

  function snapshot(src) {
    src = src || {};
    return { name: safe(src.name), street: safe(src.street), city: safe(src.city), state: clean(src.state).toUpperCase(),
      zip: clean(src.zip), phone: formatPhone(src.phone), email: clean(src.email).toLowerCase() };
  }
  function formContact() {
    var o = {}; FIELDS.forEach(function (k) { o[k] = F[k].value; });
    o = snapshot(o);
    o.work = freeText(F.work.value, WORK_MAX, true);      // optional
    o.heard = freeText(F.heard.value, HEARD_MAX, false);  // optional
    return o;
  }
  function extraNote(contact) {
    var parts = [];
    if (contact.work) parts.push("Work needed: " + contact.work.replace(/\s*\n+\s*/g, " "));
    if (contact.heard) parts.push("Heard about us: " + contact.heard);
    return parts.join("; ");
  }
  function fillContact(src) {
    src = src || {};
    FIELDS.forEach(function (k) {
      var v = String(src[k] || "");
      if (k === "state") v = (v || "FL").toUpperCase() || "FL";
      if (k === "phone") v = formatPhone(v);
      F[k].value = v;
    });
    validate();
  }
  function newSid() {
    var a = new Uint8Array(12);
    try { crypto.getRandomValues(a); } catch (e) { for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }
  function resetForm() {
    FIELDS.concat(["work", "heard", "hp"]).forEach(function (k) { F[k].value = ""; });
    F.state.value = "FL";
    touched = {}; triedSubmit = false; formOpenedAt = 0; picked = null; serverRejected = {}; badField = ""; renderLinked(); hideSugg();
    $("pick-panel").classList.add("hidden");
    clearPhoto();
  }

  /* ---------------- optional project photo (v1.11) ----------------
     One photo. It is decoded here, turned upright, shrunk to about 1600 px on its long side and saved as a JPEG so it uploads fast
     on a phone. It is sent only through the public door (client phones). Staff phones that use the shared sheet connection do not
     show this box: the shared script cannot take photos. Nothing here is a secret: the photo goes only to the Launchpad script. */
  var PHOTO_EDGE = 1600, PHOTO_B64_TARGET = 1500000, PHOTO_RAW_MAX = 80 * 1024 * 1024, PHOTO_MAX_PIXELS = 200 * 1000 * 1000;
  var photo = null;            // { data: base64 (no prefix), type, name, bytes, w, h, preview: data URL }
  var photoBusy = false, photoErrKey = "", photoSeq = 0;
  function readAsDataURL(blob) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result || "")); };
      fr.onerror = function () { rej(new Error("read")); };
      fr.readAsDataURL(blob);
    });
  }
  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { rej(new Error("decode")); };
      im.src = src;
    });
  }
  // Decode with an <img> (browsers apply the camera's rotation tag, so the picture comes out upright); fall back to createImageBitmap.
  function decodePhoto(file) {
    return readAsDataURL(file).then(loadImg).then(function (im) { return { src: im, w: im.naturalWidth, h: im.naturalHeight }; })
      .catch(function () {
        if (!window.createImageBitmap) throw new Error("decode");
        var p; try { p = createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { p = createImageBitmap(file); }
        return p.then(function (bm) { return { src: bm, w: bm.width, h: bm.height }; });
      });
  }
  function canvasJpeg(img, w, h, q) {
    return new Promise(function (res, rej) {
      var cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      var cx = cv.getContext("2d"); if (!cx) { rej(new Error("canvas")); return; }
      cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h);      // PNG/WebP with see-through areas become white, not black
      cx.drawImage(img.src, 0, 0, w, h);
      cv.toBlob(function (b) { if (b) res(b); else rej(new Error("canvas")); }, "image/jpeg", q);
    });
  }
  // Shrink: long edge 1600, JPEG quality 0.8; if the text form is still over about 1.5 MB, lower the quality, then the size.
  function encodePhoto(img) {
    var scale = Math.min(1, PHOTO_EDGE / Math.max(img.w, img.h));
    var steps = [[scale, 0.8], [scale, 0.7], [scale, 0.6], [scale * 0.8, 0.6], [scale * 0.65, 0.55], [scale * 0.5, 0.5]];
    function attempt(i) {
      var s = steps[i], w = Math.max(1, Math.round(img.w * s[0])), h = Math.max(1, Math.round(img.h * s[0]));
      return canvasJpeg(img, w, h, s[1]).then(function (blob) {
        if (blob.size * 4 / 3 <= PHOTO_B64_TARGET || i === steps.length - 1) return { blob: blob, w: w, h: h };
        return attempt(i + 1);
      });
    }
    return attempt(0);
  }
  function setPhotoError(k) { photoErrKey = k || ""; renderPhoto(); }
  function clearPhoto() { photoSeq++; photo = null; photoBusy = false; photoErrKey = ""; $("f-photo").value = ""; $("f-photo-camera").value = ""; renderPhoto(); validate(); }
  function renderPhoto() {
    var box = $("photo-box"); if (!box) return;
    box.classList.toggle("hidden", sheetConfigured());      // staff phones: shared script, no photo
    $("photo-preview").classList.toggle("hidden", !photo);
    $("photo-actions").classList.toggle("hidden", !!photo);
    ["photo-camera", "photo-pick"].forEach(function (id) { $(id).disabled = photoBusy; });
    var busy = $("photo-busy"); busy.textContent = photoBusy ? t("photoBusy") : ""; busy.classList.toggle("hidden", !photoBusy);
    if (photo) { $("photo-img").src = photo.preview; $("photo-meta").textContent = t("photoReady", { kb: Math.max(1, Math.round(photo.bytes / 1024)) }); }
    var er = $("photo-err"); er.textContent = photoErrKey ? t(photoErrKey) : ""; er.classList.toggle("hidden", !photoErrKey);
    $("photo-hint").classList.toggle("hidden", !!photoErrKey);
  }
  function onPhotoChosen(file) {
    var my = ++photoSeq;
    photo = null; photoErrKey = "";
    if (!file) { photoBusy = false; renderPhoto(); validate(); return; }
    var type = String(file.type || "").toLowerCase();
    if ((type && type.indexOf("image/") !== 0) || type === "image/svg+xml") { photoBusy = false; setPhotoError("photoErrType"); validate(); return; }
    if (file.size > PHOTO_RAW_MAX) { photoBusy = false; setPhotoError("photoErrBig"); validate(); return; }
    photoBusy = true; renderPhoto(); validate();
    decodePhoto(file).then(function (img) {
      if (!(img.w > 0 && img.h > 0)) throw new Error("decode");
      if (img.w * img.h > PHOTO_MAX_PIXELS) { var e = new Error("big"); throw e; }
      return encodePhoto(img);
    }).then(function (enc) {
      return readAsDataURL(enc.blob).then(function (url) {
        if (my !== photoSeq) return;                      // the client removed it or chose another one meanwhile
        var comma = url.indexOf(",");
        photo = { data: url.slice(comma + 1), type: "image/jpeg", name: "project-photo.jpg", bytes: enc.blob.size, w: enc.w, h: enc.h, preview: url };
        photoBusy = false; photoErrKey = ""; renderPhoto(); validate();
      });
    }).catch(function (err) {
      if (my !== photoSeq) return;
      photo = null; photoBusy = false;
      setPhotoError(err && err.message === "big" ? "photoErrBig" : "photoErrRead"); validate();
    });
  }
  ["f-photo", "f-photo-camera"].forEach(function (id) {            // gallery and camera feed the same one-photo pipeline
    $(id).addEventListener("change", function () { var f = this.files && this.files[0]; onPhotoChosen(f || null); this.value = ""; });
  });
  $("photo-pick").addEventListener("click", function () { if (!photoBusy) $("f-photo").click(); });
  $("photo-camera").addEventListener("click", function () { if (!photoBusy) $("f-photo-camera").click(); });
  $("photo-remove").addEventListener("click", clearPhoto);

  /* ---------------- shared client list (Estimates v1.4 protocol) ---------------- */
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function sheetRequest(action, extra) {
    var u;
    try { u = new URL(String(conn.url).trim()); } catch (e) { return Promise.reject(new Error("bad-url")); }
    if (u.protocol !== "https:") return Promise.reject(new Error("bad-url"));
    u.searchParams.set("action", action); u.searchParams.set("key", String(conn.key).trim());
    if (extra) Object.keys(extra).forEach(function (k) { u.searchParams.set(k, extra[k]); });
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    return fetch(u.toString(), { method: "GET", redirect: "follow", cache: "no-store", credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error("http-" + r.status); return r.json(); },
            function () { throw new Error("offline"); })
      .then(function (j) {
        if (!j || j.ok !== true) throw new Error(j && j.error === "unauthorized" ? "unauthorized" : (j && j.error) || "bad-response");
        return j;
      })
      .finally(function () { clearTimeout(timer); });
  }
  function loadCache() { try { var c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); return c && Array.isArray(c.clients) ? c : null; } catch (e) { return null; } }
  function saveCache(list) { try { localStorage.setItem(CACHE_KEY, JSON.stringify({ saved: new Date().toISOString(), clients: list })); } catch (e) {} }
  function fetchClients() {
    return sheetRequest("list").then(function (j) { var list = Array.isArray(j.clients) ? j.clients : []; saveCache(list); return list; });
  }
  function sheetUpsert(client) { return sheetRequest("upsert", { client: JSON.stringify(client) }); }
  function normKey(name, street) {
    return clean(name).toLowerCase() + "\t" + clean(street).toLowerCase();
  }
  function findClientMatch(list, name, street) {
    var key = normKey(name, street);
    for (var i = 0; i < (list || []).length; i++) if (normKey(list[i].name, list[i].street) === key) return list[i];
    return null;
  }
  function findById(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i]; return null; }
  function sameValue(k, a, b) {
    a = clean(a); b = clean(b);
    return k === "email" || k === "state" ? a.toLowerCase() === b.toLowerCase() : a === b;
  }
  // matched = found by the name + street duplicate guard: those two already match (ignoring case), so never rewrite them.
  function buildPayload(contact, id, base, matched) {
    var payload = { updatedBy: APP_NAME };
    if (id) {
      payload.id = id;
      var b = snapshot(base || {});
      FIELDS.forEach(function (k) {
        if (matched && (k === "name" || k === "street")) return;
        if (contact[k] && !sameValue(k, contact[k], b[k])) payload[k] = contact[k];   // only changed, only non-empty
      });
    } else {
      payload.addedBy = APP_NAME;
      FIELDS.forEach(function (k) { if (contact[k]) payload[k] = contact[k]; });
    }
    return payload;
  }
  function patchCache(row) {
    var c = loadCache(); if (!c || !row || !row.id) return;
    var list = c.clients.slice(), i = -1; list.forEach(function (x, n) { if (x.id === row.id) i = n; });
    if (i >= 0) list[i] = Object.assign({}, list[i], row); else list.push(row);
    saveCache(list);
  }
  function doorError(j) { var e = new Error((j && j.error) || "bad-response"); if (j && j.field) e.field = String(j.field); return e; }
  function doorRequest(action, body) {
    var u;
    try { u = new URL(PUBLIC_DOOR); } catch (e) { return Promise.reject(new Error("bad-url")); }
    if (u.protocol !== "https:") return Promise.reject(new Error("bad-url"));
    u.searchParams.set("action", action);
    if (action === "submit") u.searchParams.set("p", JSON.stringify(body || {}));
    u.searchParams.set("n", String(Date.now()));
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    return fetch(u.toString(), { method: "GET", redirect: "follow", cache: "no-store", credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error("http-" + r.status); return r.json(); },
            function () { throw new Error("offline"); })
      .then(function (j) {
        if (!j || j.ok !== true) throw doorError(j);
        return j;
      })
      .finally(function () { clearTimeout(timer); });
  }
  // Photo path: the picture is far too big for the address line, so it goes in a POST body (plain text JSON: no preflight, same as the GET answers).
  function doorPost(body) {
    var u;
    try { u = new URL(PUBLIC_DOOR); } catch (e) { return Promise.reject(new Error("bad-url")); }
    if (u.protocol !== "https:") return Promise.reject(new Error("bad-url"));
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 60000);       // a photo needs longer on a slow phone
    var payload = Object.assign({ action: "submit" }, body);
    return fetch(u.toString(), { method: "POST", body: JSON.stringify(payload), headers: { "Content-Type": "text/plain;charset=utf-8" }, redirect: "follow", cache: "no-store", credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error("http-" + r.status); return r.json(); },
            function () { throw new Error("offline"); })
      .then(function (j) {
        if (!j || j.ok !== true) throw doorError(j);
        return j;
      })
      .finally(function () { clearTimeout(timer); });
  }
  function syncDoor(rec) {
    if (!hasPublicDoor()) return Promise.resolve({ status: "error", error: "not_setup" });
    if (navigator.onLine === false) return Promise.resolve({ status: "offline" });
    if (!rec.sid) rec.sid = newSid();
    var body = {
      name: rec.contact.name, street: rec.contact.street, city: rec.contact.city, state: rec.contact.state,
      zip: rec.contact.zip, phone: rec.contact.phone, email: rec.contact.email,
      work: rec.contact.work || "", heard: rec.contact.heard || "", lang: settings.lang === "es" ? "es" : "en",
      hp: rec.hp || "", sid: rec.sid, elapsed: Math.max(0, Date.now() - (rec.openedAt || Date.now()))
    };
    function failed(err) {
      if (err.message === "offline") return { status: "offline" };
      var out = { status: "error", error: err.message === "invalid" ? "invalid" : err.message === "rate_limited" || err.message === "busy" ? err.message : "server" };
      if (out.error === "invalid" && err.field) out.field = err.field;
      return out;
    }
    if (!rec.photo || !rec.photo.data) return doorRequest("submit", body).then(function () { return { status: "ok" }; }, failed);
    body.photo = rec.photo.data; body.photoType = rec.photo.type || "image/jpeg"; body.photoName = rec.photo.name || "project-photo.jpg";
    return doorPost(body).then(function () { return { status: "ok" }; }, function (err) {
      if (err.message === "rate_limited" || err.message === "busy" || err.message === "invalid") return failed(err);
      // The photo upload itself ran into trouble: send everything else the usual way (same entry id, so it is never stored twice).
      var plain = Object.assign({}, body); delete plain.photo; delete plain.photoType; delete plain.photoName;
      return doorRequest("submit", plain).then(function () { return { status: "ok", photoDropped: true }; }, failed);
    });
  }
  // rec = { contact, clientId, baseline, sid, openedAt, hp }  ->  {status:"ok"} | {status:"offline"} | {status:"error", error}
  // Staff devices (shared key) use the Estimates v1.4 upsert. Client devices use the keyless public door.
  function syncRecord(rec) {
    if (sheetConfigured()) return syncShared(rec);
    return syncDoor(rec);
  }
  function syncShared(rec) {
    if (!sheetConfigured()) return Promise.resolve({ status: "error", error: "not_setup" });
    if (navigator.onLine === false) return Promise.resolve({ status: "offline" });
    var chain = fetchClients().then(function (l) { return { list: l }; }, function (err) {
      if (err.message === "offline") return { offline: true };
      if (err.message === "unauthorized") return { unauthorized: true };
      var c = loadCache(); return { list: c ? c.clients : [] };    // list unavailable: use the saved copy
    });
    return chain.then(function (r) {
      if (r.offline) return { status: "offline" };
      if (r.unauthorized) return { status: "error", error: "unauthorized" };
      var id = rec.clientId || "", base = rec.baseline || null, matched = false;
      if (id) { var row = findById(r.list, id); if (row) base = row; }
      else { var m = findClientMatch(r.list, rec.contact.name, rec.contact.street); if (m) { id = m.id; base = m; matched = true; } }  // duplicate guard
      var payload = buildPayload(rec.contact, id, base, matched);
      // Staff path uses the shared sheet script, which knows no "work"/"heard" fields: for a NEW client only, put them in Notes
      // (the same text the public-door script writes). Existing rows' Notes are never overwritten.
      if (!id) { var xn = extraNote(rec.contact); if (xn) payload.notes = xn; }
      return sheetUpsert(payload).then(function (j) {
        var row2 = {}; FIELDS.forEach(function (k) { if (payload[k] != null) row2[k] = payload[k]; });
        row2.id = j.id || id; if (row2.id) patchCache(Object.assign(id ? {} : { phone: "", email: "", city: "", state: "", zip: "" }, row2));
        return { status: "ok" };
      }, function (err) {
        if (err.message === "offline") return { status: "offline" };
        return { status: "error", error: err.message === "unauthorized" ? "unauthorized" : "server" };
      });
    });
  }

  /* offline hold (silent): nothing is lost, it sends when the device is back online */
  function loadQueue() { try { var q = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]"); return Array.isArray(q) ? q : []; } catch (e) { return []; } }
  function storeQueue(q) { try { if (q.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); else localStorage.removeItem(QUEUE_KEY); return true; } catch (e) { return false; } }
  function enqueue(rec) {
    var q = loadQueue(); q.push({ rec: rec, queued: new Date().toISOString() });
    if (!storeQueue(q) && rec.photo) {                       // no room on the phone for the picture: keep the information, drop only the photo
      q[q.length - 1].rec = Object.assign({}, rec, { photo: null }); storeQueue(q);
    }
  }
  var flushing = false;
  function flushQueue() {
    if (flushing || !canSend() || navigator.onLine === false || !loadQueue().length) return Promise.resolve();
    flushing = true;
    function next() {
      var q = loadQueue(); if (!q.length) { flushing = false; return Promise.resolve(); }
      return syncRecord(q[0].rec).then(function (r) {
        if (r.status === "ok") { storeQueue(loadQueue().slice(1)); return next(); }
        flushing = false;
      });
    }
    return next();
  }
  window.addEventListener("online", function () { setTimeout(flushQueue, 800); });
  setInterval(flushQueue, 45000);
  setTimeout(flushQueue, 1600);

  /* picker (only on a device that holds the connection; a client's phone never has it) */
  var pickList = [];
  function newestFirst(list) { return (list || []).slice().reverse(); }
  function renderPickBtn() { $("pick-btn").classList.toggle("hidden", !(sheetConfigured())); if (!sheetConfigured()) $("pick-panel").classList.add("hidden"); renderPhoto(); }
  function renderLinked() {
    var el = $("linked"); el.classList.toggle("hidden", !picked);
    el.textContent = picked ? t("linked", { id: picked.id }) : "";
  }
  function renderPickList() {
    var q = clean($("pick-search").value).toLowerCase();
    var items = newestFirst(pickList).filter(function (c) {
      if (!q) return true;
      return [c.name, c.street, c.city].some(function (x) { return String(x || "").toLowerCase().indexOf(q) >= 0; });
    });
    if (!q) items = items.slice(0, 25);
    var box = $("pick-list");
    if (!items.length) { box.innerHTML = '<p class="empty">' + escapeHtml(pickList.length ? t("pickNone") : t("pickEmpty")) + "</p>"; return; }
    box.innerHTML = items.map(function (c) {
      var line2 = [c.street, [c.city, c.state, c.zip].filter(Boolean).join(", ")].filter(Boolean).join(" · ");
      return '<button type="button" class="pick-item" data-pick="' + escapeHtml(c.id) + '"><span class="pn">' + escapeHtml(c.name) + '</span><span class="pa">' + escapeHtml(line2) + "</span></button>";
    }).join("");
  }
  function openPicker() {
    var st = $("pick-status"); $("pick-panel").classList.remove("hidden"); $("pick-search").value = "";
    var c = loadCache(); pickList = c ? c.clients : []; renderPickList(); st.textContent = t("pickLoading");
    fetchClients().then(function (list) { pickList = list; st.textContent = ""; renderPickList(); }, function () {
      var cc = loadCache(), d = cc && new Date(cc.saved);
      st.textContent = cc ? t("pickCached", { when: d.toLocaleString(settings.lang === "es" ? "es-US" : "en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) }) : t("testBad");
    });
  }
  $("pick-btn").addEventListener("click", openPicker);
  $("pick-close").addEventListener("click", function () { $("pick-panel").classList.add("hidden"); });
  $("pick-search").addEventListener("input", renderPickList);
  $("pick-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-pick]"); if (!b) return;
    var row = findById(pickList, b.getAttribute("data-pick")); if (!row) return;
    picked = { id: row.id, snapshot: snapshot(row) };
    fillContact(row); renderLinked(); $("pick-panel").classList.add("hidden");
  });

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

  var badField = "";
  var FIELD_ERR = { name: "errName", street: "errStreet", city: "errCity", state: "errState", zip: "errZip", phone: "errPhone", email: "errEmail" };
  function startTransmission() {
    applyPhoneFormat(F.phone);
    var openedAt = formOpenedAt || Date.now();
    var rec = { contact: formContact(), clientId: picked ? picked.id : "", baseline: picked ? picked.snapshot : null,
      sid: newSid(), openedAt: openedAt, hp: F.hp.value || "",
      photo: (photo && !sheetConfigured()) ? { data: photo.data, type: photo.type, name: photo.name } : null };
    var bot = !!rec.hp;                                     // honeypot filled: act like it worked, send nothing
    txCard.classList.remove("failed"); $("tx-fail").classList.add("hidden");
    showOverlay(tx);
    var wait = Math.max(0, MIN_ELAPSED - (Date.now() - openedAt));
    var result = sleep(wait).then(function () { return bot ? { status: "ok" } : syncRecord(rec); });
    runBars(result).then(function (r) {
      if (r.status === "ok") return hideOverlay(tx).then(function () { showDone(false, !!r.photoDropped); });
      if (r.status === "offline") { enqueue(rec); return hideOverlay(tx).then(function () { showDone(true); }); }
      txCard.classList.add("failed");                       // failed: keep everything typed
      badField = "";
      if (r.error === "invalid" && FIELD_ERR[r.field]) {      // the script named the field it refused: say which one, and mark it
        badField = r.field; serverRejected[badField] = F[badField].value; touched[badField] = true;
      }
      $("fail-text").textContent = badField ? t("failField", { msg: t(FIELD_ERR[badField]) }) : r.error === "not_setup" ? t("failNotSetup") : r.error === "unauthorized" ? t("failKey") : r.error === "rate_limited" || r.error === "busy" ? t("failRate") : r.error === "invalid" ? t("failInvalid") : t("failText");
      $("tx-fail").classList.remove("hidden");
      $("tx-retry").focus();
    });
  }
  function showDone(queued, photoDropped) {
    done.classList.toggle("queued", queued);
    $("done-title").textContent = queued ? t("queuedTitle") : t("success");
    $("done-text").textContent = queued ? t("queuedText") : photoDropped ? t("thanksNoPhoto") : t("thanks");
    showOverlay(done);
    var closed = false;
    function close() {
      if (closed) return; closed = true;
      hideOverlay(done).then(function () { resetForm(); sending = false; validate(); if (swUpdateWaiting) { applyPendingUpdate(); return; } goHome(false); });
    }
    setTimeout(close, queued ? 6500 : photoDropped ? 9000 : 3800);
    done.onclick = close;
  }
  $("intake").addEventListener("submit", function (e) {
    e.preventDefault();
    if (sending) return;
    triedSubmit = true;
    if (!validate()) return;
    sending = true; btn.disabled = true;      // lock right away; stays grey for the whole sequence
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    startTransmission();
  });
  $("tx-retry").addEventListener("click", function () { startTransmission(); });
  $("tx-close").addEventListener("click", function () {
    hideOverlay(tx).then(function () {
      sending = false; validate();
      if (badField && F[badField]) { try { F[badField].scrollIntoView({ block: "center" }); F[badField].focus(); } catch (e) {} }   // take them to the field to fix
      if (swUpdateWaiting) { applyPendingUpdate(); return; }
    });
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
    var check = navigator.onLine === false ? Promise.resolve(false)
      : sheetConfigured() ? sheetRequest("ping").then(function () { return true; }, function () { return false; })
      : hasPublicDoor() ? doorRequest("ping").then(function () { return true; }, function () { return false; })
      : Promise.resolve(false);
    check.then(function (ok) {
      setTimeout(function () { if (my === pingSeq) setConn(ok ? "ok" : "bad"); }, Math.max(0, 1500 - (Date.now() - t0)));
    });
  }
  function renderSettings() {
    document.querySelectorAll("[data-setting]").forEach(function (b) {
      var on = settings[b.dataset.setting] === b.dataset.value;
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var staff = staffMode(); $("sheet-box").classList.toggle("hidden", !staff);
    if (staff) {
      if (document.activeElement !== $("sheet-url")) $("sheet-url").value = conn.url || "";
      if (document.activeElement !== $("sheet-key")) $("sheet-key").value = conn.key || "";
    }
    $("version-label").textContent = "Artistry Launchpad · " + APP_VERSION;
  }
  function saveConnection() { writeSharedConnection(); renderPickBtn(); renderHubBtn(); renderShareBtn(); }
  $("sheet-url").addEventListener("input", function () { conn.url = this.value.trim(); saveConnection(); });
  $("sheet-key").addEventListener("input", function () { conn.key = this.value.trim(); saveConnection(); });
  $("sheet-test").addEventListener("click", function () {
    conn.url = $("sheet-url").value.trim(); conn.key = $("sheet-key").value.trim(); saveConnection();
    var st = $("sheet-status"); st.className = "hint"; st.textContent = t("checking");
    sheetRequest("ping").then(function () { return fetchClients(); }).then(function (list) {
      st.textContent = t("testOk", { n: list.length }); flushQueue(); runPing();
    }, function (err) { st.className = "hint bad"; st.textContent = err.message === "unauthorized" ? t("testKey") : t("testBad"); runPing(); });
  });
  window.addEventListener("hashchange", function () { renderHubBtn(); renderShareBtn(); if (currentView === "settings") renderSettings(); });
  window.addEventListener("storage", function (e) { if (e.key === SUITE_CONN_KEY) { readSharedConnection(); renderPickBtn(); renderHubBtn(); renderShareBtn(); } });
  document.addEventListener("click", function (e) {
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
    renderLinked();
    renderPhoto();
    var ub = $("as-update-bar");
    if (ub) { ub.textContent = t("updateReady"); ub.setAttribute("aria-label", t("updateReady")); }
  }

  function renderHubBtn() {
    var b = $("hub-btn");
    if (!b) return;
    b.classList.toggle("hidden", !staffMode());
  }
  $("hub-btn").addEventListener("click", function () {
    setTimeout(function () { location.assign("https://artistry-suite.github.io/"); }, 80);
  });

  /* ---------------- share the client link (staff devices only, like the Hub button) ---------------- */
  // Always the clean public link: never #setup, never a key.
  var SHARE_URL = "https://artistry-suite.github.io/artistry-launchpad/";
  var toastTimer = 0;
  function showToast(msg) {
    var el = $("toast"); if (!el) return;
    el.textContent = msg; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }
  function copyShareLink() {
    function done() { showToast(t("linkCopied")); }
    function legacy() {
      try {
        var ta = document.createElement("textarea"); ta.value = SHARE_URL; ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.appendChild(ta); ta.select();
        var ok = document.execCommand && document.execCommand("copy"); document.body.removeChild(ta);
        if (ok) done();
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(SHARE_URL).then(done, legacy); else legacy();
  }
  function shareLink() {
    if (navigator.share) {
      navigator.share({ title: t("shareTitle"), text: t("shareText"), url: SHARE_URL }).catch(function (e) {
        if (e && e.name === "AbortError") return;      // staff closed the share sheet: nothing to do
        copyShareLink();
      });
    } else copyShareLink();
  }
  function renderShareBtn() {
    var b = $("share-btn"); if (!b) return;
    b.classList.toggle("hidden", !staffMode());
  }
  $("share-btn").addEventListener("click", shareLink);

  $("start-version").textContent = APP_VERSION;
  applyTheme(); applyLanguage(); renderSettings(); renderHubBtn(); renderShareBtn(); resetForm();

  function hasUnsavedWork() {
    if (sending) return true;
    if (picked || photo || photoBusy) return true;
    var txEl = $("tx"), doneEl = $("done");
    if (txEl && !txEl.classList.contains("hidden")) return true;
    if (doneEl && !doneEl.classList.contains("hidden")) return true;
    if (clean(F.name.value) || clean(F.street.value) || clean(F.city.value) ||
        clean(F.zip.value) || clean(F.phone.value) || clean(F.email.value) ||
        clean(F.work.value) || clean(F.heard.value)) return true;
    return clean(F.state.value).toUpperCase() !== "FL";
  }
  function showUpdateBar() {
    var bar = $("as-update-bar");
    if (!bar) {
      bar = document.createElement("button");
      bar.id = "as-update-bar";
      bar.type = "button";
      bar.setAttribute("data-sound", "none");
      bar.addEventListener("click", function () { window.location.reload(); });
      document.body.appendChild(bar);
    }
    bar.textContent = t("updateReady");
    bar.setAttribute("aria-label", t("updateReady"));
    document.body.classList.add("has-update-bar");
  }
  function applyPendingUpdate() {
    if (reloading) return;
    if (hasUnsavedWork()) { swUpdateWaiting = true; showUpdateBar(); return; }
    reloading = true;
    window.location.reload();
  }

  var reloading = false;
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    var hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (reloading) return;
      if (!hadController) {
        hadController = true; // first install — stay on this page
        return;
      }
      applyPendingUpdate();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").then(function (reg) {
        function checkForUpdate() {
          try { var up = reg.update(); if (up && up.catch) up.catch(function () {}); } catch (e) {}
        }
        checkForUpdate();
        setInterval(checkForUpdate, 5 * 60 * 1000);
        document.addEventListener("visibilitychange", function () {
          if (document.visibilityState === "visible") checkForUpdate();
        });
      }).catch(function () {});
    });
  }
})();
