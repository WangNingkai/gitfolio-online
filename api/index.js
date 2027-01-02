const fetchInfo = require('../src/fetch')
const renderInfo = require('../src/render')
const parseOptions = require('../src/options')
const { renderError, CONSTANTS, logger } = require('../src/utils')
const { editableThemes } = require('../src/themes')
const githubUsernameRegex = require('github-username-regex')

function buildBuilderUrl(username, query, { data, view, repoNum, cacheSeconds, hasCustomCache }) {
  const params = new URLSearchParams({ username })
  const values = {
    theme: editableThemes.has(view.theme) && view.theme,
    lang: view.lang === 'zh' && view.lang,
    layout: view.layout === 'grid' && view.layout,
    repoNum: repoNum !== 30 && repoNum,
    sort: data.sort === 'updated' && data.sort,
    includeFork: data.includeFork,
    pinned: data.pinned,
    heatmap: data.heatmap,
    languages: view.languages,
    // 仓库列表已通过服务端校验，保留表单中输入的大小写及顺序。
    include: data.include.length && query.include,
    exclude: data.exclude.length && query.exclude,
    background: view.background,
    cache_seconds: hasCustomCache && cacheSeconds,
  }
  for (const [name, value] of Object.entries(values)) {
    if (value) params.set(name, value)
  }
  return '/builder?' + params
}

module.exports = async (req, res) => {
  const { lang } = req.query
  const username =
    req.query.username || (req.query.default === '1' ? process.env.DEFAULT_USERNAME || 'wangningkai' : undefined)
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  const fail = (code, message, chinese) => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(code)
    return res.send(renderError(lang === 'zh' ? chinese : message, code, lang))
  }

  const method = (req.method || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return fail(405, 'Method not allowed', '不支持的请求方法')
  }

  if (typeof username !== 'string' || !githubUsernameRegex.test(username)) {
    return fail(400, 'Invalid username format', 'GitHub 用户名格式无效')
  }

  let options
  try {
    options = parseOptions(req.query)
  } catch {
    return fail(400, 'Invalid repository list or background URL', '请检查仓库列表或背景图地址')
  }

  const { data, view, repoNum, cacheSeconds } = options
  let info
  try {
    info = await fetchInfo(username, repoNum, data)
  } catch (err) {
    if (err.code === 'NOT_FOUND') return fail(404, 'GitHub user not found', '找不到该 GitHub 用户')
    if (err.message === 'Invalid username') return fail(400, 'Invalid username', 'GitHub 用户名无效')
    logger.error('GitHub request failed', err.response?.status || err.code || 'upstream')
    return fail(502, 'GitHub data unavailable. Please try again later.', '暂时无法获取 GitHub 数据，请稍后重试')
  }

  let html
  try {
    html = await renderInfo(info, {
      ...view,
      sort: data.sort,
      includeFork: data.includeFork,
      heatmap: data.heatmap,
      builderUrl: buildBuilderUrl(username, req.query, options),
    })
  } catch (err) {
    logger.error('Render failed', err.name)
    return fail(500, 'Unable to render this portfolio', '暂时无法生成作品集')
  }

  res.setHeader(
    'Cache-Control',
    `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=${CONSTANTS.THIRTY_MINUTES}`,
  )
  return res.send(html)
}
