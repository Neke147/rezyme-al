/* Web push for the admin dashboard: VAPID keys, VAPID signature (RFC 8292) and payload encryption (RFC 8291, aes128gcm).
   Runs in the admin's browser; the /api/push function only forwards the finished requests. */
(function (root) {
  var subtle = (root.crypto || globalThis.crypto).subtle;
  var enc = new TextEncoder();
  function b64u(buf) {
    var s = "", b = new Uint8Array(buf);
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unb64u(str) {
    str = String(str).replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    var s = atob(str), b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }
  function concat() {
    var len = 0, i; for (i = 0; i < arguments.length; i++) len += arguments[i].length;
    var out = new Uint8Array(len), o = 0;
    for (i = 0; i < arguments.length; i++) { out.set(arguments[i], o); o += arguments[i].length; }
    return out;
  }
  function hmac(key, data) {
    return subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
      .then(function (k) { return subtle.sign("HMAC", k, data); }).then(function (s) { return new Uint8Array(s); });
  }

  // New VAPID key pair: public key as base64url (65 bytes, uncompressed), private key as JWK.
  function createKeys() {
    return subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]).then(function (kp) {
      return Promise.all([subtle.exportKey("raw", kp.publicKey), subtle.exportKey("jwk", kp.privateKey)]).then(function (r) {
        return { publicKey: b64u(r[0]), privateJwk: r[1] };
      });
    });
  }

  // "vapid t=<JWT>, k=<public key>" for one push service.
  function vapidHeader(endpoint, publicKey, privateJwk, subject) {
    var aud = new URL(endpoint).origin;
    var head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
    var body = b64u(enc.encode(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject || "mailto:info@rezyme.al" })));
    var jwk = { kty: "EC", crv: "P-256", x: privateJwk.x, y: privateJwk.y, d: privateJwk.d, ext: true };
    return subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]).then(function (k) {
      return subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, enc.encode(head + "." + body));
    }).then(function (sig) {
      return "vapid t=" + head + "." + body + "." + b64u(sig) + ", k=" + publicKey;
    });
  }

  // Encrypt a payload for one subscription (p256dh and auth as base64url). Returns the request body bytes.
  function encrypt(payload, p256dh, authSecret) {
    var uaPublic = unb64u(p256dh), auth = unb64u(authSecret), salt = (root.crypto || globalThis.crypto).getRandomValues(new Uint8Array(16));
    var plain = concat(enc.encode(payload), new Uint8Array([2]));
    var asKeys, asPublic;
    return subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]).then(function (kp) {
      asKeys = kp;
      return Promise.all([subtle.exportKey("raw", kp.publicKey), subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, [])]);
    }).then(function (r) {
      asPublic = new Uint8Array(r[0]);
      return subtle.deriveBits({ name: "ECDH", public: r[1] }, asKeys.privateKey, 256);
    }).then(function (shared) {
      return hmac(auth, new Uint8Array(shared));
    }).then(function (prkKey) {
      return hmac(prkKey, concat(enc.encode("WebPush: info\0"), uaPublic, asPublic, new Uint8Array([1])));
    }).then(function (ikm) {
      return hmac(salt, ikm);
    }).then(function (prk) {
      return Promise.all([hmac(prk, concat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1]))),
                          hmac(prk, concat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))]);
    }).then(function (r) {
      var cek = r[0].slice(0, 16), nonce = r[1].slice(0, 12);
      return subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]).then(function (k) {
        return subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, plain);
      });
    }).then(function (cipher) {
      var rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
      return concat(salt, rs, new Uint8Array([65]), asPublic, new Uint8Array(cipher));
    });
  }

  // Everything /api/push needs for one subscription.
  function prepare(sub, message, keys) {
    return Promise.all([encrypt(JSON.stringify(message), sub.p256dh, sub.auth), vapidHeader(sub.endpoint, keys.publicKey, keys.privateJwk)]).then(function (r) {
      return { id: sub.id, endpoint: sub.endpoint, body: b64u(r[0]), authorization: r[1] };
    });
  }

  root.RZPush = { createKeys: createKeys, vapidHeader: vapidHeader, encrypt: encrypt, prepare: prepare, b64u: b64u, unb64u: unb64u };
})(typeof window !== "undefined" ? window : globalThis);
