#!/usr/bin/env node
// Replace the social feed (accounts + posts) and optionally publish it.
//
//   node scripts/update-feed.mjs /path/to/feed.json [--push]
//
// See docs/social-feed.md for the shape.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET = path.join(ROOT, 'social', 'feed.json');
const PLATFORMS = ['tiktok', 'instagram', 'pinterest'];
const STATUSES = ['published', 'pending'];

const args = process.argv.slice(2);
const push = args.includes('--push');
const src = args.find(a => !a.startsWith('--'));
if (!src) { console.error('✖ usage: node scripts/update-feed.mjs <feed.json> [--push]'); process.exit(1); }

let feed;
try { feed = JSON.parse(fs.readFileSync(path.resolve(src), 'utf8')); }
catch (e) { console.error('✖ feed is not valid JSON: ' + e.message); process.exit(1); }

if (!Array.isArray(feed.posts)) throw new Error('posts must be a list');

// validate only: the file is written back exactly as given, because the app and
// the APK both read this shape (accounts as a list, asset paths under assets/)
feed.posts.forEach((p, i) => {
  if (!p.platform) throw new Error('post ' + i + ': platform is required');
  if (!p.date || !/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error('post ' + i + ': date must be YYYY-MM-DD');
  if (!['published', 'pending'].includes(p.status)) p.status = 'pending';
  if (p.status === 'published' && !p.link) p.status = 'pending';
});

fs.writeFileSync(TARGET, JSON.stringify(feed, null, 2) + '\n');
const pub = feed.posts.filter(p => p.status === 'published').length;
console.log('· feed written: ' + feed.posts.length + ' posts (' + pub + ' published, ' + (feed.posts.length - pub) + ' waiting)');

if (push) {
  execFileSync('git', ['add', '-A'], { cwd: ROOT, stdio: 'inherit' });
  execFileSync('git', ['commit', '-m', 'social feed: ' + feed.posts.length + ' posts'], { cwd: ROOT, stdio: 'inherit' });
  const remotes = execFileSync('git', ['remote'], { cwd: ROOT }).toString().trim();
  if (remotes.split('\n').includes('origin')) {
    execFileSync('git', ['push', 'origin', 'main'], { cwd: ROOT, stdio: 'inherit' });
    console.log('· pushed');
  } else {
    console.log('· committed locally. no git remote configured, so push it from the runner.');
  }
}
