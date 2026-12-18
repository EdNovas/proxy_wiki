// Generate 16:9 SVG article covers in the site's shared style.
// Usage: node tools/gen-covers.js [slug ...]   (no args = all covers below)
//
// The visual and title sit in the central band so vivia's list view
// (right panel, background-size: cover, ~35% width) still shows them.
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'source', 'images', 'posts');
const W = 1200, H = 675, CX = 600;
const FONT = "'PingFang SC','Microsoft YaHei','Noto Sans CJK SC','Source Han Sans SC',sans-serif";
const MONO = "'JetBrains Mono','Cascadia Code','Consolas','Menlo',monospace";

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function frame(accent, accent2, icon, title, subtitle) {
  const nodes = [[90,120],[210,560],[330,90],[160,360],[1050,110],[1110,420],[960,580],[880,70],[260,250],[1000,300]];
  const links = [[0,2],[0,3],[3,1],[3,8],[8,2],[4,7],[4,9],[9,5],[5,6],[9,6]];
  const net = links.map(([a, b]) =>
    `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" stroke="${accent}" stroke-opacity="0.18" stroke-width="1.5"/>`
  ).join('') + nodes.map(([x, y], i) =>
    `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 5 : 3.5}" fill="${accent}" fill-opacity="0.45"/>`
  ).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1020"/><stop offset="1" stop-color="#171b36"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.5"><stop offset="0" stop-color="${accent}" stop-opacity="0.32"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="acc" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="${accent2}"/></linearGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.045" stroke-width="1"/></pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#grid)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${net}
  ${icon}
  <text x="${CX}" y="500" text-anchor="middle" font-family="${FONT}" font-size="60" font-weight="700" fill="#f1f5f9" letter-spacing="2">${esc(title)}</text>
  <rect x="${CX - 60}" y="524" width="120" height="4" rx="2" fill="url(#acc)"/>
  <text x="${CX}" y="572" text-anchor="middle" font-family="${FONT}" font-size="20" font-weight="600" fill="${accent}" fill-opacity="0.9" letter-spacing="5">${esc(subtitle)}</text>
</svg>
`;
}

const covers = [
  {
    slug: 'fully-encrypted-detection', accent: '#f87171', accent2: '#fb923c',
    title: '全加密流量检测', subtitle: 'ENTROPY · POPCOUNT · USENIX 2023',
    icon: (a) => {
      const hex = ['9f','3c','e1','07','b4','5a','d2','88','4e','f0','1b','c7','6d','a3','29','e8','70','5c','b9','03','de','41','8a','f6'];
      const cells = hex.map((h, i) => {
        const x = 400 + (i % 6) * 58, y = 150 + Math.floor(i / 6) * 50;
        return `<rect x="${x}" y="${y}" width="46" height="36" rx="6" fill="#0f172a" stroke="${a}" stroke-opacity="${(0.25 + (i % 5) * 0.12).toFixed(2)}" stroke-width="2"/><text x="${x + 23}" y="${y + 25}" text-anchor="middle" font-family="${MONO}" font-size="18" fill="#e2e8f0" fill-opacity="0.85">${h}</text>`;
      }).join('');
      return `<g>${cells}
        <circle cx="760" cy="290" r="62" fill="#0f172a" fill-opacity="0.7" stroke="${a}" stroke-width="7"/>
        <line x1="804" y1="334" x2="850" y2="380" stroke="${a}" stroke-width="12" stroke-linecap="round"/>
        <text x="760" y="300" text-anchor="middle" font-family="${MONO}" font-size="26" font-weight="700" fill="${a}">H≈8</text></g>`;
    },
  },
  {
    slug: 'gfw-leak-2025', accent: '#facc15', accent2: '#f97316',
    title: 'GFW 泄露事件解读', subtitle: '2025 · PUBLIC REPORTING · ANALYSIS',
    icon: (a) => `<g>
        <rect x="470" y="150" width="200" height="230" rx="10" fill="#0f172a" stroke="${a}" stroke-opacity="0.45" stroke-width="3" transform="rotate(-8 570 265)"/>
        <rect x="500" y="140" width="200" height="230" rx="10" fill="#0f172a" stroke="${a}" stroke-opacity="0.7" stroke-width="3" transform="rotate(4 600 255)"/>
        <rect x="520" y="130" width="200" height="230" rx="10" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <rect x="545" y="160" width="120" height="10" rx="5" fill="${a}" fill-opacity="0.7"/>
        ${[186, 206, 226, 246, 266, 286].map((y, i) => `<rect x="545" y="${y}" width="${[150, 140, 150, 110, 150, 130][i]}" height="8" rx="4" fill="${i === 2 || i === 4 ? '#0b1020' : '#cbd5e1'}" fill-opacity="${i === 2 || i === 4 ? 1 : 0.45}"/>`).join('')}
        <circle cx="760" cy="330" r="48" fill="#0f172a" stroke="${a}" stroke-width="6"/>
        <line x1="794" y1="364" x2="832" y2="402" stroke="${a}" stroke-width="11" stroke-linecap="round"/></g>`,
  },
  {
    slug: 'return-route-lines', accent: '#38bdf8', accent2: '#34d399',
    title: '回程线路科普', subtitle: 'CN2 GIA · 9929 · CMIN2 · NEXTTRACE',
    icon: (a) => {
      const hops = [[345, 290], [475, 195], [600, 275], [725, 175], [855, 255]];
      const labels = ['VPS', 'AS4809', 'AS9929', 'AS58807', 'CN'];
      const d = hops.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ');
      return `<g>
        <path d="M345 330 C500 410 700 410 855 300" fill="none" stroke="${a}" stroke-opacity="0.35" stroke-width="5" stroke-dasharray="12 10"/>
        <path d="${d}" fill="none" stroke="${a}" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>
        ${hops.map(([x, y], i) => {
          const end = i === 0 || i === hops.length - 1;
          return `<circle cx="${x}" cy="${y}" r="${end ? 22 : 15}" fill="${end ? a : '#0f172a'}" stroke="${a}" stroke-width="6"/><text x="${x}" y="${y - 36}" text-anchor="middle" font-family="${MONO}" font-size="24" font-weight="700" fill="${end ? a : '#cbd5e1'}">${labels[i]}</text>`;
        }).join('')}</g>`;
    },
  },
  {
    slug: 'ss2022-shadowtls', accent: '#c084fc', accent2: '#60a5fa',
    title: 'SS-2022 与 ShadowTLS', subtitle: 'SIP022 · BLAKE3 · SHADOWTLS V3',
    icon: (a) => `<g>
        <rect x="390" y="140" width="420" height="230" rx="28" fill="#0f172a" stroke="${a}" stroke-width="4" stroke-dasharray="14 8"/>
        <text x="420" y="176" font-family="${MONO}" font-size="18" font-weight="700" fill="${a}">TLS handshake</text>
        <rect x="450" y="200" width="300" height="140" rx="18" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <text x="600" y="262" text-anchor="middle" font-family="${MONO}" font-size="30" font-weight="700" fill="#f1f5f9">SS-2022</text>
        <circle cx="560" cy="302" r="11" fill="none" stroke="${a}" stroke-width="4"/>
        <path d="M571 302 H640 M620 302 V316 M634 302 V312" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/></g>`,
  },
  {
    slug: 'ai-dev-tools-proxy', accent: '#2dd4bf', accent2: '#a78bfa',
    title: 'AI 编程工具走代理', subtitle: 'VS CODE · CURSOR · CLAUDE CODE · JETBRAINS',
    icon: (a) => `<g>
        <rect x="380" y="130" width="330" height="240" rx="14" fill="#0f172a" stroke="${a}" stroke-width="3"/>
        <rect x="380" y="130" width="330" height="36" rx="14" fill="#1e293b"/>
        <rect x="380" y="152" width="330" height="14" fill="#1e293b"/>
        <circle cx="404" cy="148" r="6" fill="#f87171"/><circle cx="424" cy="148" r="6" fill="#fbbf24"/><circle cx="444" cy="148" r="6" fill="#4ade80"/>
        <text x="545" y="270" text-anchor="middle" font-family="${MONO}" font-size="64" font-weight="700" fill="${a}">&lt;/&gt;</text>
        <rect x="410" y="300" width="180" height="9" rx="4.5" fill="#cbd5e1" fill-opacity="0.35"/>
        <rect x="410" y="320" width="130" height="9" rx="4.5" fill="#cbd5e1" fill-opacity="0.25"/>
        <path d="M770 200 L782 236 L818 248 L782 260 L770 296 L758 260 L722 248 L758 236 Z" fill="${a}"/>
        <path d="M820 300 L826 318 L844 324 L826 330 L820 348 L814 330 L796 324 L814 318 Z" fill="${a}" fill-opacity="0.6"/></g>`,
  },
  {
    slug: 'telegram-proxy-guide', accent: '#38bdf8', accent2: '#818cf8',
    title: 'Telegram 连接与代理', subtitle: 'MTPROXY · SOCKS5 · IP-CIDR',
    icon: (a) => `<g>
        <path d="M440 250 L760 140 L700 370 L620 300 Z" fill="#0f172a" stroke="${a}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M620 300 L760 140 L590 280 Z" fill="${a}" fill-opacity="0.35" stroke="${a}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M590 280 L600 350 L620 300" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/>
        <circle cx="800" cy="320" r="34" fill="none" stroke="${a}" stroke-opacity="0.3" stroke-width="7"/>
        <path d="M800 286 A34 34 0 0 1 834 320" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round"/></g>`,
  },
  {
    slug: 'browser-proxy', accent: '#60a5fa', accent2: '#a78bfa',
    title: '浏览器代理设置', subtitle: 'SYSTEM PROXY · ZEROOMEGA · PAC',
    icon: (a) => `<g>
        <rect x="390" y="130" width="420" height="250" rx="16" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <rect x="390" y="130" width="420" height="44" rx="16" fill="#1e293b"/>
        <rect x="390" y="158" width="420" height="16" fill="#1e293b"/>
        <circle cx="416" cy="152" r="6" fill="#f87171"/><circle cx="436" cy="152" r="6" fill="#fbbf24"/><circle cx="456" cy="152" r="6" fill="#4ade80"/>
        <rect x="480" y="141" width="250" height="22" rx="11" fill="#0f172a" stroke="${a}" stroke-opacity="0.5" stroke-width="2"/>
        <text x="496" y="158" font-family="${MONO}" font-size="14" fill="#cbd5e1" fill-opacity="0.8">127.0.0.1:7890</text>
        <circle cx="770" cy="152" r="12" fill="none" stroke="${a}" stroke-width="4"/>
        <path d="M770 140 V164 M758 152 H782" stroke="${a}" stroke-width="3"/>
        <circle cx="520" cy="280" r="34" fill="none" stroke="${a}" stroke-width="6"/>
        <path d="M486 280 H554 M520 246 C500 266 500 294 520 314 C540 294 540 266 520 246" fill="none" stroke="${a}" stroke-width="4"/>
        <path d="M580 280 H690" stroke="${a}" stroke-width="6" stroke-linecap="round" stroke-dasharray="4 14"/>
        <path d="M680 262 L708 280 L680 298" fill="none" stroke="${a}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="716" y="252" width="56" height="56" rx="12" fill="${a}" fill-opacity="0.25" stroke="${a}" stroke-width="4"/></g>`,
  },
  {
    slug: 'system-proxy-leftover', accent: '#f87171', accent2: '#fbbf24',
    title: '系统代理残留排查', subtitle: '127.0.0.1:7890 · WINHTTP · NETWORKSETUP',
    icon: (a) => `<g>
        <rect x="400" y="160" width="250" height="170" rx="14" fill="#0f172a" stroke="${a}" stroke-opacity="0.6" stroke-width="4"/>
        <rect x="490" y="330" width="70" height="26" fill="${a}" fill-opacity="0.3"/>
        <rect x="455" y="354" width="140" height="10" rx="5" fill="${a}" fill-opacity="0.5"/>
        <text x="525" y="236" text-anchor="middle" font-family="${MONO}" font-size="22" font-weight="700" fill="#cbd5e1" fill-opacity="0.85">PROXY</text>
        <text x="525" y="272" text-anchor="middle" font-family="${MONO}" font-size="20" fill="${a}">ON</text>
        <path d="M650 245 H700" stroke="${a}" stroke-width="7" stroke-linecap="round"/>
        <path d="M760 245 H800" stroke="${a}" stroke-width="7" stroke-linecap="round"/>
        <path d="M712 222 L738 268 M738 222 L712 268" stroke="${a}" stroke-width="7" stroke-linecap="round"/>
        <path d="M800 205 L850 290 H750 Z" fill="#0f172a" stroke="#fbbf24" stroke-width="5" stroke-linejoin="round"/>
        <rect x="796" y="230" width="8" height="32" rx="4" fill="#fbbf24"/><circle cx="800" cy="275" r="5" fill="#fbbf24"/></g>`,
  },
  {
    slug: 'lan-proxy-sharing', accent: '#34d399', accent2: '#38bdf8',
    title: '局域网共享代理', subtitle: 'ALLOW-LAN · MIXED-PORT · WI-FI PROXY',
    icon: (a) => `<g>
        <path d="M600 255 L440 170 M600 255 L440 340 M600 255 L770 165 M600 255 L770 345" stroke="${a}" stroke-opacity="0.55" stroke-width="4" stroke-dasharray="10 8"/>
        <rect x="545" y="205" width="110" height="80" rx="10" fill="#0f172a" stroke="${a}" stroke-width="5"/>
        <rect x="580" y="285" width="40" height="16" fill="${a}" fill-opacity="0.4"/>
        <rect x="560" y="300" width="80" height="8" rx="4" fill="${a}" fill-opacity="0.6"/>
        <rect x="418" y="132" width="44" height="76" rx="9" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <circle cx="440" cy="196" r="4" fill="${a}"/>
        <rect x="400" y="312" width="84" height="56" rx="6" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <rect x="430" y="368" width="24" height="10" fill="${a}" fill-opacity="0.5"/>
        <path d="M730 140 H810 A26 26 0 0 1 810 192 H730 A26 26 0 0 1 730 140 Z" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <path d="M722 166 H746 M734 154 V178" stroke="${a}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="806" cy="160" r="5" fill="${a}"/><circle cx="820" cy="174" r="5" fill="${a}"/>
        <rect x="735" y="320" width="70" height="50" rx="8" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <path d="M752 338 Q770 326 788 338" fill="none" stroke="${a}" stroke-width="3"/><path d="M760 350 Q770 343 780 350" fill="none" stroke="${a}" stroke-width="3"/></g>`,
  },
  {
    slug: 'traffic-usage', accent: '#fbbf24', accent2: '#f472b6',
    title: '流量消耗排查', subtitle: 'CONNECTIONS · RULES · DIRECT',
    icon: (a) => {
      const bars = [70, 120, 95, 210, 150, 80, 60];
      return `<g>
        <path d="M410 380 H800" stroke="#cbd5e1" stroke-opacity="0.4" stroke-width="3"/>
        ${bars.map((h, i) => `<rect x="${425 + i * 52}" y="${380 - h}" width="34" height="${h}" rx="6" fill="${i === 3 ? a : '#0f172a'}" fill-opacity="${i === 3 ? 0.9 : 1}" stroke="${a}" stroke-opacity="${i === 3 ? 1 : 0.55}" stroke-width="3"/>`).join('')}
        <path d="M442 300 L494 252 L546 280 L598 160 L650 220 L702 290 L754 310" fill="none" stroke="#f472b6" stroke-width="4" stroke-linejoin="round" stroke-dasharray="2 9" stroke-linecap="round"/>
        <circle cx="598" cy="132" r="24" fill="#0f172a" stroke="${a}" stroke-width="5"/>
        <text x="598" y="142" text-anchor="middle" font-family="${MONO}" font-size="26" font-weight="700" fill="${a}">!</text></g>`;
    },
  },
  {
    slug: 'clash-dashboard', accent: '#a78bfa', accent2: '#2dd4bf',
    title: 'mihomo Web 面板', subtitle: 'METACUBEXD · ZASHBOARD · RESTFUL API',
    icon: (a) => `<g>
        <rect x="380" y="130" width="440" height="250" rx="16" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <rect x="380" y="130" width="90" height="250" rx="16" fill="#1e293b"/>
        <rect x="454" y="130" width="16" height="250" fill="#1e293b"/>
        ${[165, 205, 245, 285].map((y, i) => `<rect x="402" y="${y}" width="46" height="12" rx="6" fill="${a}" fill-opacity="${i === 1 ? 0.9 : 0.35}"/>`).join('')}
        <rect x="495" y="155" width="145" height="90" rx="10" fill="none" stroke="${a}" stroke-opacity="0.6" stroke-width="3"/>
        <path d="M510 225 L540 200 L565 212 L595 178 L625 190" fill="none" stroke="#2dd4bf" stroke-width="4" stroke-linejoin="round"/>
        <rect x="655" y="155" width="145" height="90" rx="10" fill="none" stroke="${a}" stroke-opacity="0.6" stroke-width="3"/>
        <text x="727" y="212" text-anchor="middle" font-family="${MONO}" font-size="30" font-weight="700" fill="${a}">42ms</text>
        ${[268, 298, 328].map((y, i) => `<rect x="495" y="${y}" width="305" height="20" rx="6" fill="#cbd5e1" fill-opacity="${0.18 - i * 0.04}"/><circle cx="785" cy="${y + 10}" r="5" fill="${i === 2 ? '#f87171' : '#4ade80'}"/>`).join('')}</g>`,
  },
  {
    slug: 'http-vs-socks5', accent: '#2dd4bf', accent2: '#60a5fa',
    title: 'HTTP 代理与 SOCKS5', subtitle: 'CONNECT · UDP ASSOCIATE · SOCKS5H',
    icon: (a) => `<g>
        <rect x="390" y="150" width="170" height="80" rx="14" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <text x="475" y="200" text-anchor="middle" font-family="${MONO}" font-size="26" font-weight="700" fill="#f1f5f9">HTTP</text>
        <rect x="390" y="280" width="170" height="80" rx="14" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <text x="475" y="330" text-anchor="middle" font-family="${MONO}" font-size="26" font-weight="700" fill="#f1f5f9">SOCKS5</text>
        <path d="M570 190 H690" stroke="${a}" stroke-width="5" stroke-linecap="round"/>
        <path d="M676 178 L692 190 L676 202" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="630" y="176" text-anchor="middle" font-family="${MONO}" font-size="15" fill="${a}">CONNECT</text>
        <path d="M570 312 H690" stroke="${a}" stroke-width="5" stroke-linecap="round"/>
        <path d="M570 336 H690" stroke="#60a5fa" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 10"/>
        <path d="M676 300 L692 312 L676 324" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="630" y="366" text-anchor="middle" font-family="${MONO}" font-size="15" fill="#60a5fa">TCP + UDP</text>
        <circle cx="770" cy="255" r="58" fill="#0f172a" stroke="${a}" stroke-width="5"/>
        <path d="M712 255 H828 M770 197 C742 225 742 285 770 313 C798 285 798 225 770 197" fill="none" stroke="${a}" stroke-width="4"/></g>`,
  },
  {
    slug: 'v2rayn-download', accent: '#60a5fa', accent2: '#34d399',
    title: 'v2rayN 电脑版下载', subtitle: 'WINDOWS-64.ZIP · DESKTOP · SYSTEM PROXY',
    icon: (a) => `<g>
        <path d="M400 140 H470 L512 182 V336 H400 Z" fill="#0f172a" stroke="${a}" stroke-width="4" stroke-linejoin="round"/>
        <path d="M470 140 V182 H512" fill="none" stroke="${a}" stroke-width="4" stroke-linejoin="round"/>
        ${[0, 1, 2, 3, 4].map(i => `<rect x="${i % 2 ? 452 : 440}" y="${196 + i * 16}" width="12" height="10" fill="${a}" fill-opacity="0.75"/>`).join('')}
        <text x="456" y="314" text-anchor="middle" font-family="${MONO}" font-size="20" font-weight="700" fill="${a}">.zip</text>
        <path d="M532 240 H592" stroke="${a}" stroke-width="5" stroke-linecap="round"/>
        <path d="M578 228 L594 240 L578 252" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        <rect x="612" y="146" width="220" height="152" rx="12" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <rect x="702" y="298" width="40" height="20" fill="${a}" fill-opacity="0.4"/>
        <rect x="676" y="316" width="92" height="9" rx="4" fill="${a}" fill-opacity="0.6"/>
        <text x="722" y="206" text-anchor="middle" font-family="${MONO}" font-size="28" font-weight="700" fill="#f1f5f9">v2rayN</text>
        <rect x="672" y="230" width="100" height="40" rx="20" fill="#1e293b" stroke="${a}" stroke-width="3"/>
        <circle cx="692" cy="250" r="13" fill="#94a3b8"/>
        <text x="740" y="257" text-anchor="middle" font-family="${MONO}" font-size="16" font-weight="700" fill="#cbd5e1">OFF</text></g>`,
  },
  {
    slug: 'shadowrocket-tun', accent: '#818cf8', accent2: '#f472b6',
    title: 'Shadowrocket TUN 模式', subtitle: 'PROXY TYPE: NONE · ON DEMAND · TUNNEL',
    icon: (a) => `<g>
        <rect x="420" y="118" width="150" height="276" rx="26" fill="#0f172a" stroke="${a}" stroke-width="5"/>
        <rect x="470" y="132" width="50" height="10" rx="5" fill="${a}" fill-opacity="0.5"/>
        <text x="495" y="200" text-anchor="middle" font-family="${MONO}" font-size="20" font-weight="700" fill="#f1f5f9">VPN</text>
        <rect x="455" y="216" width="80" height="38" rx="19" fill="${a}" fill-opacity="0.85"/>
        <circle cx="516" cy="235" r="14" fill="#f1f5f9"/>
        <text x="495" y="300" text-anchor="middle" font-family="${MONO}" font-size="16" fill="#cbd5e1" fill-opacity="0.85">Proxy Type</text>
        <text x="495" y="330" text-anchor="middle" font-family="${MONO}" font-size="22" font-weight="700" fill="${a}">None</text>
        <path d="M640 336 A92 92 0 0 1 824 336" fill="none" stroke="${a}" stroke-width="6"/>
        <path d="M668 336 A64 64 0 0 1 796 336" fill="none" stroke="${a}" stroke-opacity="0.6" stroke-width="5"/>
        <path d="M696 336 A36 36 0 0 1 768 336" fill="none" stroke="${a}" stroke-opacity="0.35" stroke-width="4"/>
        <path d="M620 336 H844" stroke="${a}" stroke-opacity="0.5" stroke-width="3"/>
        <path d="M580 300 C610 300 640 318 672 318" fill="none" stroke="${a}" stroke-width="4" stroke-dasharray="8 8"/>
        <text x="732" y="226" text-anchor="middle" font-family="${MONO}" font-size="34" font-weight="700" fill="${a}">TUN</text></g>`,
  },
  {
    slug: 'back-to-china-router', accent: '#f87171', accent2: '#fbbf24',
    title: '回国路由器', subtitle: 'GL-MT3000 · OPENCLASH · BACK TO CHINA',
    icon: (a) => `<g>
        <path d="M455 242 L440 168 M585 242 L600 168" stroke="${a}" stroke-width="7" stroke-linecap="round"/>
        <rect x="420" y="240" width="200" height="76" rx="18" fill="#0f172a" stroke="${a}" stroke-width="5"/>
        <circle cx="452" cy="278" r="6" fill="${a}"/><circle cx="476" cy="278" r="6" fill="${a}" fill-opacity="0.6"/><circle cx="500" cy="278" r="6" fill="${a}" fill-opacity="0.35"/>
        <text x="572" y="285" text-anchor="middle" font-family="${MONO}" font-size="18" font-weight="700" fill="#cbd5e1">MT3000</text>
        <path d="M486 212 Q520 188 554 212" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>
        <path d="M498 226 Q520 212 542 226" fill="none" stroke="${a}" stroke-width="4" stroke-linecap="round"/>
        <path d="M630 270 C680 270 690 180 752 190" fill="none" stroke="${a}" stroke-width="4" stroke-dasharray="10 8"/>
        <path d="M780 128 C746 128 724 152 724 184 C724 222 780 282 780 282 C780 282 836 222 836 184 C836 152 814 128 780 128 Z" fill="#0f172a" stroke="${a}" stroke-width="5"/>
        <text x="780" y="196" text-anchor="middle" font-family="${MONO}" font-size="28" font-weight="700" fill="${a}">CN</text>
        <rect x="660" y="318" width="92" height="58" rx="8" fill="#0f172a" stroke="${a}" stroke-width="4"/>
        <rect x="694" y="376" width="24" height="10" fill="${a}" fill-opacity="0.5"/>
        <path d="M684 346 L700 336 V356 Z" fill="${a}"/>
        <path d="M620 300 C640 330 650 340 660 342" fill="none" stroke="${a}" stroke-opacity="0.55" stroke-width="3"/></g>`,
  },
];


const only = process.argv.slice(2);
for (const c of covers.filter(c => !only.length || only.includes(c.slug))) {
  const file = path.join(OUT, `${c.slug}.svg`);
  fs.writeFileSync(file, frame(c.accent, c.accent2, c.icon(c.accent), c.title, c.subtitle), 'utf8');
  console.log('wrote', path.relative(process.cwd(), file));
}
