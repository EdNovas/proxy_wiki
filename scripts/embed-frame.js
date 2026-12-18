// Pages that embed an interactive frame (class "embed-frame", styled in
// source/css/custom.css) load source/js/embed-frame.js, which keeps the frame from
// capturing scroll and touch input until the reader clicks it. Other pages are untouched.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// Browsers cache /js files for a day; the content hash gives each version of the
// script its own URL there (see versioned() in inject-link-relations.js, which
// also explains why the Cloudflare edge is not covered). Hashed as LF text, the
// way Hexo writes it, so local and CI builds agree.
let version = '';
try {
  const text = fs.readFileSync(path.join(hexo.source_dir, 'js/embed-frame.js'), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  version = '?v=' + crypto.createHash('md5').update(text).digest('hex').slice(0, 8);
} catch (err) {
  version = '';
}

hexo.extend.filter.register('after_render:html', function (str) {
  if (typeof str !== 'string' || !str.includes('class="embed-frame"') || !str.includes('</body>')) return str;
  const tag = '<script src="' + hexo.config.root + 'js/embed-frame.js' + version + '" defer></script>';
  return str.replace('</body>', tag + '</body>');
});
