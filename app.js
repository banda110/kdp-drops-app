(function () {
  'use strict';

  var TODAY = new Date();
  var STORE = 'kdpdl:v1:';
  var KDP_URL = 'https://kdp.amazon.com/en_US/bookshelf';
  var PLATFORMS = [
    { id: 'tiktok', label: 'تيك توك', icon: '🎵' },
    { id: 'instagram', label: 'إنستجرام', icon: '📸' },
    { id: 'pinterest', label: 'بنترست', icon: '📌' }
  ];
  var dateFmt = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  var shortFmt = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });

  var data = { drops: [], dropsUpdated: null, feed: null, dropsError: false, feedError: false };

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var todayIso = iso(TODAY);

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { t = el('div', 'toast'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 1800);
  }

  function sizeText(b) {
    if (!b) return '';
    if (b >= 1048576) return (b / 1048576).toFixed(1).replace('.0', '') + '\u00a0ميجا';
    return Math.round(b / 1024) + '\u00a0كيلو';
  }

  function dateText(d) {
    var parts = (d || '').split('-');
    if (parts.length !== 3) return d || '';
    return shortFmt.format(new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  }

  function getDone(date, key) { try { return localStorage.getItem(STORE + date + ':' + key); } catch (e) { return null; } }
  function setDone(date, key) { try { localStorage.setItem(STORE + date + ':' + key, new Date().toISOString()); } catch (e) {} }
  function clearDone(date, key) { try { localStorage.removeItem(STORE + date + ':' + key); } catch (e) {} }

  function legacyCopy(text) {
    var ta = el('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function copyButton(value, label) {
    var btn = el('button', 'copy', label || 'نسخ');
    btn.type = 'button';
    btn.addEventListener('click', function () {
      copyText(value || '').then(function (ok) {
        btn.textContent = ok ? 'اتنسخ ✓' : 'ما اشتغلش';
        if (ok) { btn.classList.add('ok'); toast('اتنسخ'); }
        setTimeout(function () { btn.textContent = label || 'نسخ'; btn.classList.remove('ok'); }, 1600);
      });
    });
    return btn;
  }

  function saveBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = el('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 5000);
  }

  function fileRow(date, f, onChange) {
    var row = el('div', 'file');
    var txt = el('div', 'file-txt');
    txt.appendChild(el('div', 'file-name', f.name));
    var meta = el('div', 'file-meta');
    if (f.label) meta.appendChild(document.createTextNode(f.label + ' · '));
    meta.appendChild(el('span', 'size', sizeText(f.bytes)));
    txt.appendChild(meta);
    var state = el('div', 'file-state');
    txt.appendChild(state);
    row.appendChild(txt);
    var side = el('div', 'file-side');
    row.appendChild(side);
    var available = !!(f.drive_url || f.url);

    function paint() {
      var done = getDone(date, f.key);
      side.innerHTML = '';
      if (!available) {
        state.textContent = 'مش متاح دلوقتي';
        state.className = 'file-state wait';
        side.appendChild(el('span', 'btn off', 'مش متاح'));
        return;
      }
      state.textContent = done ? '✓ نزّلته' : 'لسه ما نزّلتهوش';
      state.className = 'file-state ' + (done ? 'ok' : 'wait');
      var a = el('a', 'btn' + (done ? ' done' : ''));
      a.href = f.drive_url || f.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = done ? '✓ افتح تاني' : 'نزّل';
      a.addEventListener('click', function () {
        setDone(date, f.key);
        setTimeout(function () { paint(); onChange(); }, 200);
      });
      side.appendChild(a);
      if (done) {
        var c = el('button', 'clear', 'شيل العلامة');
        c.type = 'button';
        c.addEventListener('click', function () { clearDone(date, f.key); paint(); onChange(); });
        side.appendChild(c);
      }
    }

    paint();
    return row;
  }

  function fieldRow(f) {
    var wrap = el('div', 'field');
    var top = el('div', 'field-top');
    top.appendChild(el('div', 'field-label', f.label));
    top.appendChild(copyButton(f.value));
    wrap.appendChild(top);
    var value = f.value || '';
    var long = value.length > 220 || value.indexOf('\n') >= 0;
    var latin = !/[\u0600-\u06FF]/.test(value);
    wrap.appendChild(el('div', 'field-val' + (long ? ' long' : '') + (latin ? ' ltr' : ''), value));
    return wrap;
  }

  function fillDrop(body, d) {
    var date = d.date;
    var files = d.files || [];
    var head = el('h3', 'sec');
    body.appendChild(head);
    function count() {
      var n = files.filter(function (f) { return getDone(date, f.key); }).length;
      head.textContent = 'الملفات · ' + n + ' من ' + files.length + ' نزلتهم';
    }
    files.forEach(function (f) { body.appendChild(fileRow(date, f, count)); });
    count();
    if (d.note) body.appendChild(el('div', 'note', d.note));
    (d.editions || []).forEach(function (ed) {
      body.appendChild(el('div', 'sub', ed.label));
      if (ed.hint) body.appendChild(el('div', 'file-meta', ed.hint));
      (ed.fields || []).forEach(function (f) { body.appendChild(fieldRow(f)); });
      if (ed.extra && ed.extra.length) {
        body.appendChild(el('div', 'sub2', 'بيانات إضافية'));
        ed.extra.forEach(function (f) { body.appendChild(fieldRow(f)); });
      }
    });
  }

  function dropCard(drop, open) {
    var card = el('section', 'card');
    var head = el('button', 'card-head');
    head.type = 'button';
    var thumb;
    if (drop.thumb) {
      thumb = el('img', 'thumb');
      thumb.src = drop.thumb;
      thumb.alt = '';
      thumb.loading = open ? 'eager' : 'lazy';
      thumb.width = 46;
      thumb.height = 66;
    } else {
      thumb = el('div', 'thumb ph', '📘');
    }
    var txt = el('div', 'head-txt');
    txt.appendChild(el('div', 'head-title', drop.title || 'بدون عنوان'));
    txt.appendChild(el('div', 'head-sub', [dateText(drop.date), drop.status === 'ready' ? '' : 'لسه مجهزة'].filter(Boolean).join(' · ')));
    var pill = el('span', 'pill ' + (drop.status === 'ready' ? 'ok' : 'wait'), drop.status === 'ready' ? 'جاهزة' : 'لسه');
    var chev = el('span', 'chev', open ? '▾' : '▸');
    head.appendChild(thumb);
    head.appendChild(txt);
    head.appendChild(pill);
    head.appendChild(chev);
    head.setAttribute('aria-expanded', open ? 'true' : 'false');
    card.appendChild(head);

    var body = el('div', 'card-body');
    body.hidden = !open;
    card.appendChild(body);
    var loaded = false;

    function load() {
      if (loaded) return;
      loaded = true;
      body.innerHTML = '';
      body.appendChild(el('div', 'loading', 'بجيب تفاصيل النزلة...'));
      fetch(drop.path, { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) { body.innerHTML = ''; fillDrop(body, d); })
        .catch(function () {
          loaded = false;
          body.innerHTML = '';
          body.appendChild(el('p', 'empty', 'ما قدرتش أجيب بيانات النزلة. جرّب تحديث الصفحة.'));
        });
    }

    head.addEventListener('click', function () {
      var willOpen = body.hidden;
      body.hidden = !willOpen;
      head.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      chev.textContent = willOpen ? '▾' : '▸';
      if (willOpen) load();
    });
    if (open) load();
    return card;
  }

  function quickLinks() {
    var box = el('div', 'quick');
    var kdp = el('a', 'qbtn kdp');
    kdp.href = KDP_URL;
    kdp.target = '_blank';
    kdp.rel = 'noopener';
    kdp.appendChild(el('span', 'qicon', '📚'));
    kdp.appendChild(el('span', 'qlabel', 'حساب أمازون KDP'));
    box.appendChild(kdp);

    var chat = el('a', 'qbtn chat');
    chat.href = 'https://app.instinct.com/';
    chat.target = '_blank';
    chat.rel = 'noopener';
    chat.appendChild(el('span', 'qicon', '💬'));
    chat.appendChild(el('span', 'qlabel', 'افتح شات إنستنكت'));

    PLATFORMS.forEach(function (p) {
      var acc = (data.feed && data.feed.accounts && data.feed.accounts[p.id]) || null;
      var a = el('a', 'qbtn');
      if (acc && acc.profile) {
        a.href = acc.profile;
        a.target = '_blank';
        a.rel = 'noopener';
      } else {
        a.href = '#/platform/' + p.id;
        a.classList.add('pending');
      }
      a.appendChild(el('span', 'qicon', p.icon));
      a.appendChild(el('span', 'qlabel', p.label));
      box.appendChild(a);
    });
    box.appendChild(chat);
    return box;
  }

  function platformStats(id) {
    var posts = ((data.feed && data.feed.posts) || []).filter(function (p) { return p.platform === id; });
    var pub = posts.filter(function (p) { return p.status === 'published' && p.link; }).length;
    var held = posts.filter(function (p) { return p.status === 'held'; }).length;
    var approved = posts.filter(function (p) {
      return p.status !== 'held' && !(p.status === 'published' && p.link) && !!p.approved_at;
    }).length;
    return { posts: posts, pub: pub, held: held, approved: approved, wait: posts.length - pub - held - approved };
  }

  function platformRow(p) {
    var s = platformStats(p.id);
    var acc = (data.feed && data.feed.accounts && data.feed.accounts[p.id]) || null;
    var row = el('a', 'prow');
    row.href = '#/platform/' + p.id;
    row.appendChild(el('span', 'qicon', p.icon));
    var txt = el('div', 'head-txt');
    txt.appendChild(el('div', 'head-title', p.label + (acc && acc.handle ? ' · ' + acc.handle : '')));
    var sub = s.posts.length
      ? (s.pub + ' منشور · ' + s.wait + ' مستني' + (s.approved ? ' · ' + s.approved + ' متوافق عليه' : '') + (s.held ? ' · ' + s.held + ' موقوف' : ''))
      : 'لسه مفيش بوستات';
    txt.appendChild(el('div', 'head-sub', sub));
    row.appendChild(txt);
    row.appendChild(el('span', 'chev', '‹'));
    return row;
  }

  function renderHome(app) {
    var bar = document.getElementById('statusBar');
    var drops = data.drops.slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    var today = drops.filter(function (d) { return d.date === todayIso; })[0];

    bar.hidden = false;
    if (data.dropsError) {
      bar.className = 'status wait';
      bar.textContent = 'مش عارف أشوف النزلات دلوقتي';
    } else if (today && today.status === 'ready') {
      bar.className = 'status ok';
      bar.textContent = '✓ نزلة النهاردة جاهزة';
    } else {
      bar.className = 'status wait';
      bar.textContent = 'نزلة النهاردة لسه مجهزة، هتلاقيها هنا أول ما تبقى جاهزة';
    }

    app.appendChild(quickLinks());

    if (today) {
      app.appendChild(dropCard(today, true));
    } else if (!data.dropsError) {
      app.appendChild(el('p', 'empty', 'لسه مفيش نزلة النهاردة.'));
    }

    var older = drops.filter(function (d) { return d.date !== todayIso; });
    if (older.length) {
      app.appendChild(el('h3', 'sec', 'نزلات قديمة'));
      older.forEach(function (d) { app.appendChild(dropCard(d, false)); });
    }

    app.appendChild(el('h3', 'sec', 'المنصات'));
    PLATFORMS.forEach(function (p) { app.appendChild(platformRow(p)); });

    var stamp = document.getElementById('stamp');
    if (data.dropsUpdated) {
      var dt = new Date(data.dropsUpdated);
      if (!isNaN(dt)) stamp.textContent = 'آخر تحديث: ' + dateFmt.format(dt);
    }
  }

  function platformLabel(id) {
    var p = PLATFORMS.filter(function (x) { return x.id === id; })[0];
    return p ? p.label : id;
  }

  function shortTitle(post) {
    var t = (post.title || '').trim();
    if (!t) t = (post.caption || '').split('\n')[0].split('. ')[0];
    t = t.replace(/\s+/g, ' ').trim();
    if (t.length > 45) t = t.slice(0, 45).replace(/\s+\S*$/, '');
    return t;
  }

  function approvalText(post) {
    var title = shortTitle(post);
    return 'موافق على نشر: ' + platformLabel(post.platform) + ' — ' + title + ' — ' + dateText(post.date) + ' — ' + (post.id || '');
  }

  function openApprove(post) {
    var text = approvalText(post);
    copyText(text).then(function (ok) { if (ok) toast('سطر الموافقة اتنسخ'); });

    var old = document.getElementById('approveSheet');
    if (old) old.remove();

    var wrap = el('div', 'sheet');
    wrap.id = 'approveSheet';
    var box = el('div', 'sheet-box');
    box.appendChild(el('div', 'sheet-title', 'سطر الموافقة'));
    var cut = text.lastIndexOf(' — ');
    box.appendChild(el('div', 'sheet-text', cut > 0 ? text.slice(0, cut) : text));
    if (cut > 0) box.appendChild(el('div', 'sheet-id', text.slice(cut + 3)));

    var row = el('div', 'sheet-row');

    var share = el('button', 'btn', 'شارك');
    share.type = 'button';
    share.addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ text: text }).catch(function () {});
      } else {
        copyText(text).then(function (ok) { toast(ok ? 'اتنسخ. الصقه في شات إنستنكت' : 'ما قدرتش أنسخ'); });
      }
    });
    row.appendChild(share);

    var again = el('button', 'btn ghost', 'نسخ تاني');
    again.type = 'button';
    again.addEventListener('click', function () {
      copyText(text).then(function (ok) { toast(ok ? 'اتنسخ' : 'ما قدرش'); });
    });
    row.appendChild(again);

    var close = el('button', 'btn ghost', 'إلغاء');
    close.type = 'button';
    close.addEventListener('click', function () { wrap.remove(); });
    row.appendChild(close);

    box.appendChild(row);
    wrap.appendChild(box);
    wrap.addEventListener('click', function (ev) { if (ev.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);
  }

  function postCard(post) {
    var published = post.status === 'published' && !!post.link;
    var held = post.status === 'held';
    var approved = !published && !held && !!post.approved_at;
    var card = el('div', 'post');
    var top = el('div', 'post-top');
    top.appendChild(el('span', 'pill ' + (published ? 'ok' : held ? 'bad' : approved ? 'done' : 'wait'),
      published ? 'منشور' : held ? 'موقوف' : approved ? 'تمت الموافقة' : 'مستني الموافقة'));
    top.appendChild(el('span', 'file-meta', dateText(post.date) + (post.time ? ' · ' + post.time : '')));
    card.appendChild(top);
    if (post.caption) {
      var cap = el('div', 'post-cap', post.caption);
      if (!/[\u0600-\u06FF]/.test(post.caption)) cap.className += ' ltr';
      card.appendChild(cap);
      card.appendChild(copyButton(post.caption, 'انسخ الكابشن'));
    }
    if (post.hashtags) {
      card.appendChild(el('div', 'post-tags', post.hashtags));
      card.appendChild(copyButton(post.hashtags, 'انسخ الهاشتاجات'));
    }
    if (post.asset && /\.(jpe?g|png|webp|gif)$/i.test(post.asset)) {
      var img = el('img', 'post-img');
      img.src = post.asset;
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('error', function () { img.remove(); });
      card.appendChild(img);
    }
    if (published) {
      var a = el('a', 'btn small');
      a.href = post.link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'افتح البوست';
      card.appendChild(a);
    } else if (held) {
      if (post.hold_reason) card.appendChild(el('div', 'post-hold', post.hold_reason));
    } else if (approved) {
      if (post.note) card.appendChild(el('div', 'file-meta', post.note));
    } else {
      var approve = el('button', 'btn small', 'موافقة');
      approve.type = 'button';
      approve.addEventListener('click', function () { openApprove(post); });
      card.appendChild(approve);
      if (post.note) card.appendChild(el('div', 'file-meta', post.note));
    }
    return card;
  }

  function renderPlatform(app, id) {
    var p = PLATFORMS.filter(function (x) { return x.id === id; })[0];
    document.getElementById('statusBar').hidden = true;
    if (!p) { location.hash = '#/'; return; }
    var acc = (data.feed && data.feed.accounts && data.feed.accounts[id]) || null;

    var back = el('a', 'back', '› رجوع');
    back.href = '#/';
    app.appendChild(back);

    var head = el('div', 'phead');
    head.appendChild(el('div', 'ptitle', p.icon + ' ' + p.label));
    if (acc && acc.handle) head.appendChild(el('div', 'head-sub', acc.handle));
    app.appendChild(head);

    if (acc && acc.profile) {
      var open = el('a', 'btn wide');
      open.href = acc.profile;
      open.target = '_blank';
      open.rel = 'noopener';
      open.textContent = 'افتح البروفايل في التطبيق';
      app.appendChild(open);
    } else {
      app.appendChild(el('div', 'note', 'الحساب لسه بيتعمل. أول ما يبقى جاهز هيظهر هنا.'));
    }

    var posts = platformStats(id).posts.slice().sort(function (a, b) {
      var x = (a.date || '') + (a.time || '');
      var y = (b.date || '') + (b.time || '');
      return x < y ? 1 : x > y ? -1 : 0;
    });

    app.appendChild(el('h3', 'sec', posts.length ? 'البوستات' : ''));
    if (!posts.length) {
      app.appendChild(el('p', 'empty', 'لسه مفيش بوستات على المنصة دي.'));
    }
    posts.forEach(function (post) { app.appendChild(postCard(post)); });
  }

  function render() {
    var app = document.getElementById('app');
    app.innerHTML = '';
    var hash = (location.hash || '').replace(/^#\/?/, '');
    if (hash.indexOf('platform/') === 0) {
      renderPlatform(app, hash.slice('platform/'.length));
    } else {
      renderHome(app);
    }
    window.scrollTo(0, 0);
  }

  function normalizeFeed(feed) {
    if (!feed) return feed;
    if (Array.isArray(feed.accounts)) {
      var by = {};
      feed.accounts.forEach(function (a) {
        by[a.platform] = { handle: a.handle || null, profile: a.profile_url || null };
      });
      feed.accounts = by;
    }
    (feed.posts || []).forEach(function (p) {
      if (p.asset && !/^social\//.test(p.asset) && !/^https?:/.test(p.asset)) p.asset = 'social/' + p.asset;
    });
    return feed;
  }

  function boot() {
    document.getElementById('todayLabel').textContent = dateFmt.format(TODAY);
    var dropsReq = fetch('drops/index.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { data.drops = Array.isArray(j.drops) ? j.drops : []; data.dropsUpdated = j.updated || null; })
      .catch(function () { data.dropsError = true; });
    var feedReq = fetch('social/feed.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { data.feed = normalizeFeed(j); })
      .catch(function () { data.feedError = true; });

    Promise.all([dropsReq, feedReq]).then(render);
    window.addEventListener('hashchange', render);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
