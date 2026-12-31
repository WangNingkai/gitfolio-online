const { renderError, kFormatter, clampValue, sanitizeUrl, CONSTANTS } = require('../src/utils')

describe('utils', () => {
  it('错误页转义文本', () => {
    expect(renderError('<sample>')).toContain('&lt;sample&gt;')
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
})
