// /llms.txt: a Markdown index of the site for LLM crawlers and agents
// (https://llmstxt.org). Every post already has a raw-Markdown twin at
// posts/<slug>/index.md (see generate-markdown-mirror.js), so entries link there.
//
// A post can set `llms_section: <name>` in its front-matter to be listed under
// that heading, ahead of the per-category sections.

const { stripHTML } = require('hexo-util');

const CATEGORY_ORDER = [
  '入门指南', '选择与评估', '代理软件', '客户端教程', '协议与原理', '规则与分流',
  'DNS 专题', '网络知识', '流媒体与解锁', 'GFW 与审查', '排障手册', '进阶技巧',
  '隐私与安全', '运营与架构',
];

function oneLine(s) {
  return stripHTML(String(s || '')).replace(/\s+/g, ' ').trim();
}

hexo.extend.generator.register('llms_txt', function (locals) {
  const site = hexo.config.url.replace(/\/+$/, '');
  const groups = new Map();
  const featured = new Map();

  locals.posts.sort('-date').each(post => {
    const mdUrl = encodeURI(`${site}/${post.path.replace(/\/?$/, '/')}index.md`);
    const summary = oneLine(post.excerpt);
    const line = `- [${post.title}](${mdUrl})` + (summary ? `: ${summary}` : '');
    if (post.llms_section) {
      if (!featured.has(post.llms_section)) featured.set(post.llms_section, []);
      featured.get(post.llms_section).push(line);
      return;
    }
    const cat = post.categories && post.categories.length ? post.categories.toArray()[0].name : '其他';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(line);
  });

  const ordered = [
    ...CATEGORY_ORDER.filter(c => groups.has(c)),
    ...[...groups.keys()].filter(c => !CATEGORY_ORDER.includes(c)),
  ];

  const out = [
    `# ${hexo.config.title}`,
    '',
    `> ${oneLine(hexo.config.description)}`,
    '',
    `本站由 ${hexo.config.author} 维护。下面每一条都指向文章的 Markdown 原文（在文章网址后面加 index.md），带 YAML 头信息，正文和网页版一致。`,
    '',
  ];
  for (const [name, lines] of featured) out.push(`## ${name}`, '', ...lines, '');
  for (const name of ordered) out.push(`## ${name}`, '', ...groups.get(name), '');
  out.push(
    '## Optional',
    '',
    `- [全部文章的站点地图](${site}/sitemap.xml)`,
    `- [Atom 订阅](${site}/atom.xml)`,
    `- [关于本站](${site}/about/)`,
    ''
  );

  return { path: 'llms.txt', data: out.join('\n') };
});
