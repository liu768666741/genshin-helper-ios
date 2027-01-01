(function () {
  'use strict';
  var w = window;
  if (w.AndroidBridge && w.AndroidBridge.__aphShim) return;
  var SERVER_ID = 'story-72186-cloud';
  var PROTOCOL = 'catalogue-v1';
  var RELEASE = 'rX9On6ic1oEO6_y1cxCEZeGCFvXWsS_l_gowa0Ei_Jg';
  var STATE_KEY = 'aph.state.v1';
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

  function loadState() {
    try { var o = JSON.parse(localStorage.getItem(STATE_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; }
    catch (e) { return {}; }
  }
  function saveState(s) { try { localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) {} }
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

  var installCache = null, devicePromise = null;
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
  function device() {
    if (!devicePromise) {
      devicePromise = sha256(utf8('command-helper/trial-v1\u0000story-72186-cloud\u0000' + installId().toLowerCase())).then(hex);
    }
    return devicePromise;
  }

  var seq = 0, pending = {};
  function nativePost(path, body, headers) {
    return new Promise(function (resolve, reject) {
      var id = 'h' + (++seq);
      var timer = setTimeout(function () { if (pending[id]) { delete pending[id]; reject(err('TIMEOUT')); } }, 30000);
      pending[id] = function (status, respBody) { clearTimeout(timer); resolve({ status: status, body: respBody }); };
      try {
        if (!(w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.nativeBridge)) throw new Error('no bridge');
        w.webkit.messageHandlers.nativeBridge.postMessage({ type: 'http', id: id, path: String(path), body: String(body), headers: headers || {} });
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
    var st = loadState();
    var session = (action === 'login' || action === 'trial') ? '' : String(st.sessionToken || '');
    return Promise.all([keys(), device()]).then(function (vals) {
      var k = vals[0], dev = vals[1];
      var payload = { serverId: SERVER_ID, device: dev, protocol: PROTOCOL };
      if (action === 'login') {
        var acc = String(input.account || '').trim();
        if (!acc || acc.length > 64) throw err('BAD_REQUEST');
        payload.account = acc;
      }
      if (action === 'status' && typeof input.overview === 'string' && input.overview) payload.overview = input.overview;
      var payloadStr = JSON.stringify(payload);
      var payloadB64 = b64url(utf8(payloadStr));
      var challenge = JSON.stringify({ seal: 'challenge', release: RELEASE, device: dev });
      return nativePost('/player-command/v1/status', challenge, {}).then(function (r1) {
        if (r1.status === 429) throw err('RATE_LIMIT');
        if (r1.status === 404 || r1.status === 405) throw err('UPDATE_REQUIRED');
        if (r1.status !== 200) throw err('HANDSHAKE');
        var cj;
        try { cj = JSON.parse(r1.body); } catch (e) { throw err('HANDSHAKE'); }
        if (!cj || cj.ok !== true || !cj.data || typeof cj.data.nonce !== 'string') throw err((cj && cj.error && cj.error.code) || 'HANDSHAKE');
        var nonce = cj.data.nonce;
        if (cj.data.release && cj.data.release !== RELEASE) throw err('HANDSHAKE');
        if (action === 'info') {
          return { ok: true, data: { protocol: PROTOCOL, serverId: SERVER_ID } };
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
          return nativePost('/player-command/v1/' + action, proof, headers);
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
          if (d.protocol !== PROTOCOL || d.serverId !== SERVER_ID) throw err('RESPONSE');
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
    try {
      var ta = document.createElement('textarea');
      ta.value = s; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, s.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) return true;
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(s).catch(function () {});
        return true;
      }
    } catch (e) {}
    return false;
  }
  function readClipboard() {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText().catch(function () { return ''; });
    } catch (e) {}
    return Promise.resolve('');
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

  var api = {
    __aphShim: true,
    storyConnection: function () { return JSON.stringify({ configured: true, serverId: SERVER_ID, name: '7.3 Story Server' }); },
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
    saveFile: saveFile
  };
  w.AndroidBridge = api;
})();
