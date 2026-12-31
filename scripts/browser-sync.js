module.exports = {
  proxy: '127.0.0.1:4000',
  port: 3000,
  listen: '127.0.0.1',
  files: ['assets/**/*', 'src/templates/*.hbs'],
  notify: false,
  open: false,
  ui: false,
  reloadDelay: 600,
  snippetOptions: {
    rule: {
      match: /<\/body>/i,
      // 与同源脚本策略兼容，避免 BrowserSync 默认注入的内联脚本被浏览器拦截。
      fn: (_, match) => '<script src="/browser-sync/browser-sync-client.js"></script>' + match,
    },
  },
}
