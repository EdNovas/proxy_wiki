// Search-facing markup that vivia doesn't emit, added to the rendered HTML:
//   - <html lang>, <link rel="canonical"> and robots preview hints on every page
//   - JSON-LD: BlogPosting + BreadcrumbList on posts, FAQPage when the post has a
//     "## 常见问题" section written as ### question headings, WebSite on the home page
//   - the theme's partial microdata (itemscope/itemprop) is removed, so each post
//     describes itself once, in JSON-LD
//   - a visible author and "更新于" date in the post header, matching the JSON-LD
//   - twitter:card upgraded to summary_large_image when the page has an image
//   - alt text on the post cover image
//
// Optional front-matter on a post:
//   og_image: /images/posts/x.png   # raster share image; covers here are SVG, which
//                                   # Telegram, X and Facebook do not render in previews
//   schema_about:            # the thing the article is about, emitted as BlogPosting.about
//     type: Organization
//     name: ...
//     url: ...

const fs = require('fs');
const path = require('path');
const { stripHTML, escapeHTML } = require('hexo-util');

const SITE_TZ_OFFSET_MIN = 8 * 60; // _config.yml timezone is Asia/Shanghai (no DST)

function siteUrl() {
  return hexo.config.url.replace(/\/+$/, '');
}

function abs(p) {
  if (/^https?:\/\//.test(p)) return p;
  return encodeURI(siteUrl() + '/' + String(p).replace(/^\/+/, ''));
}

// 2026-11-29T00:00:00+08:00, whatever timezone the build machine is in.
function isoDate(m) {
  const shifted = new Date(m.valueOf() + SITE_TZ_OFFSET_MIN * 60000);
  return shifted.toISOString().slice(0, 19) + '+08:00';
}

// stripHTML leaves entities such as &#x2F; and &amp; in place; JSON-LD is read as plain text, so decode them.
// Only JSON-LD uses this (jsonLd() escapes '<'), so the decoded text never lands in raw HTML.
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    const k = e.toLowerCase();
    if (k[0] !== '#') return Object.prototype.hasOwnProperty.call(NAMED, k) ? NAMED[k] : m;
    const cp = k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
  });
}

function text(html) {
  return decodeEntities(stripHTML(String(html || ''))).replace(/\s+/g, ' ').trim();
}

function jsonLd(obj) {
  // "<" must not appear raw inside a <script> element.
  return '<script type="application/ld+json">' +
    JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
}

function publisher() {
  return {
    '@type': 'Organization',
    '@id': siteUrl() + '/#organization',
    name: hexo.config.title,
    url: siteUrl() + '/',
    logo: { '@type': 'ImageObject', url: abs('/images/avatar-icon.png') },
  };
}

// Width and height of a PNG under source/, read from its header; null for anything else.
function pngSize(sitePath) {
  try {
    const file = path.join(hexo.source_dir, String(sitePath).replace(/^\/+/, ''));
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(24);
    fs.readSync(fd, head, 0, 24, 0);
    fs.closeSync(fd);
    if (head.toString('latin1', 1, 4) !== 'PNG') return null;
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
  } catch (e) {
    return null;
  }
}

// Width and height of a local PNG or SVG under source/; null when it cannot be told.
function imageSize(sitePath) {
  const p = String(sitePath);
  if (/\.png$/i.test(p)) return pngSize(p);
  if (!/\.svg$/i.test(p)) return null;
  try {
    const file = path.join(hexo.source_dir, p.replace(/^\/+/, ''));
    const tag = (fs.readFileSync(file, 'utf8').slice(0, 2000).match(/<svg[^>]*>/) || [''])[0];
    const w = tag.match(/\swidth="([\d.]+)"/);
    const h = tag.match(/\sheight="([\d.]+)"/);
    if (w && h) return { width: Math.round(+w[1]), height: Math.round(+h[1]) };
    const box = tag.match(/viewBox="[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/);
    return box ? { width: Math.round(+box[1]), height: Math.round(+box[2]) } : null;
  } catch (e) {
    return null;
  }
}

// Questions written as "### 问题" under a heading that is exactly "常见问题" become
// FAQPage entries. Headings such as "常见问题排查" are ordinary sections, not Q&A.
function extractFaq(contentHtml) {
  const sections = String(contentHtml).split(/(?=<h2[\s>])/);
  const faqSection = sections.find(s => {
    const m = s.match(/^<h2[^>]*>([\s\S]*?)<\/h2>/);
    return m && text(m[1]) === '常见问题';
  });
  if (!faqSection) return [];
  return faqSection.split(/(?=<h3[\s>])/).slice(1).map(block => {
    const m = block.match(/^<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*)$/);
    if (!m) return null;
    const question = text(m[1]);
    // The answer ends at a blockquote or rule, so a closing "参考自" line is never part of it.
    const answer = text(m[2].split(/<(?:blockquote|hr)[\s>\/]/)[0]);
    return question && answer ? { question, answer } : null;
  }).filter(Boolean);
}

function postSchemas(page) {
  const url = page.permalink;
  const image = (page.og_image ? [page.og_image] : page.photos || []).map(abs);
  const categories = page.categories ? page.categories.toArray() : [];
  const tags = page.tags ? page.tags.map(t => t.name) : [];

  const article = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: page.title,
    description: text(page.description || page.excerpt),
    datePublished: isoDate(page.date),
    dateModified: isoDate(page.updated || page.date),
    inLanguage: hexo.config.language,
    author: { '@type': 'Person', name: hexo.config.author, url: abs('/about/') },
    publisher: publisher(),
  };
  if (image.length) article.image = image;
  if (categories.length) article.articleSection = categories[0].name;
  if (tags.length) article.keywords = tags.join(', ');
  if (page.schema_about && page.schema_about.name) {
    const { type, ...rest } = page.schema_about;
    article.about = { '@type': type || 'Thing', ...rest };
  }

  const crumbs = [{ name: hexo.config.title, item: siteUrl() + '/' }];
  if (categories.length) crumbs.push({ name: categories[0].name, item: abs(categories[0].path) });
  crumbs.push({ name: page.title });
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, ...c })),
  };

  const schemas = [article, breadcrumb];
  const faq = extractFaq(page.content);
  if (faq.length >= 2) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(f => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }
  return schemas;
}

function homeSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': siteUrl() + '/#website',
    name: hexo.config.title,
    alternateName: new URL(hexo.config.url).hostname,
    url: siteUrl() + '/',
    description: hexo.config.description,
    inLanguage: hexo.config.language,
    publisher: publisher(),
  };
}

// "更新于" (only when the post changed after it was published) and the author,
// appended to the theme's date line in the post header.
function byline(page) {
  const published = isoDate(page.date);
  const updated = isoDate(page.updated || page.date);
  const item = inner => `<div class="need-seperator meta-info">${inner}</div>`;
  let html = '';
  if (updated.slice(0, 10) !== published.slice(0, 10)) {
    html += item(`更新于 <time class="dt-updated" datetime="${updated}">${updated.slice(0, 10)}</time>`);
  }
  html += item(`<a class="meta-cate-link p-author h-card" rel="author" href="${hexo.config.root}about/">${escapeHTML(hexo.config.author)}</a>`);
  return html;
}

hexo.extend.filter.register('after_render:html', function (str, data) {
  if (!data || typeof data.path !== 'string' || !str.includes('</head>')) return str;

  const page = data.page || {};
  const isPost = page.layout === 'post' && page.permalink;
  const canonical = isPost ? page.permalink : abs(data.path.replace(/index\.html$/, ''));

  const head = [
    `<link rel="canonical" href="${canonical}">`,
    '<meta name="robots" content="max-image-preview:large, max-snippet:-1, max-video-preview:-1">',
  ];
  if (isPost) head.push(...postSchemas(page).map(jsonLd));
  else if (data.path === 'index.html') head.push(jsonLd(homeSchema()));

  str = str.replace('</head>', head.join('') + '</head>');
  str = str.replace(/<html(?![^>]*\slang=)/, `<html lang="${hexo.config.language}"`);
  str = str.replace(/\s(?:itemscope|itemtype="[^"]*"|itemprop="[^"]*")(?=[\s>])/g, '');

  if (isPost && page.og_image) {
    const share = abs(page.og_image);
    const size = pngSize(page.og_image);
    const alt = escapeHTML(page.title);
    const extra = (size ? `<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="${size.width}"><meta property="og:image:height" content="${size.height}">` : '') +
      `<meta property="og:image:alt" content="${alt}">`;
    str = str
      .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${share}">${extra}`)
      .replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${share}"><meta name="twitter:image:alt" content="${alt}">`);
  }

  if (str.includes('property="og:image"')) {
    str = str.replace('<meta name="twitter:card" content="summary">',
      '<meta name="twitter:card" content="summary_large_image">');
  }

  if (isPost) {
    str = str.replace(/(<a class="article-gallery-img"[^>]*>\s*<img )src=/,
      `$1alt="${escapeHTML(page.title)}" src=`);
    str = str.replace(/(<time class="dt-published"[^>]*>[^<]*<\/time>\s*<\/div>)/, `$1${byline(page)}`);
    // Images written in the post body (Markdown puts src first, then alt) get their intrinsic
    // size so the page does not jump when they load; the theme keeps height: auto on them.
    // The cover image is left alone: its box is sized by the theme's CSS.
    str = str.replace(/<img src="(\/images\/[^"]+\.(?:png|svg))" alt="/g, (m, src) => {
      const s = imageSize(src);
      return s ? `<img width="${s.width}" height="${s.height}" loading="lazy" decoding="async" src="${src}" alt="` : m;
    });
  }
  return str;
});
