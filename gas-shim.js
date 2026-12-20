// apps/client/gas-shim.js — google.script.run / google.script.url for the
// member panel served as a static page from its own domain (GitHub Pages),
// so Google's HtmlService banner never appears. Calls go to the client app's
// doPost (apps/client/main.ts, packages/core/rpc.ts). Loaded BEFORE the app's
// own scripts. scripts/export-panel.mjs fills in the endpoint; this file is not
// pushed to Apps Script (build.mjs only copies *.html).
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbwM6nu2Tot-em4W2vnKBBIA5bH5zC3sznQ-Zd06b6jdOQKXRp-VnzFw5KxS36Lb9oZJ/exec';

  function call(fn, args, onOk, onErr, userObj) {
    var fail = function (err) {
      if (onErr) onErr(err, userObj); else console.error(err);
    };
    // A string body is sent as text/plain, a "simple" request: no CORS
    // preflight, which Apps Script cannot answer. /exec replies with a 302 to
    // script.googleusercontent.com, which fetch follows.
    fetch(ENDPOINT, { method: 'POST', body: JSON.stringify({ fn: fn, args: args }), redirect: 'follow' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (res) {
        if (res && res.ok) {
          if (onOk) onOk(res.result, userObj);
        } else {
          var e = new Error((res && res.error && res.error.message) || 'Server error');
          e.name = (res && res.error && res.error.name) || 'ScriptError';
          fail(e);
        }
      })
      .catch(fail);
  }

  function runner(onOk, onErr, userObj) {
    return new Proxy({}, {
      get: function (_, prop) {
        if (prop === 'withSuccessHandler') return function (f) { return runner(f, onErr, userObj); };
        if (prop === 'withFailureHandler') return function (f) { return runner(onOk, f, userObj); };
        if (prop === 'withUserObject') return function (o) { return runner(onOk, onErr, o); };
        if (typeof prop !== 'string' || prop === 'then') return undefined;
        return function () {
          call(prop, Array.prototype.slice.call(arguments), onOk, onErr, userObj);
        };
      }
    });
  }

  function location_() {
    var parameters = {};
    new URLSearchParams(window.location.search).forEach(function (v, k) {
      (parameters[k] = parameters[k] || []).push(v);
    });
    var parameter = {};
    Object.keys(parameters).forEach(function (k) { parameter[k] = parameters[k][0]; });
    return { hash: window.location.hash.replace(/^#/, ''), parameter: parameter, parameters: parameters };
  }

  window.google = window.google || {};
  window.google.script = {
    run: runner(null, null, undefined),
    url: { getLocation: function (cb) { cb(location_()); } }
  };
})();
