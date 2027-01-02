const { escapeExpression: escapeHtml } = require('handlebars')

const renderError = (message, code = 500, lang = 'en') => {
  const isZh = lang === 'zh'
  const builderLabel = isZh ? '前往作品集配置' : 'Open Portfolio Builder'
  return `
<!doctype html>
<html lang="${isZh ? 'zh-CN' : 'en'}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Error</title>
    <style>
      body { display:grid; place-items:center; min-height:90vh; font:1rem system-ui; color-scheme:light dark }
      main { text-align:center; max-width:32em; padding:2rem }
      h1 { font-size:2.5rem; margin:0; color:#5579dd }
      a { display:inline-block; margin-top:1rem; padding:.5rem 1rem; border:1px solid currentColor; border-radius:8px; color:inherit; text-decoration:none; opacity:.85 }
      a:hover { opacity:1 }
    </style>
  </head>
  <body><main data-portfolio-error><h1>${escapeHtml(code)}</h1><p>${escapeHtml(message)}</p><a href="/builder" target="_top">${builderLabel}</a></main></body>
</html>`
}

const clampValue = (number, min, max) => Math.max(min, Math.min(number, max))

const kFormatter = (num) => (Math.abs(num) > 999 ? Number((num / 1000).toFixed(1)) + 'k' : num)

const request = async (data, headers = {}) => {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const message = payload?.message || `Request failed with status code ${response.status}`
    const error = new Error(message)
    error.response = {
      status: response.status,
      headers: response.headers,
      data: payload,
    }
    throw error
  }

  return {
    status: response.status,
    headers: response.headers,
    data: payload,
  }
}

const logger = process.env.NODE_ENV !== 'test' ? console : { log: () => {}, error: () => {} }
const CONSTANTS = { THIRTY_MINUTES: 1800, ONE_DAY: 86400 }

function sanitizeUrl(url) {
  if (typeof url !== 'string' || !url) return ''
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password ? url : ''
  } catch {
    return ''
  }
}

module.exports = { renderError, kFormatter, clampValue, sanitizeUrl, request, logger, CONSTANTS }
