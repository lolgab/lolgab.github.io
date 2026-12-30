(function () {
  'use strict';

  /* Entrances. A block is hidden only while it waits just below the screen, and comes in as its
     top crosses the lower edge. Anything further away, or reached by a jump, is simply there. */
  var blocks = [].slice.call(document.querySelectorAll('[data-reveal]'));
  var queued = false;
  function reveal() {
    queued = false;
    var h = window.innerHeight;
    blocks = blocks.filter(function (b) {
      var top = b.getBoundingClientRect().top;
      if (top <= h * 0.9) {
        if (b.classList.contains('pre')) b.classList.add('in');
        return false;
      }
      if (top > h * 1.7) b.classList.remove('pre');
      else if (top > h) b.classList.add('pre');
      return true;
    });
    if (!blocks.length) {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    }
  }
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(reveal);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  reveal();

  /* Live from GitHub: what was merged lately, stars and last pushes, and two pull request counts.
     Every one of them has a value written into the page, so a failed request changes nothing. */
  var rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  function ago(iso) {
    var s = (Date.now() - new Date(iso).getTime()) / 1000;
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

  function search(q, n) {
    return json('https://api.github.com/search/issues?per_page=' + n + '&sort=updated&order=desc&q=' + encodeURIComponent(q));
  }

  var lately = document.getElementById('lately');
  if (lately) {
    search('author:lolgab type:pr is:merged is:public -repo:depaolaluigi123/OfficinaFX', 20).then(function (res) {
      var items = (res.items || []).filter(function (i) { return i.pull_request && i.pull_request.merged_at; });
      items.sort(function (a, b) { return a.pull_request.merged_at < b.pull_request.merged_at ? 1 : -1; });
      items = items.slice(0, 5);
      if (items.length < 5) return;
      var frag = document.createDocumentFragment();
      items.forEach(function (i) {
        var li = document.createElement('li');
        var a = document.createElement('a');
        a.href = i.html_url;
        a.textContent = i.title;
        var meta = document.createElement('span');
        var time = document.createElement('time');
        time.dateTime = i.pull_request.merged_at;
        time.textContent = ago(i.pull_request.merged_at);
        meta.textContent = i.repository_url.split('/').pop() + ', ';
        meta.appendChild(time);
        li.appendChild(a);
        li.appendChild(meta);
        li.style.animation = 'none';
        frag.appendChild(li);
      });
      lately.replaceChildren(frag);
    }).catch(function () {});
  }

  json('https://api.github.com/users/lolgab/repos?per_page=100&sort=pushed&type=owner').then(function (repos) {
    var byName = {};
    repos.forEach(function (r) { byName[r.name] = r; });
    document.querySelectorAll('[data-repo]').forEach(function (el) {
      var r = byName[el.dataset.repo];
      if (!r) return;
      el.textContent = r.stargazers_count + ' stars. Last push ' + ago(r.pushed_at) + '.';
    });
  }).catch(function () {});

  var fmt = new Intl.NumberFormat('en-US');
  document.querySelectorAll('[data-live]').forEach(function (el) {
    search('author:lolgab type:pr is:merged org:' + el.dataset.live, 1).then(function (res) {
      if (typeof res.total_count !== 'number' || res.total_count < parseInt(el.dataset.count, 10)) return;
      el.textContent = fmt.format(res.total_count);
    }).catch(function () {});
  });
})();
