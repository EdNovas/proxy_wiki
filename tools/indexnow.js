// Tell IndexNow (Bing, Yandex, Naver, Seznam) that pages were added or changed,
// so they recrawl without waiting for the sitemap. Run it after a deploy is live:
//   node tools/indexnow.js https://blog.e.show/posts/ednovas-cloud/ [more urls]
//
// The key is the 32-hex-character .txt file in source/, which Hexo serves at the
// site root. IndexNow fetches it to confirm the request comes from the site.

const fs = require('fs');
const path = require('path');

const HOST = 'blog.e.show';

(async () => {
  const urls = process.argv.slice(2);
  if (!urls.length) {
    console.error('usage: node tools/indexnow.js <url> [url...]');
    process.exit(1);
  }
  const keyFile = fs.readdirSync(path.join(__dirname, '..', 'source')).find(f => /^[0-9a-f]{32}\.txt$/.test(f));
  if (!keyFile) throw new Error('no IndexNow key file (32 hex chars + .txt) in source/');
  const key = keyFile.replace('.txt', '');

  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList: urls }),
  });
  // 200 = accepted, 202 = accepted but the key is still being checked.
  console.log(`IndexNow: HTTP ${res.status} for ${urls.length} url(s)`);
  if (!res.ok) {
    console.error(await res.text());
    process.exit(1);
  }
})();
