const handler = require('../api/index')

// Mock dependencies
jest.mock('../src/fetch')
jest.mock('../src/render')

const fetchInfo = require('../src/fetch')
const renderInfo = require('../src/render')

/**
 * 构造 mock Express-like req/res
 */
const mockReqRes = (query = {}, method = 'GET') => {
  const req = { query, method }
  const res = {
    _status: 200,
    _body: '',
    _headers: {},
    status(code) {
      this._status = code
      return this
    },
    send(body) {
      this._body = body
      return this
    },
    setHeader(key, value) {
      this._headers[key] = value
    },
  }
  return { req, res }
}

const mockUserInfo = {
  login: 'testuser',
  name: 'Test User',
  avatarUrl: 'https://example.com/avatar.png',
  url: 'https://github.com/testuser',
  bio: 'Test Bio',
  websiteUrl: 'https://test.com',
  company: 'Test Co',
  location: 'Test City',
  isHireable: true,
  followers: { totalCount: 100 },
  following: { totalCount: 50 },
  totalCommits: 1000,
  repositories: {
    nodes: [],
  },
}

describe('api/index.js', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    fetchInfo.mockResolvedValue(mockUserInfo)
    renderInfo.mockResolvedValue('<html>portfolio</html>')
  })

  describe('HTTP 方法限制', () => {
    it('非 GET/HEAD 请求返回 405 且不调用 GitHub', async () => {
      const { req, res } = mockReqRes({ username: 'validuser' }, 'POST')
      await handler(req, res)
      expect(res._status).toBe(405)
      expect(res._headers.Allow).toBe('GET, HEAD')
      expect(res._headers['Cache-Control']).toBe('no-store')
      expect(fetchInfo).not.toHaveBeenCalled()
    })

    it('HEAD 请求正常放行', async () => {
      const { req, res } = mockReqRes({ username: 'validuser' }, 'HEAD')
      await handler(req, res)
      expect(res._status).toBe(200)
      expect(fetchInfo).toHaveBeenCalledTimes(1)
    })
  })

  describe('用户名验证', () => {
    it('缺失 username 时返回 400', async () => {
      const { req, res } = mockReqRes({})
      await handler(req, res)
      expect(res._status).toBe(400)
      expect(res._body).toContain('Invalid username format')
    })

    it('格式无效的 username 返回 400', async () => {
      const { req, res } = mockReqRes({ username: '$$invalid$$' })
      await handler(req, res)
      expect(res._status).toBe(400)
    })

    it('有效 username 正常处理', async () => {
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(fetchInfo).toHaveBeenCalledWith('validuser', 30, expect.objectContaining({ includeFork: false }))
    })

    it('首页 default=1 优先使用 DEFAULT_USERNAME 环境变量', async () => {
      const prev = process.env.DEFAULT_USERNAME
      process.env.DEFAULT_USERNAME = 'custom-home'
      try {
        const { req, res } = mockReqRes({ default: '1', layout: 'grid' })
        await handler(req, res)
        expect(fetchInfo).toHaveBeenCalledWith('custom-home', 30, expect.anything())
        expect(renderInfo).toHaveBeenCalledWith(
          mockUserInfo,
          expect.objectContaining({
            layout: 'grid',
            builderUrl: '/builder?username=custom-home&layout=grid',
          }),
        )
      } finally {
        if (prev === undefined) delete process.env.DEFAULT_USERNAME
        else process.env.DEFAULT_USERNAME = prev
      }
    })
  })

  describe('repoNum 校验', () => {
    it('repoNum 超出范围时 clamp 到 1-100', async () => {
      const { req, res } = mockReqRes({ username: 'validuser', repoNum: '999' })
      await handler(req, res)
      expect(fetchInfo).toHaveBeenCalledWith('validuser', 100, expect.objectContaining({ includeFork: false }))
    })

    it('repoNum 为 0 时 fallback 到默认值 30', async () => {
      const { req, res } = mockReqRes({ username: 'validuser', repoNum: '0' })
      await handler(req, res)
      // parseInt('0') || 30 = 30，再 clamp 到 [1,100] = 30
      expect(fetchInfo).toHaveBeenCalledWith('validuser', 30, expect.objectContaining({ includeFork: false }))
    })

    it('repoNum 默认为 30', async () => {
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(fetchInfo).toHaveBeenCalledWith('validuser', 30, expect.objectContaining({ includeFork: false }))
    })

    it('repoNum 非数字时默认为 30', async () => {
      const { req, res } = mockReqRes({ username: 'validuser', repoNum: 'abc' })
      await handler(req, res)
      expect(fetchInfo).toHaveBeenCalledWith('validuser', 30, expect.objectContaining({ includeFork: false }))
    })
  })

  describe('Cache-Control header', () => {
    it('设置 Cache-Control header', async () => {
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(res._headers['Cache-Control']).toContain('s-maxage=')
    })

    it('自定义 cache_seconds 在合法范围内生效', async () => {
      const { req, res } = mockReqRes({ username: 'validuser', cache_seconds: '3600' })
      await handler(req, res)
      expect(res._headers['Cache-Control']).toContain('s-maxage=3600')
    })

    it('cache_seconds 超上限时 clamp 到 ONE_DAY', async () => {
      const { req, res } = mockReqRes({ username: 'validuser', cache_seconds: '999999' })
      await handler(req, res)
      expect(res._headers['Cache-Control']).toContain('s-maxage=86400')
    })
  })

  describe('错误处理', () => {
    it('fetchInfo 抛出 Invalid username 时返回 400', async () => {
      fetchInfo.mockRejectedValue(new Error('Invalid username'))
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(res._status).toBe(400)
    })

    it('fetchInfo 抛出其他错误时返回 502', async () => {
      fetchInfo.mockRejectedValue(new Error('GitHub API error'))
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(res._status).toBe(502)
    })

    it('renderInfo 抛出错误时返回 500', async () => {
      renderInfo.mockRejectedValue(new Error('render failed'))
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(res._status).toBe(500)
    })
  })

  describe('正常响应', () => {
    it('成功时 send HTML 内容', async () => {
      const { req, res } = mockReqRes({ username: 'validuser' })
      await handler(req, res)
      expect(res._body).toBe('<html>portfolio</html>')
    })
  })
})

describe('配置与响应边界', () => {
  const original = process.env.CACHE_SECONDS
  beforeEach(() => {
    jest.clearAllMocks()
    fetchInfo.mockResolvedValue(mockUserInfo)
    renderInfo.mockResolvedValue('ok')
    process.env.CACHE_SECONDS = '3600'
  })
  afterEach(() => {
    if (original === undefined) delete process.env.CACHE_SECONDS
    else process.env.CACHE_SECONDS = original
  })

  it.each([
    [undefined, 3600],
    ['abc', 3600],
    ['600', 1800],
    ['60s', 3600],
    ['7200', 7200],
    ['0', 1800],
  ])('缓存参数 %s 应得到 %i 秒', async (cache_seconds, expected) => {
    const { req, res } = mockReqRes({ username: 'sample', cache_seconds })
    await handler(req, res)
    expect(res._headers['Cache-Control']).toBe(`public, max-age=0, s-maxage=${expected}, stale-while-revalidate=1800`)
  })
  it('非法环境变量回退到默认值', async () => {
    process.env.CACHE_SECONDS = 'invalid'
    const { req, res } = mockReqRes({ username: 'sample' })
    await handler(req, res)
    expect(res._headers['Cache-Control']).toContain('s-maxage=1800')
  })
  it('自定义链接仅包含已识别的配置，并使用作品集实际采用的数值', async () => {
    const { req, res } = mockReqRes({
      username: 'sample',
      theme: 'not-a-theme',
      lang: 'zh',
      repoNum: '200',
      sort: 'updated',
      includeFork: 'true',
      pinned: 'true',
      heatmap: 'true',
      languages: 'true',
      include: 'Demo_One,Demo-Two',
      exclude: 'archive',
      background: 'https://example.org/image.jpg?x=1&y=2#cover',
      cache_seconds: '-20',
      redirect: 'https://example.org/',
    })
    await handler(req, res)

    const { builderUrl } = renderInfo.mock.calls[0][1]
    expect(builderUrl).toMatch(/^\/builder\?/)
    const params = new URL(builderUrl, 'https://gitfolio.test').searchParams
    expect(Object.fromEntries(params)).toEqual({
      username: 'sample',
      lang: 'zh',
      repoNum: '100',
      sort: 'updated',
      includeFork: 'true',
      pinned: 'true',
      heatmap: 'true',
      languages: 'true',
      include: 'Demo_One,Demo-Two',
      exclude: 'archive',
      background: 'https://example.org/image.jpg?x=1&y=2#cover',
      cache_seconds: '1800',
    })
  })
  it('未指定有效缓存时间时保留配置页的空白默认值', async () => {
    const { req, res } = mockReqRes({ username: 'sample', cache_seconds: 'invalid' })
    await handler(req, res)
    expect(renderInfo.mock.calls[0][1].builderUrl).toBe('/builder?username=sample')
    expect(res._headers['Cache-Control']).toContain('s-maxage=3600')
  })
  it.each([
    { include: 'a,,b' },
    { exclude: 'owner/name' },
    { include: Array(21).fill('a').join(',') },
    { include: ['a', 'b'] },
    { background: 'http://example.com' },
    { background: 'https:example.com' },
    { background: 'https://example.org/invalid url' },
    { background: 'https://test@example.com/bg.jpg' },
    { username: ['sample'] },
  ])('无效参数 %j 不调用 GitHub', async (query) => {
    const { req, res } = mockReqRes({ username: 'sample', ...query })
    await handler(req, res)
    expect(res._status).toBe(400)
    expect(res._headers['Cache-Control']).toBe('no-store')
    expect(fetchInfo).not.toHaveBeenCalled()
  })
  it.each([404, 502, 500])('错误页 %i 不缓存，不回显上游错误', async (code) => {
    const { req, res } = mockReqRes({ username: 'sample', lang: 'zh' })
    const err = new Error('upstream detail')
    if (code === 404) err.code = 'NOT_FOUND'
    if (code === 500) renderInfo.mockRejectedValueOnce(err)
    else fetchInfo.mockRejectedValueOnce(err)
    await handler(req, res)
    expect(res._status).toBe(code)
    expect(res._headers['Cache-Control']).toBe('no-store')
    expect(res._body).toContain('lang="zh-CN"')
    expect(res._body).not.toContain('upstream detail')
  })
})
