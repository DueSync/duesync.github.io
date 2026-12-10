// Copies public details from the Google Play listing into data.json.
// Run by GitHub Actions (see .github/workflows/sync-play.yml).
import gplay from 'google-play-scraper';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const APP_ID = 'com.msc.duesync';
const MIN_SCORE = 4;      // only show reviews with at least this many stars (set 1 to show all)
const MAX_REVIEWS = 9;    // how many reviews to store (the page shows the first 6)
const opts = { appId: APP_ID, lang: 'en', country: 'in' };

const old = existsSync('data.json') ? JSON.parse(readFileSync('data.json', 'utf8')) : {};

// If this fails, the job fails and the old data.json stays untouched.
const app = await gplay.app(opts);

let reviews = old.reviews || [];
try {
  const r = await gplay.reviews({ ...opts, sort: gplay.sort.NEWEST, num: 80 });
  const fresh = r.data
    .filter(x => x.score >= MIN_SCORE && x.text && x.text.trim().length >= 25)
    .slice(0, MAX_REVIEWS)
    .map(x => ({
      name: x.userName,
      avatar: x.userImage || null,
      score: x.score,
      text: x.text.trim(),
      date: x.date,
      reply: x.replyText || null
    }));
  if (fresh.length) reviews = fresh;
} catch (e) {
  console.warn('Could not refresh reviews, keeping old ones:', e.message);
}

const data = {
  title: app.title,
  summary: app.summary,
  description: app.description,
  installs: app.installs,
  minInstalls: app.minInstalls,
  score: app.score,
  ratings: app.ratings,
  version: app.version,
  lastUpdate: app.updated,
  whatsNew: app.recentChanges || null,
  icon: app.icon,
  screenshots: app.screenshots,
  reviews
};

const strip = o => JSON.stringify({ ...o, syncedAt: undefined });
if (strip(old) === strip(data)) {
  console.log('No changes on Google Play.');
} else {
  writeFileSync('data.json', JSON.stringify({ ...data, syncedAt: new Date().toISOString() }, null, 2));
  console.log('data.json updated.');
}
