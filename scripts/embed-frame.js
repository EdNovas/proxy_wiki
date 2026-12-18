// Pages that embed an interactive frame (class "embed-frame", styled in
// source/css/custom.css) load source/js/embed-frame.js, which keeps the frame from
// capturing scroll and touch input until the reader clicks it. Other pages are untouched.
hexo.extend.filter.register('after_render:html', function (str) {
  if (typeof str !== 'string' || !str.includes('class="embed-frame"') || !str.includes('</body>')) return str;
  const tag = '<script src="' + hexo.config.root + 'js/embed-frame.js" defer></script>';
  return str.replace('</body>', tag + '</body>');
});
