// Figures for the EdNovas云 article (source/_posts/ednovas-cloud.md):
//   source/images/posts/ednovas-cloud.svg          cover: node distribution map
//   source/images/posts/ednovas-cloud.png          same, rasterized for og:image
//
// Usage:
//   npm install --no-save d3-geo@3 topojson-client@3 world-atlas@2 world-countries@5 @resvg/resvg-js@2
//   node tools/gen-ednovas-figures.js            # draw from tools/ednovas-nodes.json
//   node tools/gen-ednovas-figures.js --refresh  # re-read https://map.ednovas.xyz first
//
// The snapshot keeps only region id, name and node count. Node names from the
// public map are deliberately not stored or drawn.

const fs = require('fs');
const path = require('path');
const { geoNaturalEarth1, geoPath } = require('d3-geo');
const { feature } = require('topojson-client');
const world = require('world-atlas/countries-110m.json');
const countries = require('world-countries');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'source', 'images', 'posts');
const SNAPSHOT = path.join(__dirname, 'ednovas-nodes.json');
const MAP_URL = 'https://map.ednovas.xyz/';

const FONT = "'PingFang SC','Microsoft YaHei','Noto Sans CJK SC','Source Han Sans SC',system-ui,sans-serif";

// Ink and surfaces. Series colors are the dataviz reference palette's dark-mode
// slots 1 and 2, validated together on this surface (see the article's commit).
const C = {
  bg0: '#0b1020', bg1: '#171b36', surface: '#0f172a',
  land: '#1c2542', landStroke: '#0f172a',
  ink: '#f1f5f9', ink2: '#94a3b8', grid: '#243049', axis: '#3a4868',
  out: '#338ced',   // regions with outbound nodes
  home: '#e76624',  // mainland China: where the return-home nodes land
};

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function refreshSnapshot() {
  const html = await (await fetch(MAP_URL, { headers: { 'User-Agent': 'Mozilla/5.0' } })).text();
  const m = html.match(/var mapData = (\[[\s\S]*?\]);\s*\n/);
  if (!m) throw new Error('mapData not found in ' + MAP_URL);
  const regions = JSON.parse(m[1]).map(({ id, name, count }) => ({ id, name, count }));
  const snapshot = { source: MAP_URL, retrieved: new Date().toISOString().slice(0, 10), regions };
  fs.writeFileSync(SNAPSHOT, JSON.stringify(snapshot, null, 1) + '\n');
  return snapshot;
}

function defs() {
  return `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.bg0}"/><stop offset="1" stop-color="${C.bg1}"/></linearGradient>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#60a5fa"/><stop offset="1" stop-color="#a78bfa"/></linearGradient>
  </defs>`;
}

// ---------- Cover: node distribution map ----------

function cover(snapshot) {
  const W = 1200, H = 675;
  const byCca2 = Object.fromEntries(countries.map(c => [c.cca2, c]));
  const counts = Object.fromEntries(snapshot.regions.map(r => [r.id, r.count]));
  const numericToCca2 = Object.fromEntries(countries.map(c => [c.ccn3, c.cca2]));

  // The theme shows a post's cover cropped to its middle band (max-height: 40vh,
  // object-fit: cover), so the map sits in the upper part and the brand text
  // stays inside the middle 75% of the height.
  const MAP_W = 950;
  const projection = geoNaturalEarth1().fitWidth(MAP_W, { type: 'Sphere' });
  const [tx, ty] = projection.translate();
  const topY = projection([0, 84])[1];
  projection.translate([tx + (W - MAP_W) / 2, ty - topY + 14]);
  const pathGen = geoPath(projection);

  // Antarctica is left off the cover: its outline would sit behind the title.
  const land = feature(world, world.objects.countries).features.filter(f => f.id !== "010").map(f => {
    const cca2 = numericToCca2[f.id];
    const n = counts[cca2];
    const fill = !n ? C.land : cca2 === 'CN' ? C.home : C.out;
    const opacity = !n ? 1 : 0.42;
    return `<path d="${pathGen(f)}" fill="${fill}" fill-opacity="${opacity}" stroke="${C.landStroke}" stroke-width="0.6"/>`;
  }).join('');

  // Countries are coloured. Only places too small to have a shape on this map get a dot,
  // otherwise Europe and the Caribbean turn into a blob. Area grows with the node count.
  const drawn = new Set(world.objects.countries.geometries.map(g => numericToCca2[g.id]));
  const dots = snapshot.regions
    .filter(r => r.id !== "AQ" && !drawn.has(r.id))
    .sort((a, b) => b.count - a.count) // big dots first so small ones stay on top
    .map(r => {
      const c = byCca2[r.id];
      const [x, y] = projection([c.latlng[1], c.latlng[0]]);
      const radius = 4 + 1.7 * Math.sqrt(r.count - 1);
      const color = r.id === 'CN' ? C.home : C.out;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(1)}" fill="${color}" stroke="${C.surface}" stroke-width="2"/>`;
    }).join('');

  const total = snapshot.regions.reduce((a, r) => a + r.count, 0);
  const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="url(#brand)">
      <circle cx="26" cy="34" r="18"/><circle cx="50" cy="24" r="24"/><circle cx="76" cy="36" r="16"/><rect x="26" y="30" width="50" height="22" rx="4"/></g>`;

  const legendY = 560;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="EdNovas云 节点分布图：${snapshot.regions.length} 个国家和地区，${total} 个节点（${snapshot.retrieved}）">
  ${defs()}
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <g>${land}</g>
  <g>${dots}</g>
  ${cloud(392, 426, 0.88)}
  <text x="490" y="478" font-family="${FONT}" font-size="62" font-weight="700" fill="${C.ink}" letter-spacing="1">EdNovas云</text>
  <text x="${W / 2}" y="522" text-anchor="middle" font-family="${FONT}" font-size="24" font-weight="500" fill="${C.ink2}" letter-spacing="3">覆盖 200 多个国家和地区 · 多线路 · 回国线路</text>
  <g font-family="${FONT}" font-size="17" fill="${C.ink2}">
    <circle cx="386" cy="${legendY}" r="6" fill="${C.out}"/><text x="400" y="${legendY + 6}">出国节点的 IP 归属地</text>
    <circle cx="620" cy="${legendY}" r="6" fill="${C.home}"/><text x="634" y="${legendY + 6}">回国节点落地（中国大陆）</text>
  </g>
</svg>
`;
}

// ---------- main ----------

(async () => {
  const snapshot = process.argv.includes('--refresh')
    ? await refreshSnapshot()
    : JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));

  const coverSvg = cover(snapshot);
  fs.writeFileSync(path.join(OUT, 'ednovas-cloud.svg'), coverSvg);

  const { Resvg } = require('@resvg/resvg-js');
  const png = new Resvg(coverSvg, {
    fitTo: { mode: 'width', value: 1200 },
    font: { loadSystemFonts: true, defaultFontFamily: 'Microsoft YaHei' },
  }).render().asPng();
  fs.writeFileSync(path.join(OUT, 'ednovas-cloud.png'), png);

  const total = snapshot.regions.reduce((a, r) => a + r.count, 0);
  console.log(`snapshot ${snapshot.retrieved}: ${snapshot.regions.length} regions, ${total} nodes`);
  console.log('wrote ednovas-cloud.svg, ednovas-cloud.png (' + png.length + ' bytes)');
})();
