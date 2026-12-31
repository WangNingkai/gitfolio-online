const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs/promises')
const handler = require('../api/index')
const { headers } = require('../vercel.json')

const staticFiles = {
  '/builder': ['builder.html', 'text/html'],
  '/assets/builder.html': ['builder.html', 'text/html'],
  '/assets/builder.css': ['builder.css', 'text/css'],
  '/assets/builder.js': ['builder.js', 'text/javascript'],
  '/assets/index.css': ['index.css', 'text/css'],
  '/assets/desk.svg': ['desk.svg', 'image/svg+xml'],
  '/assets/mark.svg': ['mark.svg', 'image/svg+xml'],
}

function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const { pathname, searchParams } = new URL(req.url, 'http://localhost')
      for (const { key, value } of headers[0].headers) res.setHeader(key, value)
      if (Object.hasOwn(staticFiles, pathname)) {
        const [file, mime] = staticFiles[pathname]
        const body = await fs.readFile(path.join(__dirname, '..', 'assets', file))
        res.setHeader('Content-Type', mime + '; charset=utf-8')
        res.end(body)
        return
      }

      const match = pathname.match(/^\/(?:u|user)\/([^/]+)\/?$/)
      req.query = Object.fromEntries(searchParams)
      if (match) req.query.username = match[1]
      else if (pathname === '/') req.query.username = 'wangningkai'
      else if (!['/api', '/api/index', '/api/index.js'].includes(pathname)) {
        res.writeHead(404).end('Not Found')
        return
      }
      res.status = (code) => {
        res.statusCode = code
        return res
      }
      res.send = (body) => res.end(body)
      await handler(req, res)
    } catch (error) {
      console.error('Local server error', error.name)
      if (!res.headersSent) res.writeHead(500, { 'Cache-Control': 'no-store' })
      res.end('Internal Server Error')
    }
  })
}

if (require.main === module) {
  if (require('node:fs').existsSync('.env')) process.loadEnvFile('.env')
  const port = process.env.SERVER_PORT || process.env.PORT || 4000
  if (!process.env.PAT_1) {
    console.warn('未配置 PAT_1，可访问配置页，作品集需要 GitHub 数据。')
  }
  createServer().listen(port, '127.0.0.1', () => {
    console.log(`Gitfolio http://127.0.0.1:${port}/builder`)
  })
}

module.exports = createServer
