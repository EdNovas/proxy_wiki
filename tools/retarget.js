// 同一份博客再给另一个域名用。在 `hexo generate` 之后跑，只改 public/，不动源文件：
//   npx hexo generate && node tools/retarget.js daili.wiki
// 这条命令写在 Cloudflare Pages 项目 daili-wiki 的构建设置里；GitHub Pages 那份（blog.e.show）不跑它。
//
// 做五件事：
// 1. 把网页、站点地图、RSS、llms.txt 里的旧域名换成新域名。不换的话，每页的 canonical
//    还指着 blog.e.show，搜索引擎就只认旧地址。
// 2. 站点地图只留首页、文章和关于页；标签、分类、归档、翻页和 index.md 副本不让收录。
//    它们大多只有一篇文章，会拉低整站的评价。
// 3. 补一个 404.html。Cloudflare Pages 没有它就会对不存在的网址也回 200。
// 4. 重算 agent-skills 的校验值（内容换过域名，原来的对不上）。
// 5. 去掉 blog.e.show 的统计脚本和 CNAME 文件。

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const host = process.argv[2];
if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host || '')) {
  console.error('usage: node tools/retarget.js <new host>');
  process.exit(1);
}
const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
const old = new URL(/^url:\s*(\S+)/m.exec(fs.readFileSync(path.join(root, '_config.yml'), 'utf8'))[1]).host;

const TEXT = new Set(['.html', '.xml', '.txt', '.json', '.md', '.js', '.css']);
const BEACON = /<!-- Cloudflare Web Analytics -->[\s\S]*?<!-- End Cloudflare Web Analytics -->/g;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

let files = 0;
for (const f of walk(pub)) {
  if (!TEXT.has(path.extname(f))) continue;
  const before = fs.readFileSync(f, 'utf8');
  let after = before.split(old).join(host);
  if (f.endsWith('.html')) after = after.replace(BEACON, '');
  if (after !== before) { fs.writeFileSync(f, after); files++; }
}
fs.rmSync(path.join(pub, 'CNAME'), { force: true });

// 站点地图
const mapFile = path.join(pub, 'sitemap.xml');
const site = 'https://' + host;
const map = fs.readFileSync(mapFile, 'utf8');
const urls = map.match(/<url>[\s\S]*?<\/url>/g) || [];
const keep = urls.filter(u => {
  const p = /<loc>([^<]*)<\/loc>/.exec(u)[1].replace(site, '');
  return p === '' || p === '/' || p === '/about/' || /^\/posts\/[^/]+\/$/.test(p);
});
const posts = keep.filter(u => u.includes(site + '/posts/')).length;
if (posts < 50) throw new Error('站点地图里只剩 ' + posts + ' 篇文章，不对');
fs.writeFileSync(mapFile, map.slice(0, map.indexOf('<url>')) + keep.join('\n  ') + '\n</urlset>\n');

// 不让收录的页面；pages.dev 那个地址整站不收，免得多出一份重复的
fs.writeFileSync(path.join(pub, '_headers'), [
  'https://:project.pages.dev/*', '  X-Robots-Tag: noindex',
  'https://:version.:project.pages.dev/*', '  X-Robots-Tag: noindex',
  ...['/tags/*', '/categories/*', '/archives/*', '/page/*', '/links/*', '/images/CREDITS*'].flatMap(p => [p, '  X-Robots-Tag: noindex, follow']),
  ...['/posts/:slug/index.md', '/.well-known/*'].flatMap(p => [p, '  X-Robots-Tag: noindex']),
  ...['/css/*', '/js/*', '/fonts/*', '/images/*'].flatMap(p => [p, '  Cache-Control: public, max-age=86400']),
].join('\n') + '\n');

if (!fs.existsSync(path.join(pub, '404.html'))) {
  fs.writeFileSync(path.join(pub, '404.html'), `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>页面不存在 | 代理百科</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;font-family:system-ui,"PingFang SC","Microsoft YaHei",sans-serif;background:#f5f5f7;color:#1f2937}a{color:#6366f1}@media (prefers-color-scheme:dark){body{background:#18181b;color:#e5e7eb}a{color:#a5b4fc}}</style>
</head><body><h1>这个页面不存在</h1><p>地址可能输错了，或者文章已经改名。<a href="/">回首页</a> 或 <a href="/archives/">看全部文章</a></p></body></html>
`);
}

// agent-skills 的校验值
const skillFile = path.join(pub, '.well-known/agent-skills/index.json');
if (fs.existsSync(skillFile)) {
  const j = JSON.parse(fs.readFileSync(skillFile, 'utf8'));
  for (const s of j.skills) {
    s.sha256 = crypto.createHash('sha256').update(fs.readFileSync(path.join(pub, new URL(s.url).pathname))).digest('hex');
  }
  fs.writeFileSync(skillFile, JSON.stringify(j, null, 2) + '\n');
}

console.log(`${old} -> ${host}：改了 ${files} 个文件，站点地图 ${urls.length} 条留 ${keep.length} 条（文章 ${posts} 篇）`);
