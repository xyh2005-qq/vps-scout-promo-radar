/* PostHog loader.
   Production hostname only; loads after the page is usable; memory persistence (no cookies / storage) unless the site's own consent gate says accepted;
   pageviews (incl. history changes, once per path), page leaves, autocapture with all text and attributes masked;
   session replay, surveys, flags, heatmaps, exception and dead-click capture off; no identify.
   URLs are reduced to origin + path + utm/ref parameters, token-like path segments and emails are replaced. */
(function (w, d) {
  var SITE = 'vpsscout.site', HOSTS = ["vpsscout.site","www.vpsscout.site"], MASK = [];
  var KEY = 'phc_ooCoxCQsPLmpri2f36CpzBQ6CYT3XkPLgBMNkqA6RrQS', API = 'https://us.i.posthog.com';
  if (HOSTS.indexOf(location.hostname) < 0 || w.__phBoot) return;
  w.__phBoot = 1;
  var KEEP = /^(utm_(source|medium|campaign|term|content)|ref|via)$/i;
  var EMAIL = /[^\s\/?#&=:@"'<>]+(@|%40)[^\s\/?#&=:@"'<>]+\.[a-z]{2,}/gi;
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function tok(s) {
    if (UUID.test(s) || /^\d{5,}$/.test(s) || /^[\w-]{10,}\.[\w-]{10,}\.[\w-]{10,}$/.test(s)) return true;
    var p = s.split('-');
    for (var i = 0; i < p.length; i++) {
      var t = p[i], n = (t.match(/\d/g) || []).length, a = (t.match(/[a-z]/gi) || []).length;
      if (t.length >= 24) return true;
      if (t.length >= 6 && n && /[a-z]/.test(t) && /[A-Z]/.test(t)) return true;
      if (t.length >= 8 && n >= 2 && a >= 2) return true;
      if (t.length >= 10 && /[a-z]/.test(t) && /[A-Z]/.test(t) && !/^[A-Z]?[a-z]+$/.test(t)) return true;
    }
    return false;
  }
  function path(p) {
    for (var i = 0; i < MASK.length; i++) {
      if (p.indexOf(MASK[i]) === 0) { p = MASK[i] + ':id'; break; }
    }
    return p.split('/').map(function (s) { return s && tok(s) ? ':id' : s; }).join('/').replace(EMAIL, ':email');
  }
  function url(u) {
    try {
      var x = new URL(u), q = [];
      x.searchParams.forEach(function (v, k) {
        if (KEEP.test(k)) q.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v).replace(EMAIL, ':email').slice(0, 80)));
      });
      return x.origin + path(x.pathname) + (q.length ? '?' + q.join('&') : '');
    } catch (e) { return String(u).split(/[?#]/)[0].replace(EMAIL, ':email'); }
  }
  function scrub(o, depth) {
    if (!o || typeof o !== 'object' || depth > 5) return o;
    for (var k in o) {
      var v = o[k];
      if (typeof v === 'string') {
        if (/^https?:\/\//i.test(v)) o[k] = url(v);
        else if (v.charAt(0) === '/' && /pathname|path$/i.test(k)) o[k] = path(v.split(/[?#]/)[0]);
        else if (v.indexOf('@') > 0 || v.indexOf('%40') > 0) o[k] = v.replace(EMAIL, ':email');
      } else if (v && typeof v === 'object') scrub(v, depth + 1);
    }
    return o;
  }
  var LAST = null, CK = false, STORE = 'ph_' + KEY + '_posthog';
  function consent() { try { return !!(false); } catch (e) { return false; } }
  function sync() {
    var n = consent(); if (n === CK) return;
    var was = CK; CK = n;
    var p = w.posthog; if (p && p.set_config) p.set_config({ persistence: CK ? 'localStorage+cookie' : 'memory' });
    if (was && !n) {
      try {
        localStorage.removeItem(STORE);
        var h = location.hostname.replace(/^www\./, '');
        d.cookie = STORE + '=; Max-Age=0; path=/'; d.cookie = STORE + '=; Max-Age=0; path=/; domain=.' + h;
      } catch (e) {}
    }
  }
  function start() {
    var ph = w.posthog = w.posthog || [];
    if (ph.__SV || ph.__loaded) return;
    sync();
    ph._i = []; ph.people = []; ph.__SV = 1;
    ph._i.push([KEY, {
      api_host: API,
      defaults: '2025-05-24',
      persistence: CK ? 'localStorage+cookie' : 'memory',
      person_profiles: 'identified_only',
      capture_pageview: 'history_change',
      capture_pageleave: true,
      autocapture: true,
      mask_all_text: true,
      mask_all_element_attributes: true,
      mask_personal_data_properties: true,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_performance: false,
      loaded: function (p) { p.register({ site: SITE }); p.set_config({ persistence: CK ? 'localStorage+cookie' : 'memory' }); },
      before_send: function (ev) {
        if (!ev) return ev;
        sync();
        if (ev.event === '$pageview') { if (location.pathname === LAST) return null; LAST = location.pathname; }
        var pr = ev.properties = ev.properties || {};
        delete pr.title;
        scrub(pr, 0);
        if (ev.$set) scrub(ev.$set, 0);
        if (ev.$set_once) scrub(ev.$set_once, 0);
        pr.site = SITE;
        return ev;
      }
    }, 'posthog']);
    var s = d.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://us-assets.i.posthog.com/static/array.js';
    d.head.appendChild(s);
  }
  function idle() { (w.requestIdleCallback || function (f) { setTimeout(f, 200); })(start, { timeout: 3000 }); }
  if (d.readyState === 'complete') idle(); else w.addEventListener('load', idle, { once: true });
})(window, document);
