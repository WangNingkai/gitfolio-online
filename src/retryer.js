const { logger } = require('./utils')

const MAX_TOKENS = 8
const DEFAULT_COOLDOWN_MS = 60 * 1000
const BAD_CREDENTIAL_COOLDOWN_MS = 5 * 60 * 1000
const MAX_COOLDOWN_MS = 60 * 60 * 1000

// 进程内记录已限流或失效的 PAT 冷却截止时间，避免重复命中已知不可用的令牌。
const tokenCooldowns = new Map()

const getHeader = (headers, name) => {
  if (!headers) return undefined
  if (typeof headers.get === 'function') return headers.get(name)
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase())
  return key ? headers[key] : undefined
}

const getCooldownMs = (headers) => {
  const retryAfter = Number(getHeader(headers, 'retry-after'))
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_COOLDOWN_MS)
  }
  const reset = Number(getHeader(headers, 'x-ratelimit-reset'))
  if (Number.isFinite(reset) && reset > 0) {
    const waitMs = reset * 1000 - Date.now()
    if (waitMs > 0) return Math.min(waitMs, MAX_COOLDOWN_MS)
  }
  return DEFAULT_COOLDOWN_MS
}

const isRateLimitHttpError = (response) => {
  if (!response) return false
  if (response.status === 429) return true
  if (response.status !== 403) return false
  const remaining = getHeader(response.headers, 'x-ratelimit-remaining')
  const retryAfter = getHeader(response.headers, 'retry-after')
  const message = response.data?.message || ''
  return remaining === '0' || remaining === 0 || Boolean(retryAfter) || /rate limit/i.test(message)
}

const retryer = async (fetcher, variables, retries = 0) => {
  if (retries >= MAX_TOKENS) {
    throw new Error('Maximum retries exceeded')
  }

  const tokenKey = `PAT_${retries + 1}`
  const token = process.env[tokenKey]

  if (!token) {
    logger.log(`${tokenKey} is missing in environment variables.`)
    // 如果是第一个 token 就缺失，说明配置有问题，直接抛错
    if (retries === 0) {
      throw new Error('No GitHub Token found. Please check your .env file and ensure PAT_1 is set.')
    }
    // 如果后续 token 缺失，说明已经用完了所有配置的 token，停止重试
    throw new Error('No more GitHub Tokens available to retry.')
  }

  const cooldownUntil = tokenCooldowns.get(tokenKey)
  if (cooldownUntil && cooldownUntil > Date.now()) {
    logger.log(`${tokenKey} is in cooldown, skipping`)
    return retryer(fetcher, variables, retries + 1)
  }

  try {
    logger.log(`Trying ${tokenKey}`)
    const response = await fetcher(variables, token, retries)
    const isRateExceeded = response.data?.errors?.some(({ type }) => type === 'RATE_LIMITED')
    if (isRateExceeded) {
      logger.log(`${tokenKey} Rate Limited`)
      tokenCooldowns.set(tokenKey, Date.now() + getCooldownMs(response.headers))
      return retryer(fetcher, variables, retries + 1)
    }
    return response
  } catch (err) {
    const isBadCredential = err.response?.status === 401 || err.response?.data?.message === 'Bad credentials'

    if (isBadCredential) {
      logger.log(`${tokenKey} Failed: Bad credentials`)
      tokenCooldowns.set(tokenKey, Date.now() + BAD_CREDENTIAL_COOLDOWN_MS)
      return retryer(fetcher, variables, retries + 1)
    }

    if (isRateLimitHttpError(err.response)) {
      logger.log(`${tokenKey} HTTP Rate Limited (${err.response.status})`)
      tokenCooldowns.set(tokenKey, Date.now() + getCooldownMs(err.response.headers))
      return retryer(fetcher, variables, retries + 1)
    }

    // 如果不是认证或限流错误，直接抛出，不再重试
    throw err
  }
}

retryer.resetCooldowns = () => tokenCooldowns.clear()

module.exports = retryer
