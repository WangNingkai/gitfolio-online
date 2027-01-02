const { renderError, kFormatter, clampValue, sanitizeUrl, request, CONSTANTS } = require('../src/utils')

describe('utils', () => {
  it('错误页转义文本并包含配置页引导链接', () => {
    const html = renderError('<sample>', 404, 'zh')
    expect(html).toContain('&lt;sample&gt;')
    expect(html).toContain('href="/builder"')
    expect(html).toContain('前往作品集配置')
  })
  describe('kFormatter', () => {
    it('should format numbers over 1000 with k suffix', () => {
      expect(kFormatter(1500)).toBe('1.5k')
      expect(kFormatter(1000)).toBe('1k')
      expect(kFormatter(9999)).toBe('10k')
    })

    it('should return numbers under 1000 as is', () => {
      expect(kFormatter(999)).toBe(999)
      expect(kFormatter(0)).toBe(0)
      expect(kFormatter(100)).toBe(100)
    })

    it('should handle negative numbers', () => {
      expect(kFormatter(-1500)).toBe('-1.5k')
      expect(kFormatter(-100)).toBe(-100)
    })
  })

  describe('clampValue', () => {
    it('should return value within range', () => {
      expect(clampValue(5, 1, 10)).toBe(5)
    })

    it('should return min if value is below range', () => {
      expect(clampValue(0, 1, 10)).toBe(1)
      expect(clampValue(-5, 1, 10)).toBe(1)
    })

    it('should return max if value is above range', () => {
      expect(clampValue(15, 1, 10)).toBe(10)
      expect(clampValue(100, 1, 10)).toBe(10)
    })

    it('should handle edge cases', () => {
      expect(clampValue(1, 1, 10)).toBe(1)
      expect(clampValue(10, 1, 10)).toBe(10)
    })
  })

  describe('sanitizeUrl', () => {
    it('should allow http and https URLs', () => {
      expect(sanitizeUrl('https://example.com')).toBe('https://example.com')
      expect(sanitizeUrl('http://example.com')).toBe('http://example.com')
    })

    it('should block non-http(s) URLs', () => {
      expect(sanitizeUrl('javascript:alert(1)')).toBe('')
      expect(sanitizeUrl('data:text/html,<script>')).toBe('')
      expect(sanitizeUrl('ftp://example.com')).toBe('')
    })

    it('should handle empty and null values', () => {
      expect(sanitizeUrl('')).toBe('')
      expect(sanitizeUrl(null)).toBe('')
      expect(sanitizeUrl(undefined)).toBe('')
    })
  })

  describe('CONSTANTS', () => {
    it('should have correct time constants', () => {
      expect(CONSTANTS.THIRTY_MINUTES).toBe(1800)
      expect(CONSTANTS.ONE_DAY).toBe(86400)
    })
  })

  describe('request', () => {
    const originalFetch = global.fetch

    afterEach(() => {
      global.fetch = originalFetch
    })

    it('成功时返回 status、headers 与解析后的 JSON 数据', async () => {
      const headers = new Headers({ 'x-ratelimit-remaining': '4999' })
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers,
        json: async () => ({ data: { user: { login: 'octocat' } } }),
      })

      const res = await request({ query: '{ viewer { login } }' }, { Authorization: 'bearer tok' })
      expect(res).toEqual({
        status: 200,
        headers,
        data: { data: { user: { login: 'octocat' } } },
      })
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.github.com/graphql',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'bearer tok',
          }),
        }),
      )
    })

    it('非 2xx 响应抛出包含 response 详情的错误', async () => {
      const headers = new Headers({ 'x-ratelimit-remaining': '0' })
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 403,
        headers,
        json: async () => ({ message: 'API rate limit exceeded' }),
      })

      await expect(request({ query: '{}' })).rejects.toMatchObject({
        message: 'API rate limit exceeded',
        response: {
          status: 403,
          headers,
          data: { message: 'API rate limit exceeded' },
        },
      })
    })
  })
})
