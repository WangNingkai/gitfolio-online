const { CONSTANTS, clampValue, sanitizeUrl } = require('./utils')

function integer(value, fallback) {
  if (typeof value !== 'string' || !/^-?\d+$/.test(value)) return fallback
  const number = Number(value)
  return Number.isSafeInteger(number) ? number : fallback
}

function names(value) {
  if (value === undefined || value === '') return []
  if (typeof value !== 'string') throw new Error('Invalid repository list')
  const list = value.split(/[,，]/).map((name) => name.trim().toLowerCase())
  if (list.length > 20 || list.some((name) => !/^[\w.-]{1,100}$/.test(name) || name === '.' || name === '..')) {
    throw new Error('Invalid repository list')
  }
  return [...new Set(list)]
}

function parseOptions(query) {
  const { THIRTY_MINUTES, ONE_DAY } = CONSTANTS
  const requestedCache = integer(query.cache_seconds)
  const seconds = requestedCache ?? integer(process.env.CACHE_SECONDS, THIRTY_MINUTES)
  const background = sanitizeUrl(query.background)
  if (
    query.background &&
    (!/^https:\/\/[^/?#\\]/i.test(background) ||
      background.length > 1024 ||
      /[\s\\]/.test(background) ||
      background.slice(8).split(/[/?#]/)[0].includes('@'))
  ) {
    throw new Error('Invalid background URL')
  }
  return {
    repoNum: clampValue(integer(query.repoNum, 30) || 30, 1, 100),
    cacheSeconds: clampValue(seconds, THIRTY_MINUTES, ONE_DAY),
    hasCustomCache: requestedCache !== undefined,
    data: {
      includeFork: query.includeFork === 'true',
      include: names(query.include),
      exclude: names(query.exclude),
      sort: query.sort === 'updated' ? 'updated' : 'stars',
      pinned: query.pinned === 'true',
      heatmap: query.heatmap === 'true',
    },
    view: {
      theme: query.theme || 'auto',
      lang: query.lang === 'zh' ? 'zh' : 'en',
      layout: query.layout === 'grid' ? 'grid' : 'list',
      languages: query.languages === 'true',
      background,
    },
  }
}

module.exports = parseOptions
