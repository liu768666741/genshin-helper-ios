(function () {
  'use strict';
  var w = window;
  if (w.AndroidBridge && w.AndroidBridge.__aphShim) return;
  var PROTOCOL = 'catalogue-v1';
  var RELEASE = 'rX9On6ic1oEO6_y1cxCEZeGCFvXWsS_l_gowa0Ei_Jg';
  var DEFAULT_CONFIG = {
    format: 'story.connection.v1',
    serverId: 'story-72186-cloud',
    name: '7.3 Story Server',
    host: '103.236.91.170',
    ownerPort: 18088,
    certificate: 'MIIEEjCCAnqgAwIBAgIUKpHUHd953zRkgoMLn4iJWMiliKwwDQYJKoZIhvcNAQELBQAwGTEXMBUGA1UEAwwOMTAzLjIzNi45MS4xNzAwHhcNMjYxMjI0MDEwMjM1WhcNMjgxMjIyMDEwMjM1WjAZMRcwFQYDVQQDDA4xMDMuMjM2LjkxLjE3MDCCAaIwDQYJKoZIhvcNAQEBBQADggGPADCCAYoCggGBAKbg2ZCjCOuhSKBXOLedRKn8onmn6vaZaI0bC20QT4JZxy62i5rrFU+SIpCGF2CjJRNulYYf+smwhkReq4ToNRwwpjOxZNqqftM0tXJocyxcBbGAAD/8sinpcJqE3B3R07IgGFB7GeTs2UUKFaj8P5VRwXsNei3P0WxUgDQURQlgTsr8WAij6zThMXZiQdSCY6TY6UIwZeQpzCc7NS4uHXrgnaUKaYcA2/DDvXPeaKEKmB1BQrtGDqXSqmfEmJ6RuICHE2ZW5vOE/EBMQCXipDOyIH6q3+k+SSYO0RuXnr4/8B68qkHgXot/Ri7A8lm7Yjw5eWjalUt7Hc/x3P9qseE3pOhsqIK7QI5OPf52crdzGlaM49984Mbb0/cBh8jwK6Z8pETtj6fgue+cLs3dSVcLn7WUZWD4taXadOXLxA+UB12/zF3ohD5pEjgaQO04lrxdqsL5dlE+/wgBgDqkRoC++T0s/kPt1kc+I/dB68X1/p5pc541cEIy5RmtpeCUTQIDAQABo1IwUDAMBgNVHRMBAf8EAjAAMBsGA1UdEQQUMBKHBGfsW6qHBH8AAAGHBGfsYckwDgYDVR0PAQH/BAQDAgWgMBMGA1UdJQQMMAoGCCsGAQUFBwMBMA0GCSqGSIb3DQEBCwUAA4IBgQBPZLB8Bl7ecrtwWK71RMq5B/FtyGohCiKXxcv9a8UskOAIquJI12V1zzN0ltEeEUXvPcTT6Yezfrxd1lRDBSNlzI9iFlk786Ct0Id5bks2iBntFbcfStkFaQbK7WzXfjZsJhAqn/69OXAs0lXUZw1D13dFsR1jXXj++ia//1DxgjD9n7V24yB49FKd+4LUKfmRIjtXwMgUMwFtUCiBzGPJ1qHXKyyeHr7+r87v/XZ21BBo8J7o6V5SlFM/W6KysSnQNepU+2OMykUNvIziBTC1XwNHX3V3xmcYxG7Z15mp+2Rgyw09HPbZRgVKljiLUmArzRI/o6BLItcEY9t5q7yo+14e26170/4mZhhlPnwMXHnvubqW+FmTkyqbxIfJhE7vYRCis8hZAE86+B0C2rDUiDOmNAEb0AFgCMKnxa4NxEoKHymFbvCHU8Ajb65z2Ogw7Bud3rAf1wkr0KOrIRFXYBPUNcX/COdqvOGjSOWeKrQjnaJP5mgqrZgJd/enTRg='
  };
  var STATE_KEY = 'aph.state.v1';
  var CONFIG_KEY = 'aph.config.v1';
  var KEYS_KEY = 'aph.keys.v1';
  var INSTALL_KEY = 'aph.install.v1';
  var SWITCH_KEY = 'aph.switch.v1';
  var subtle = (w.crypto && w.crypto.subtle) || null;

  function err(code) { var e = new Error(code); e.code = code; return e; }
  function b64url(bytes) {
    var u = new Uint8Array(bytes), s = '';
    for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function hex(bytes) {
    var u = new Uint8Array(bytes), s = '';
    for (var i = 0; i < u.length; i++) s += ('0' + u[i].toString(16)).slice(-2);
    return s;
  }
  function sha256(bytes) { return subtle.digest('SHA-256', bytes).then(function (b) { return new Uint8Array(b); }); }
  function rawToDer(raw) {
    raw = new Uint8Array(raw);
    var n = raw.length / 2;
    function enc(buf) {
      var i = 0;
      while (i < buf.length - 1 && buf[i] === 0) i++;
      var b = buf.slice(i);
      if (b[0] & 0x80) { var nb = new Uint8Array(b.length + 1); nb[0] = 0; nb.set(b, 1); b = nb; }
      var out = new Uint8Array(2 + b.length);
      out[0] = 2; out[1] = b.length; out.set(b, 2);
      return out;
    }
    var r = enc(raw.slice(0, n)), s = enc(raw.slice(n));
    var out = new Uint8Array(2 + r.length + s.length);
    out[0] = 0x30; out[1] = r.length + s.length; out.set(r, 2); out.set(s, 2 + r.length);
    return out;
  }

  function validConfig(c) {
    return !!(c && typeof c === 'object' &&
      c.format === 'story.connection.v1' &&
      typeof c.serverId === 'string' && c.serverId.length > 0 &&
      typeof c.host === 'string' && c.host.length > 0 &&
      typeof c.certificate === 'string' && c.certificate.length > 50 &&
      Number(c.ownerPort) > 0 && Number(c.ownerPort) < 65536);
  }
  function getConfig() {
    try {
      var c = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null');
      if (validConfig(c)) return c;
    } catch (e) {}
    return DEFAULT_CONFIG;
  }
  function saveConfig(c) { try { localStorage.setItem(CONFIG_KEY, JSON.stringify(c)); } catch (e) {} }
  function isDefaultServer() { return getConfig().serverId === DEFAULT_CONFIG.serverId; }
  function stateStorageKey() {
    return isDefaultServer() ? STATE_KEY : (STATE_KEY + ':' + getConfig().serverId);
  }

  function loadState() {
    try { var o = JSON.parse(localStorage.getItem(stateStorageKey()) || '{}'); return (o && typeof o === 'object') ? o : {}; }
    catch (e) { return {}; }
  }
  function saveState(s) { try { localStorage.setItem(stateStorageKey(), JSON.stringify(s)); } catch (e) {} }
  function serverNow(st) {
    var base = Number(st.serverTime) || 0, saved = Number(st.savedAt) || Date.now();
    return base + (Date.now() - saved);
  }
  function isSwitch() { try { return localStorage.getItem(SWITCH_KEY) === '1'; } catch (e) { return false; } }
  function setSwitch(v) { try { if (v) localStorage.setItem(SWITCH_KEY, '1'); else localStorage.removeItem(SWITCH_KEY); } catch (e) {} }

  var keysPromise = null;
  function keys() {
    if (!keysPromise) {
      keysPromise = (function () {
        var k = null;
        try { k = JSON.parse(localStorage.getItem(KEYS_KEY) || 'null'); } catch (e) {}
        if (k && k.ecPub && k.rsaPub && k.ecJwk && k.rsaJwk) {
          return subtle.importKey('jwk', k.ecJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']).then(function (ecPriv) {
            return { ecPub: k.ecPub, rsaPub: k.rsaPub, ecPriv: ecPriv };
          });
        }
        var ecPair, rsaPair;
        return subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']).then(function (p) {
          ecPair = p;
          return subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
        }).then(function (rp) {
          rsaPair = rp;
          return Promise.all([
            subtle.exportKey('spki', ecPair.publicKey),
            subtle.exportKey('spki', rsaPair.publicKey),
            subtle.exportKey('jwk', ecPair.privateKey),
            subtle.exportKey('jwk', rsaPair.privateKey)
          ]);
        }).then(function (arr) {
          var k2 = { ecPub: b64url(arr[0]), rsaPub: b64url(arr[1]), ecJwk: arr[2], rsaJwk: arr[3] };
          try { localStorage.setItem(KEYS_KEY, JSON.stringify(k2)); } catch (e) {}
          return subtle.importKey('jwk', k2.ecJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']).then(function (ecPriv) {
            return { ecPub: k2.ecPub, rsaPub: k2.rsaPub, ecPriv: ecPriv };
          });
        });
      })();
      keysPromise.catch(function () { keysPromise = null; });
    }
    return keysPromise;
  }

  var installCache = null, deviceCache = {};
  function installId() {
    if (installCache) return installCache;
    var s = '';
    try { s = localStorage.getItem(INSTALL_KEY) || ''; } catch (e) {}
    if (!/^[0-9a-f]{16,64}$/i.test(s)) {
      var r = new Uint8Array(16);
      crypto.getRandomValues(r);
      s = hex(r);
      try { localStorage.setItem(INSTALL_KEY, s); } catch (e) {}
    }
    installCache = s;
    return s;
  }
  function device(serverId) {
    var key = serverId || getConfig().serverId;
    if (!deviceCache[key]) {
      deviceCache[key] = sha256(utf8('command-helper/trial-v1\u0000' + key + '\u0000' + installId().toLowerCase())).then(hex);
    }
    return deviceCache[key];
  }

  var seq = 0, pending = {};
  function nativePost(path, body, headers, server) {
    return new Promise(function (resolve, reject) {
      var id = 'h' + (++seq);
      var timer = setTimeout(function () { if (pending[id]) { delete pending[id]; reject(err('TIMEOUT')); } }, 30000);
      pending[id] = function (status, respBody) { clearTimeout(timer); resolve({ status: status, body: respBody }); };
      try {
        if (!(w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge)) throw new Error('no bridge');
        var srv = { host: server.host, port: Number(server.ownerPort), cert: server.certificate };
        w.webkit.messageHandlers.nativeBridge.postMessage({ type: 'http', id: id, path: String(path), body: String(body), headers: headers || {}, server: srv });
      } catch (e) {
        clearTimeout(timer); delete pending[id]; reject(err('RESPONSE'));
      }
    });
  }
  w.__nativeHttpResponse = function (id, status, body) {
    var cb = pending[String(id)];
    if (!cb) return;
    delete pending[String(id)];
    cb(Number(status) || 0, String(body == null ? '' : body));
  };

  var clipSeq = 0, clipPending = {};
  w.__nativeClipboardResponse = function (id, text) {
    var cb = clipPending[String(id)];
    if (!cb) return;
    delete clipPending[String(id)];
    cb(String(text == null ? '' : text));
  };

  function applySuccess(action, d) {
    var st = loadState(), now = Date.now();
    setSwitch(false);
    if (action === 'logout') {
      st.sessionToken = ''; st.kind = ''; st.expiresAt = 0; st.permanent = false; st.reason = '';
      saveState(st); return;
    }
    if (action === 'info') return;
    if (action === 'login' || action === 'trial') {
      if (!d.sessionToken || !/^[A-Za-z0-9_-]{43}$/.test(String(d.sessionToken))) throw err('INVALID');
      st.sessionToken = String(d.sessionToken);
      st.kind = String(d.kind || '');
      st.expiresAt = Number(d.expiresAt) || 0;
      st.permanent = !!d.permanent;
      st.serverTime = Number(d.serverTime) || 0;
      st.savedAt = now;
      st.reason = '';
      st.trialUsed = true;
      saveState(st);
      return;
    }
    if (action === 'status') {
      if (d.sessionToken && /^[A-Za-z0-9_-]{43}$/.test(String(d.sessionToken))) st.sessionToken = String(d.sessionToken);
      st.kind = String(d.kind || st.kind || '');
      st.expiresAt = Number(d.expiresAt) || 0;
      st.permanent = !!d.permanent;
      st.serverTime = Number(d.serverTime) || 0;
      st.savedAt = now;
      st.reason = '';
      saveState(st);
    }
  }
  function applyError(action, code) {
    var st = loadState();
    if (code === 'TRIAL_ENDED') {
      st.sessionToken = ''; st.reason = 'trial-ended'; st.trialUsed = true; saveState(st);
    } else if (code === 'SESSION_EXPIRED') {
      var wasTrial = (st.kind === 'trial');
      st.sessionToken = ''; st.reason = wasTrial ? 'trial-ended' : 'expired';
      if (wasTrial) st.trialUsed = true;
      saveState(st);
    } else if (code === 'SESSION_REQUIRED') {
      st.sessionToken = ''; st.reason = 'signin'; saveState(st);
    } else if (code === 'ACCOUNT_UNAVAILABLE') {
      st.sessionToken = ''; st.reason = 'unavailable'; saveState(st);
    }
  }

  function performAction(action, input) {
    input = input || {};
    if (!subtle) return Promise.reject(err('LOCAL_KEY'));
    var cfg = getConfig();
    var sid = cfg.serverId;
    var st = loadState();
    var session = (action === 'login' || action === 'trial') ? '' : String(st.sessionToken || '');
    return Promise.all([keys(), device(sid)]).then(function (vals) {
      var k = vals[0], dev = vals[1];
      var payload = { serverId: sid, device: dev, protocol: PROTOCOL };
      if (action === 'login') {
        var acc = String(input.account || '').trim();
        if (!acc || acc.length > 64) throw err('BAD_REQUEST');
        payload.account = acc;
      }
      if (action === 'status' && typeof input.overview === 'string' && input.overview) payload.overview = input.overview;
      var payloadStr = JSON.stringify(payload);
      var payloadB64 = b64url(utf8(payloadStr));
      var challenge = JSON.stringify({ seal: 'challenge', release: RELEASE, device: dev });
      return nativePost('/player-command/v1/status', challenge, {}, cfg).then(function (r1) {
        if (r1.status === 429) throw err('RATE_LIMIT');
        if (r1.status === 404 || r1.status === 405) throw err('UPDATE_REQUIRED');
        if (r1.status !== 200) throw err('HANDSHAKE');
        var cj;
        try { cj = JSON.parse(r1.body); } catch (e) { throw err('HANDSHAKE'); }
        if (!cj || cj.ok !== true || !cj.data || typeof cj.data.nonce !== 'string') throw err((cj && cj.error && cj.error.code) || 'HANDSHAKE');
        var nonce = cj.data.nonce;
        if (cj.data.release && cj.data.release !== RELEASE) throw err('HANDSHAKE');
        if (action === 'info') {
          return { ok: true, data: { protocol: PROTOCOL, serverId: sid } };
        }
        return sha256(utf8(session)).then(function (sh) {
          var msg = 'Story catalogue signed request 1\n' + RELEASE + '\n' + nonce + '\n' + action + '\n' + b64url(sh) + '\nopen\n' + k.ecPub + '\n' + k.rsaPub + '\n' + payloadB64;
          return subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.ecPriv, utf8(msg));
        }).then(function (sigRaw) {
          var proof = JSON.stringify({
            seal: 'proof', release: RELEASE, nonce: nonce, use: 'open',
            signer: k.ecPub, recipient: k.rsaPub, payload: payloadB64,
            signature: b64url(rawToDer(new Uint8Array(sigRaw)))
          });
          var headers = {};
          if (action === 'status' && session) headers['X-Player-Session'] = session;
          return nativePost('/player-command/v1/' + action, proof, headers, cfg);
        }).then(function (r2) {
          if (r2.status === 429) throw err('RATE_LIMIT');
          if (r2.status === 404 || r2.status === 405) throw err('UPDATE_REQUIRED');
          if (r2.status !== 200) throw err('RESPONSE');
          var j;
          try { j = JSON.parse(r2.body); } catch (e) { throw err('RESPONSE'); }
          if (!j || j.ok !== true) {
            var code = (j && j.error && j.error.code) || 'RESPONSE';
            applyError(action, code);
            throw err(code);
          }
          var d = j.data || {};
          if (d.protocol !== PROTOCOL || d.serverId !== sid) throw err('RESPONSE');
          if (d.nonce && d.nonce !== nonce) throw err('RESPONSE');
          if (d.release && d.release !== RELEASE) throw err('RESPONSE');
          applySuccess(action, d);
          return j;
        });
      });
    });
  }

  function notify(id, ok, status, body) {
    try { if (typeof w.__nativePlayerAuthResponse === 'function') w.__nativePlayerAuthResponse(String(id), ok, status, String(body)); } catch (e) {}
  }
  function playerAuthRequest(id, action, payloadJson) {
    var p = {};
    try { p = JSON.parse(String(payloadJson == null ? '{}' : payloadJson)) || {}; } catch (e) { p = {}; }
    performAction(String(action || ''), p).then(function (raw) {
      notify(id, true, 200, JSON.stringify(raw));
    }, function (e) {
      var code = (e && e.code) ? e.code : 'RESPONSE';
      notify(id, false, 0, JSON.stringify({ ok: false, error: { code: code } }));
    });
  }

  function playerAuthView() {
    var st = loadState(), kind = st.kind || '', reason = st.reason || '';
    var has = !!st.sessionToken, perm = !!st.permanent;
    if (has && !perm && Number(st.expiresAt) > 0 && serverNow(st) >= Number(st.expiresAt)) {
      reason = (kind === 'trial') ? 'trial-ended' : 'expired';
      if (kind === 'trial') { st.reason = reason; st.trialUsed = true; saveState(st); }
    }
    var canTrial = !has && !st.trialUsed && reason !== 'trial-ended' && reason !== 'unavailable' && reason !== 'expired';
    return JSON.stringify({ ok: true, data: {
      hasSession: has, kind: kind, permanent: perm, canTrial: canTrial, reason: reason,
      expiresAt: Number(st.expiresAt) || 0, serverTime: Number(st.serverTime) || 0
    } });
  }
  function commandWindowMillis() {
    var st = loadState();
    if (!st.sessionToken) return 0;
    if (st.permanent) return 10 * 365 * 24 * 3600 * 1000;
    var rem = (Number(st.expiresAt) || 0) - serverNow(st);
    return rem > 0 ? rem : 0;
  }
  function copyText(text) {
    var s = String(text == null ? '' : text);
    var ok = false;
    try {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, s.length);
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e) {}
    try {
      if (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge) {
        w.webkit.messageHandlers.nativeBridge.postMessage({ type: 'copy', text: s });
        return true;
      }
    } catch (e) {}
    if (ok) return true;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(s).catch(function () {});
        return true;
      }
    } catch (e) {}
    return false;
  }
  function readClipboard() {
    return new Promise(function (resolve) {
      try {
        if (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge) {
          var id = 'c' + (++clipSeq);
          var timer = setTimeout(function () { if (clipPending[id]) { delete clipPending[id]; resolve(''); } }, 8000);
          clipPending[id] = function (text) { clearTimeout(timer); resolve(text); };
          w.webkit.messageHandlers.nativeBridge.postMessage({ type: 'readClipboard', id: id });
          return;
        }
      } catch (e) {}
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          navigator.clipboard.readText().then(function (t) { resolve(String(t || '')); }).catch(function () { resolve(''); });
          return;
        }
      } catch (e) {}
      resolve('');
    });
  }
  function readFile() {
    try {
      var input = document.createElement('input');
      input.type = 'file'; input.accept = '.gmh,.txt,.json,application/json,text/plain';
      input.style.position = 'fixed'; input.style.left = '-9999px'; input.style.top = '0';
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) { input.remove(); return; }
        var r = new FileReader();
        r.onload = function () {
          try { w.dispatchEvent(new w.CustomEvent('native-file', { detail: String(r.result || '') })); } catch (e) {}
          input.remove();
        };
        r.onerror = function () { input.remove(); };
        r.readAsText(f);
      });
      document.body.appendChild(input);
      input.click();
    } catch (e) {}
  }
  function saveFile(name, content) {
    try {
      if (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge) {
        w.webkit.messageHandlers.nativeBridge.postMessage({ type: 'saveFile', name: String(name || 'export.txt'), content: String(content == null ? '' : content) });
        return;
      }
    } catch (e) {}
    try {
      var blob = new Blob([String(content == null ? '' : content)], { type: 'application/octet-stream' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = String(name || 'export.txt');
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) {}
  }
  function playerAuthClear() {
    var st = loadState();
    st.sessionToken = ''; st.kind = ''; st.expiresAt = 0; st.permanent = false; st.reason = '';
    saveState(st);
    setSwitch(false);
    return JSON.stringify({ ok: true });
  }
  function assistantSignIn() {
    setSwitch(true);
    try { w.location.href = '/entrance.html'; } catch (e) {}
  }
  function importStoryConnection() {
    try {
      var input = document.createElement('input');
      input.type = 'file'; input.accept = '.json,application/json,text/plain';
      input.style.position = 'fixed'; input.style.left = '-9999px'; input.style.top = '0';
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) { input.remove(); return; }
        var r = new FileReader();
        r.onload = function () {
          var c = null;
          try { c = JSON.parse(String(r.result || '')); } catch (e) {}
          if (!validConfig(c)) { try { alert('连接配置无效，请使用服主导出的 JSON 文件'); } catch (e) {} input.remove(); return; }
          saveConfig(c);
          setSwitch(false);
          try { w.location.href = '/entrance.html'; } catch (e) {}
          input.remove();
        };
        r.onerror = function () { input.remove(); };
        r.readAsText(f);
      });
      document.body.appendChild(input);
      input.click();
    } catch (e) {}
  }

  var api = {
    __aphShim: true,
    storyConnection: function () {
      var c = getConfig();
      return JSON.stringify({ configured: true, serverId: c.serverId, name: c.name || '7.3 Story Server' });
    },
    playerAuthView: playerAuthView,
    playerAuthRequest: playerAuthRequest,
    cancelRequest: function (id) {},
    playerAuthClear: playerAuthClear,
    resumeCommands: function () { setSwitch(false); try { setTimeout(function () { w.location.replace('/index.html'); }, 30); } catch (e) {} return true; },
    assistantSignIn: assistantSignIn,
    loginReason: function () { return isSwitch() ? 'switch' : (loadState().reason || ''); },
    commandWindowMillis: commandWindowMillis,
    copyText: copyText,
    readClipboard: readClipboard,
    readFile: readFile,
    importStoryConnection: importStoryConnection,
    saveFile: saveFile
  };
  w.AndroidBridge = api;

  // ---------------------------------------------------------------------
  // Resilient local JSON loading.
  //
  // The page reads its bundled data files (characters, weapons, artefacts,
  // quests, language packs...) with fetch() from the in-app HTTP server.
  // If a request fails or stalls, fall back to reading the exact same file
  // from the app bundle through the native bridge. After the first failure
  // all follow-up JSON reads go straight to the native path.
  // ---------------------------------------------------------------------
  var resSeq = 0, resPending = {}, nativeJsonOnly = false;

  w.__aphResourceChunk = function (id, chunk) {
    var p = resPending[String(id)];
    if (!p) return;
    if (chunk === '') {
      delete resPending[String(id)];
      try {
        var total = 0, i;
        for (i = 0; i < p.chunks.length; i++) total += p.chunks[i].length;
        var all = new Uint8Array(total), off = 0;
        for (i = 0; i < p.chunks.length; i++) { all.set(p.chunks[i], off); off += p.chunks[i].length; }
        p.resolve(new TextDecoder('utf-8').decode(all));
      } catch (e) { p.reject(e); }
      return;
    }
    try {
      var bin = atob(chunk), u = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
      p.chunks.push(u);
    } catch (e) { delete resPending[String(id)]; p.reject(e); }
  };
  w.__aphResourceFail = function (id) {
    var p = resPending[String(id)];
    if (!p) return;
    delete resPending[String(id)];
    p.reject(new Error('resource-unavailable'));
  };
  function nativeReadText(path) {
    return new Promise(function (resolve, reject) {
      if (!(w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge)) { reject(new Error('no bridge')); return; }
      var id = 'res-' + (++resSeq);
      resPending[id] = { resolve: resolve, reject: reject, chunks: [] };
      w.webkit.messageHandlers.nativeBridge.postMessage({ type: 'readResource', id: id, path: String(path) });
    });
  }
  var origFetch = w.fetch ? w.fetch.bind(w) : null;
  if (origFetch) {
    w.fetch = function (input, init) {
      var rawUrl = '', method = 'GET';
      try {
        rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
        method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      } catch (e) {}
      var abs = null;
      try { abs = new URL(rawUrl, w.location.href); } catch (e) {}
      var localJson = abs && abs.origin === w.location.origin && method === 'GET' && /\.json$/i.test(abs.pathname) &&
        w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge;
      if (!localJson) return origFetch(input, init);
      var path = abs.pathname;
      try { path = decodeURIComponent(path); } catch (e) {}
      function fromNative() {
        return nativeReadText(path).then(function (text) {
          return new Response(text, { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
        });
      }
      if (nativeJsonOnly) return fromNative();
      return new Promise(function (resolve, reject) {
        var done = false, timer = 0;
        function useNative(fallbackError) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          nativeJsonOnly = true;
          fromNative().then(resolve, function () { reject(fallbackError || new Error('resource-unavailable')); });
        }
        timer = setTimeout(function () { useNative(new Error('timeout')); }, 3000);
        origFetch(input, init).then(function (res) {
          if (done) return;
          if (res && res.ok) { done = true; clearTimeout(timer); resolve(res); return; }
          useNative(new Error('http-' + (res ? res.status : 'error')));
        }, function (e) { useNative(e); });
      });
    };
  }
})();
