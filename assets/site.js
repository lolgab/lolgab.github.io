(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Fitted lines: the address and the closing name run from margin to margin. */
  function fit() {
    document.querySelectorAll('[data-fit]').forEach(function (el) {
      var host = el.closest('p');
      var wraps = window.matchMedia('(max-width: 760px)').matches && el.querySelector('br');
      host.style.fontSize = '';
      if (wraps) return;
      var box = host.parentElement;
      var cs = getComputedStyle(box);
      var room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      var range = document.createRange();
      range.selectNodeContents(el);
      var w = range.getBoundingClientRect().width;
      if (!w) return;
      var size = parseFloat(getComputedStyle(host).fontSize);
      host.style.fontSize = Math.floor(size * (room / w) * 0.995 * 100) / 100 + 'px';
    });
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  var fitTimer;
  window.addEventListener('resize', function () {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fit, 120);
  });

  /* The corner texts take the ink of the chapter under them, and step aside while reading down. */
  var corners = document.querySelector('.corners');
  var chapters = [].slice.call(document.querySelectorAll('[data-ink]')).filter(function (el) {
    return el !== corners;
  });
  var lastY = window.scrollY;
  var ticking = false;
  function onScroll() {
    ticking = false;
    var probe = corners.getBoundingClientRect().height / 2;
    for (var i = 0; i < chapters.length; i++) {
      var r = chapters[i].getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) {
        corners.dataset.ink = chapters[i].dataset.ink;
        break;
      }
    }
    var y = window.scrollY;
    if (y > lastY + 4 && y > window.innerHeight * 0.5) corners.classList.add('is-away');
    else if (y < lastY - 4 || y < 80) corners.classList.remove('is-away');
    lastY = y;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  corners.addEventListener('focusin', function () { corners.classList.remove('is-away'); });
  onScroll();

  /* Entrances, once, and figures that count up as they arrive. */
  function countUp(el) {
    var to = parseInt(el.dataset.count, 10);
    var suffix = el.dataset.suffix || '';
    var fmt = new Intl.NumberFormat('en-US');
    if (reduce || !to) return;
    var start = null;
    var dur = 1100;
    function step(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 4);
      to = parseInt(el.dataset.count, 10);
      el.textContent = fmt.format(Math.round(to * eased)) + (p === 1 ? suffix : '');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var blocks = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        e.target.querySelectorAll('[data-count]').forEach(countUp);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
    blocks.forEach(function (b) { io.observe(b); });
  } else {
    blocks.forEach(function (b) { b.classList.add('in'); });
  }

  /* Live from GitHub: stars, the most recent push, and the public pull request counts.
     Every figure has a value written into the page, so a failed request changes nothing. */
  function ago(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
    var rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    if (s < 3600) return rtf.format(-Math.max(1, Math.round(s / 60)), 'minute');
    if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
    if (s < 86400 * 30) return rtf.format(-Math.round(s / 86400), 'day');
    if (s < 86400 * 365) return rtf.format(-Math.round(s / 86400 / 30), 'month');
    return rtf.format(-Math.round(s / 86400 / 365), 'year');
  }

  function json(url) {
    return fetch(url, { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  json('https://api.github.com/users/lolgab/repos?per_page=100&sort=pushed&type=owner').then(function (repos) {
    var byName = {};
    repos.forEach(function (r) { byName[r.name] = r; });
    document.querySelectorAll('[data-repo]').forEach(function (el) {
      var r = byName[el.dataset.repo];
      if (!r) return;
      el.textContent = r.stargazers_count + ' stars. Last push ' + ago(r.pushed_at) + '.';
    });
    var latest = repos.filter(function (r) { return !r.fork && r.name !== 'lolgab.github.io'; })[0];
    var live = document.getElementById('live');
    if (latest && live) {
      var a = live.querySelector('a');
      a.textContent = latest.name;
      a.href = latest.html_url;
      a.nextSibling.textContent = ', ' + ago(latest.pushed_at) + '.';
    }
  }).catch(function () {});

  document.querySelectorAll('[data-live]').forEach(function (el) {
    json('https://api.github.com/search/issues?per_page=1&q=' +
      encodeURIComponent('author:lolgab type:pr is:merged org:' + el.dataset.live)).then(function (res) {
      if (typeof res.total_count !== 'number' || res.total_count < parseInt(el.dataset.count, 10)) return;
      el.dataset.count = res.total_count;
      if (!/\d/.test(el.textContent) || el.closest('[data-reveal]').classList.contains('in')) {
        el.textContent = new Intl.NumberFormat('en-US').format(res.total_count);
      }
    }).catch(function () {});
  });
})();
