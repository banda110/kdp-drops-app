#!/usr/bin/env node
// Add one daily drop to the app, rebuild the index, and (with --push) publish it.
//
//   node scripts/add-drop.mjs /path/to/drop-folder [--date 2026-12-21] [--push]
//
// The folder holds the book files plus either the book factory's copy.json
// or the app's own drop.json. See docs/drop-format.md.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DROPS = path.join(ROOT, 'drops');

const args = process.argv.slice(2);
const push = args.includes('--push');
const dateArg = args.includes('--date') ? args[args.indexOf('--date') + 1] : null;
const src = args.find(a => !a.startsWith('--') && a !== dateArg);
if (!src) { console.error('✖ usage: node scripts/add-drop.mjs <drop-folder> [--date YYYY-MM-DD] [--push]'); process.exit(1); }

const die = m => { console.error('✖ ' + m); process.exit(1); };
const log = m => console.log('· ' + m);

const FILE_LABELS = {
  interior: 'الملف الداخلي (ورقي)',
  cover: 'غلاف الورقي الكامل (ظهر + كعب + وجه)',
  epub: 'نسخة الكيندل EPUB',
  ebook_cover: 'غلاف الكيندل (الوجه الأمامي)'
};
const FIELD_LABELS = {
  title: 'العنوان', subtitle: 'العنوان الفرعي', description: 'الوصف',
  cat1: 'تصنيف ١', cat2: 'تصنيف ٢', cat3: 'تصنيف ٣',
  kw1: 'كلمة مفتاحية ١', kw2: 'كلمة مفتاحية ٢', kw3: 'كلمة مفتاحية ٣', kw4: 'كلمة مفتاحية ٤',
  kw5: 'كلمة مفتاحية ٥', kw6: 'كلمة مفتاحية ٦', kw7: 'كلمة مفتاحية ٧',
  author: 'المؤلف', price_usd: 'السعر', royalty: 'النسبة', print: 'إعدادات الطباعة',
  ai: 'إفصاح الذكاء الاصطناعي', isbn: 'ISBN', lowcontent: 'كتاب محتوى قليل',
  drm: 'DRM', kdp_select: 'KDP Select'
};
const MAIN = ['title', 'subtitle', 'description', 'cat1', 'cat2', 'cat3', 'kw1', 'kw2', 'kw3', 'kw4', 'kw5', 'kw6', 'kw7'];
const ED_LABELS = { paperback: 'النسخة الورقية (Paperback)', ebook: 'نسخة الكيندل (eBook)' };

const slugify = s => String(s || 'book').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

function fromCopy(copy) {
  const book = copy.book || {};
  const slug = slugify(book.title);
  const files = (copy.files || []).map(f => {
    const generic = /^(interior|cover|ebook|ebook-cover)\./i.test(f.filename || '');
    return {
      key: f.key,
      name: generic ? slug + '-' + f.filename : f.filename,
      src: f.filename,
      label: FILE_LABELS[f.key] || f.label || '',
      drive_url: f.drive_url || f.web_view_link || (f.drive_id ? 'https://drive.google.com/file/d/' + f.drive_id + '/view' : null)
    };
  });
  const groups = {};
  (copy.copy_fields || []).forEach(f => {
    const bits = String(f.key || '').split('.');
    const ed = bits.shift();
    (groups[ed] = groups[ed] || []).push({ key: bits.join('.'), value: f.value });
  });
  const editions = Object.keys(groups).map(ed => {
    const all = groups[ed];
    return {
      id: ed,
      label: ED_LABELS[ed] || ed,
      hint: 'انسخ كل خانة لوحدها والصقها في KDP.',
      fields: all.filter(f => MAIN.includes(f.key)).map(f => ({ key: f.key, label: FIELD_LABELS[f.key] || f.key, value: f.value })),
      extra: all.filter(f => !MAIN.includes(f.key)).map(f => ({ key: f.key, label: FIELD_LABELS[f.key] || f.key, value: f.value }))
    };
  });
  const bits = [];
  if (book.page_count) bits.push(book.page_count + ' صفحة');
  if (book.trim) bits.push(book.trim);
  if (book.price_paperback) bits.push('ورقي ' + book.price_paperback + '$');
  if (book.price_ebook) bits.push('إيبوك ' + book.price_ebook + '$');
  const stamp = (copy.files && copy.files[0] && copy.files[0].path || '').match(/(\d{4}-\d{2}-\d{2})/);
  return {
    date: dateArg || (copy.date || (stamp ? stamp[1] : null)),
    title: book.title,
    status: 'ready',
    note: bits.join(' · '),
    files,
    editions
  };
}

const srcDir = path.resolve(src);
let drop;
if (fs.existsSync(path.join(srcDir, 'drop.json'))) {
  drop = JSON.parse(fs.readFileSync(path.join(srcDir, 'drop.json'), 'utf8'));
  drop.files = drop.files.map(f => ({ ...f, src: f.src || f.name }));
} else if (fs.existsSync(path.join(srcDir, 'copy.json'))) {
  drop = fromCopy(JSON.parse(fs.readFileSync(path.join(srcDir, 'copy.json'), 'utf8')));
} else {
  die('no copy.json or drop.json in ' + srcDir);
}
if (dateArg) drop.date = dateArg;

if (!/^\d{4}-\d{2}-\d{2}$/.test(drop.date || '')) die('drop date must be YYYY-MM-DD (pass --date)');
if (!drop.title) die('drop title is required');
if (!drop.files || !drop.files.length) die('drop needs at least one file');

const target = path.join(DROPS, drop.date);
fs.mkdirSync(target, { recursive: true });

// book files stay in Drive; the public repo only carries metadata and a thumbnail
for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
  if (!entry.isFile() || !/^thumb\.(webp|jpg|png)$/i.test(entry.name)) continue;
  fs.copyFileSync(path.join(srcDir, entry.name), path.join(target, entry.name));
}
for (const f of drop.files) {
  const abs = path.join(target, f.name);
  if (fs.existsSync(abs)) {
    f.bytes = fs.statSync(abs).size;
    f.url = 'drops/' + drop.date + '/' + f.name;
  } else {
    delete f.url;
  }
  if (!f.drive_url && !f.url) log('no Drive link for "' + f.key + '" — the app shows it as unavailable');
  delete f.src;
}

let thumb = ['thumb.webp', 'thumb.jpg', 'thumb.png'].find(n => fs.existsSync(path.join(target, n)));
if (!thumb) {
  const cover = drop.files.find(f => /cover/.test(f.key) && /\.(jpe?g|png)$/i.test(f.name));
  if (cover) {
    try {
      execFileSync('magick', [path.join(target, cover.name), '-resize', '92x132^', '-gravity', 'north',
        '-extent', '92x132', '-quality', '72', path.join(target, 'thumb.webp')], { stdio: 'ignore' });
      thumb = 'thumb.webp';
    } catch (e) { log('no thumbnail (magick not available)'); }
  }
}

fs.writeFileSync(path.join(target, 'drop.json'), JSON.stringify(drop, null, 2) + '\n');

const drops = fs.readdirSync(DROPS, { withFileTypes: true })
  .filter(d => d.isDirectory() && fs.existsSync(path.join(DROPS, d.name, 'drop.json')))
  .map(d => {
    const one = JSON.parse(fs.readFileSync(path.join(DROPS, d.name, 'drop.json'), 'utf8'));
    const t = ['thumb.webp', 'thumb.jpg', 'thumb.png'].find(n => fs.existsSync(path.join(DROPS, d.name, n)));
    return {
      date: one.date,
      title: one.title,
      status: one.status === 'ready' ? 'ready' : 'pending',
      ...(t ? { thumb: 'drops/' + one.date + '/' + t } : {}),
      path: 'drops/' + one.date + '/drop.json'
    };
  })
  .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

fs.writeFileSync(path.join(DROPS, 'index.json'), JSON.stringify({ updated: new Date().toISOString(), drops }, null, 2) + '\n');

log('drop ' + drop.date + ': ' + drop.title + ' — ' + drop.files.length + ' files');
log('index now lists ' + drops.length + ' drop(s)');

if (push) {
  execFileSync('git', ['add', '-A'], { cwd: ROOT, stdio: 'inherit' });
  execFileSync('git', ['commit', '-m', 'drop ' + drop.date + ': ' + drop.title], { cwd: ROOT, stdio: 'inherit' });
  const remotes = execFileSync('git', ['remote'], { cwd: ROOT }).toString().trim();
  if (remotes.split('\n').includes('origin')) {
    execFileSync('git', ['push', 'origin', 'main'], { cwd: ROOT, stdio: 'inherit' });
    log('pushed. GitHub Pages rebuilds in under a minute.');
  } else {
    log('committed locally. no git remote configured, so push it from the runner.');
  }
} else {
  log('not pushed. rerun with --push when you are ready.');
}
