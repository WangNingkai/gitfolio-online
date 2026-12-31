const axios = require('axios')
const { escapeExpression: escapeHtml } = require('handlebars')

const renderError = (message, code = 500, lang = 'en') => `
<!doctype html>
<html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Error</title>
    <style>
      body { display:grid; place-items:center; min-height:90vh; font:1rem system-ui; color-scheme:light dark }
      main { text-align:center; max-width:32em; padding:2rem }
      h1 { font-size:2.5rem; margin:0; color:#5579dd }
    </style>
  </head>
  <body><main data-portfolio-error><h1>${escapeHtml(code)}</h1><p>${escapeHtml(message)}</p></main></body>
</html>`

const clampValue = (number, min, max) => Math.max(min, Math.min(number, max))

const kFormatter = (num) => (Math.abs(num) > 999 ? Number((num / 1000).toFixed(1)) + 'k' : num)

const request = (data, headers) =>
  axios({
    url: 'https://api.github.com/graphql',
    method: 'post',
    headers,
    data,
    timeout: 10000,
  })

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
