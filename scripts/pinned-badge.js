// 置顶：文章开头写 `sticky: 1`（数字越大越靠前），hexo-generator-index 就会把它排到首页最前面。
// 这里只负责在首页的标题前标出“置顶”，让读者知道它为什么不按日期排。

hexo.extend.filter.register('after_render:html', function (str, data) {
  if (!data || typeof data.path !== 'string' || !/^(page\/\d+\/)?index\.html$/.test(data.path)) return str;
  const root = (hexo.config.root || '/').replace(/\/?$/, '/');
  hexo.locals.get('posts').forEach(function (post) {
    if (!post.sticky) return;
    const title = '<a class="p-name article-title" href="' + root + post.path + '">';
    str = str.replace(title, '<span class="pin-badge">置顶</span>' + title);
  });
  return str;
});
