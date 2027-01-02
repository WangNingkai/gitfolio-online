const retryer = require('../src/retryer')

// Mock the utils logger
jest.mock('../src/utils', () => ({
  logger: {
    log: jest.fn(),
    error: jest.fn(),
  },
}))

describe('retryer', () => {
  const originalEnv = process.env

  beforeEach(() => {
    jest.resetModules()
    retryer.resetCooldowns()
    process.env = { ...originalEnv }
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('should throw error when no token is configured', async () => {
    delete process.env.PAT_1

    const fetcher = jest.fn()

    await expect(retryer(fetcher, {})).rejects.toThrow(
      'No GitHub Token found. Please check your .env file and ensure PAT_1 is set.',
    )
  })

  it('should call fetcher with correct token', async () => {
    process.env.PAT_1 = 'test-token-1'

    const fetcher = jest.fn().mockResolvedValue({
      data: { data: { user: { login: 'test' } }, errors: null },
    })

    await retryer(fetcher, { username: 'test' })

    expect(fetcher).toHaveBeenCalledWith({ username: 'test' }, 'test-token-1', 0)
  })

  it('should retry on rate limit exceeded', async () => {
    process.env.PAT_1 = 'test-token-1'
    process.env.PAT_2 = 'test-token-2'

    const fetcher = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          data: null,
          errors: [{ type: 'RATE_LIMITED', message: 'Rate limited' }],
        },
      })
      .mockResolvedValueOnce({
        data: { data: { user: { login: 'test' } }, errors: null },
      })

    await retryer(fetcher, { username: 'test' })

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenNthCalledWith(1, { username: 'test' }, 'test-token-1', 0)
    expect(fetcher).toHaveBeenNthCalledWith(2, { username: 'test' }, 'test-token-2', 1)
  })

  it('局部查询错误出现时仍重试 GraphQL 限流', async () => {
    process.env.PAT_1 = 'test-token-1'
    process.env.PAT_2 = 'test-token-2'

    const fetcher = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          errors: [{ type: 'NOT_FOUND', path: ['user', 'repo0'] }, { type: 'RATE_LIMITED' }],
        },
      })
      .mockResolvedValueOnce({ data: { errors: [] } })

    await retryer(fetcher, {})

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenNthCalledWith(2, {}, 'test-token-2', 1)
  })

  it('should retry on 401 Bad credentials', async () => {
    process.env.PAT_1 = 'test-token-1'
    process.env.PAT_2 = 'test-token-2'

    const error401 = new Error('Bad credentials')
    error401.response = { status: 401 }

    const fetcher = jest
      .fn()
      .mockRejectedValueOnce(error401)
      .mockResolvedValueOnce({
        data: { data: { user: { login: 'test' } }, errors: null },
      })

    await retryer(fetcher, { username: 'test' })

    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('should throw error when tokens exhausted', async () => {
    process.env.PAT_1 = 'test-token-1'
    delete process.env.PAT_2

    const fetcher = jest.fn().mockResolvedValue({
      data: {
        data: null,
        errors: [{ type: 'RATE_LIMITED', message: 'Rate limited' }],
      },
    })

    await expect(retryer(fetcher, {})).rejects.toThrow('No more GitHub Tokens available to retry.')
  })

  it('should not retry on non-auth errors', async () => {
    process.env.PAT_1 = 'test-token-1'

    const error500 = new Error('Server error')
    error500.response = { status: 500 }

    const fetcher = jest.fn().mockRejectedValue(error500)

    await expect(retryer(fetcher, { username: 'test' })).rejects.toThrow('Server error')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('限流后应跳过冷却中的 PAT，直接尝试下一个令牌', async () => {
    process.env.PAT_1 = 'test-token-1'
    process.env.PAT_2 = 'test-token-2'

    const fetcher = jest
      .fn()
      .mockResolvedValueOnce({
        headers: { 'retry-after': '120' },
        data: { data: null, errors: [{ type: 'RATE_LIMITED' }] },
      })
      .mockResolvedValue({
        data: { data: { user: { login: 'ok' } }, errors: null },
      })

    await retryer(fetcher, {})
    await retryer(fetcher, {})

    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher).toHaveBeenNthCalledWith(1, {}, 'test-token-1', 0)
    expect(fetcher).toHaveBeenNthCalledWith(2, {}, 'test-token-2', 1)
    expect(fetcher).toHaveBeenNthCalledWith(3, {}, 'test-token-2', 1)
  })

  it('HTTP 429 和限流 403 应触发令牌轮换，普通 403 不轮换', async () => {
    process.env.PAT_1 = 'test-token-1'
    process.env.PAT_2 = 'test-token-2'
    process.env.PAT_3 = 'test-token-3'

    const err429 = Object.assign(new Error('Too Many Requests'), {
      response: { status: 429, headers: { 'retry-after': '60' }, data: {} },
    })
    const err403Rate = Object.assign(new Error('API rate limit exceeded'), {
      response: {
        status: 403,
        headers: { 'x-ratelimit-remaining': '0' },
        data: { message: 'API rate limit exceeded' },
      },
    })

    const fetcher = jest
      .fn()
      .mockRejectedValueOnce(err429)
      .mockRejectedValueOnce(err403Rate)
      .mockResolvedValueOnce({ data: { data: { user: { login: 'ok' } } } })

    await retryer(fetcher, {})
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher).toHaveBeenNthCalledWith(3, {}, 'test-token-3', 2)

    retryer.resetCooldowns()
    const err403Plain = Object.assign(new Error('Forbidden'), {
      response: { status: 403, headers: {}, data: { message: 'Resource not accessible' } },
    })
    const plainFetcher = jest.fn().mockRejectedValue(err403Plain)
    await expect(retryer(plainFetcher, {})).rejects.toThrow('Forbidden')
    expect(plainFetcher).toHaveBeenCalledTimes(1)
  })
})
