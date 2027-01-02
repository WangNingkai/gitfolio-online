const fetchInfo = require('../src/fetch')
const retryer = require('../src/retryer')
const { request } = require('../src/utils')

jest.mock('../src/retryer')
jest.mock('../src/utils', () => ({ request: jest.fn() }))

const repo = (name, stars, fields = {}) => ({
  name,
  url: `https://github.com/TestUser/${name}`,
  description: 'Repository description',
  stargazers: { totalCount: stars },
  forkCount: 0,
  isFork: false,
  updatedAt: '2026-01-01T00:00:00Z',
  primaryLanguage: { name: 'JavaScript', color: '#f1e05a' },
  ...fields,
})

const ownedRepo = (name, stars, fields = {}) =>
  repo(name, stars, { owner: { login: 'TestUser' }, visibility: 'PUBLIC', ...fields })

const page = (nodes, endCursor = null) => ({
  nodes,
  pageInfo: { hasNextPage: endCursor !== null, endCursor },
})

const response = (user, errors) => ({ data: { data: { user }, errors } })

const profileResponse = (fields = {}, errors) =>
  response(
    {
      login: 'TestUser',
      name: 'Test User',
      bio: 'Plain <text>',
      contributionsCollection: { totalCommitContributions: 800 },
      repositories: page([]),
      ...fields,
    },
    errors,
  )

const getRepos = (user) => user.repositories.nodes.map(({ name, isPinned }) => [name, isPinned])

describe('fetchInfo', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    retryer.mockImplementation((fetcher, variables) => fetcher(variables, 'test-token'))
  })

  it('缺少用户名时抛出错误', async () => {
    await expect(fetchInfo('')).rejects.toThrow('Invalid username')
    await expect(fetchInfo(null)).rejects.toThrow('Invalid username')
    expect(request).not.toHaveBeenCalled()
  })

  it('默认请求一次 GraphQL，只使用近一年提交量和纯文本资料', async () => {
    request.mockResolvedValueOnce(profileResponse({ repositories: page([repo('Example', 1)]) }))
    const user = await fetchInfo('TestUser')

    expect(request).toHaveBeenCalledTimes(1)
    const [{ query, variables }, headers] = request.mock.calls[0]
    expect(headers).toEqual({ Authorization: 'bearer test-token' })
    expect(variables).toMatchObject({
      username: 'TestUser',
      repoNum: 30,
      isFork: false,
      order: 'STARGAZERS',
      pinned: false,
      heatmap: false,
    })
    expect(query).toMatch(/ownerAffiliations: OWNER,\s+privacy: PUBLIC,\s+isFork: \$isFork/)
    expect(query).toContain('contributionCalendar @include(if: $heatmap)')
    expect(query).toContain('pinnedItems(first: 6, types: [REPOSITORY]) @include(if: $pinned)')
    expect(query).not.toMatch(/bioHTML|shortDescriptionHTML|restrictedContributionsCount/)
    expect(user.bio).toBe('Plain <text>')
    expect(user.totalCommits).toBe(800)
    expect(user.contributionsCollection).toBeUndefined()
    expect(getRepos(user)).toEqual([['Example', false]])
  })

  it('用户名不存在或结果为空时返回 NOT_FOUND', async () => {
    request
      .mockResolvedValueOnce(response(null, [{ type: 'NOT_FOUND', path: ['user'], message: 'User missing' }]))
      .mockResolvedValueOnce(response(null))

    await expect(fetchInfo('unknown')).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'User missing' })
    await expect(fetchInfo('unknown')).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('保留 GraphQL 错误与网络错误', async () => {
    const networkError = new Error('Network error')
    request
      .mockResolvedValueOnce(profileResponse({}, [{ type: 'FORBIDDEN', path: ['user'], message: 'Access denied' }]))
      .mockRejectedValueOnce(networkError)
      .mockResolvedValueOnce(
        profileResponse({}, [{ type: 'NOT_FOUND', path: ['user', 'repositories'], message: 'Unexpected field error' }]),
      )

    await expect(fetchInfo('TestUser')).rejects.toThrow('Access denied')
    await expect(fetchInfo('TestUser')).rejects.toBe(networkError)
    const unexpected = fetchInfo('TestUser')
    await expect(unexpected).rejects.toThrow('Unexpected field error')
    await expect(unexpected).rejects.not.toHaveProperty('code')
  })

  it('优先展示公开且本人拥有的置顶仓库，排除与去重后按需补页', async () => {
    request
      .mockResolvedValueOnce(
        profileResponse({
          pinnedItems: {
            nodes: [
              ownedRepo('Pin', 1),
              ownedRepo('Foreign', 100, { owner: { login: 'Other' } }),
              ownedRepo('Private', 100, { visibility: 'PRIVATE' }),
              ownedRepo('Internal', 100, { visibility: 'INTERNAL' }),
              ownedRepo('Fork', 100, { isFork: true }),
              ownedRepo('Drop', 100),
            ],
          },
          repositories: page([repo('Drop', 100), repo('Keep', 50), repo('PIN', 1)], 'next'),
        }),
      )
      .mockResolvedValueOnce(
        response({ repositories: page([repo('Keep', 50), repo('More', 40), repo('Remainder', 39)], 'unused') }),
      )
    const user = await fetchInfo('TestUser', '3', { pinned: true, exclude: ['dRoP'] })

    expect(getRepos(user)).toEqual([
      ['Pin', true],
      ['Keep', false],
      ['More', false],
    ])
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0][0].variables).toMatchObject({ repoNum: 3, pinned: true })
    expect(request.mock.calls[1][0].variables).toMatchObject({ repoNum: 2, after: 'next', isFork: false })
    expect(request.mock.calls[1][0].query).not.toMatch(/pinnedItems|contributionCalendar/)
  })

  it('白名单按名称直接查询，忽略缺失项和排除项，保留置顶优先与数量限制', async () => {
    request.mockResolvedValueOnce(
      profileResponse(
        {
          repo0: ownedRepo('A-From-Beyond-First-Page', 2),
          repo2: ownedRepo('Fork', 10, { isFork: true }),
          repo3: null,
          repo4: ownedRepo('Pin', 1),
          repo5: ownedRepo('Private', 99, { visibility: 'PRIVATE' }),
          repo6: ownedRepo('Z', 3),
          pinnedItems: { nodes: [ownedRepo('Pin', 1), ownedRepo('OutOfList', 100)] },
        },
        [{ type: 'NOT_FOUND', path: ['user', 'repo3'], message: 'Repository missing' }],
      ),
    )
    const user = await fetchInfo('TestUser', 2, {
      include: ['z', 'a-from-beyond-first-page', 'DROP', 'fork', 'missing', 'Pin', 'private', 'Z'],
      exclude: ['drop'],
      pinned: true,
    })

    expect(getRepos(user)).toEqual([
      ['Pin', true],
      ['Z', false],
    ])
    expect(request).toHaveBeenCalledTimes(1)
    const { query, variables } = request.mock.calls[0][0]
    expect(query).toContain('repo0: repository(name: $repo0, followRenames: false)')
    expect(query).not.toContain('repositories(')
    expect(variables).toEqual({
      username: 'TestUser',
      repo0: 'a-from-beyond-first-page',
      repo2: 'fork',
      repo3: 'missing',
      repo4: 'pin',
      repo5: 'private',
      repo6: 'z',
      heatmap: false,
      pinned: true,
    })
    expect(user.repo0).toBeUndefined()
    expect(user.repositories.nodes[0]).not.toHaveProperty('visibility')
  })

  it('白名单全部被排除时保留空结果', async () => {
    request.mockResolvedValueOnce(profileResponse())
    const user = await fetchInfo('TestUser', 10, { include: ['Only'], exclude: ['ONLY'] })

    expect(getRepos(user)).toEqual([])
    expect(request.mock.calls[0][0].query).not.toMatch(/repositories?\s*\(/)
  })

  it('按需查询贡献日历、保留 Fork 并按更新时间排序', async () => {
    const contributionCalendar = {
      weeks: [{ contributionDays: [{ date: '2026-04-01', contributionCount: 2 }] }],
    }
    request.mockResolvedValueOnce(
      profileResponse({
        contributionsCollection: { totalCommitContributions: 800, contributionCalendar },
        repositories: page([repo('Old', 10), repo('NewFork', 1, { isFork: true, updatedAt: '2026-04-01T00:00:00Z' })]),
      }),
    )

    const user = await fetchInfo('TestUser', 5, { sort: 'updated', includeFork: true, heatmap: true })

    expect(getRepos(user)).toEqual([
      ['NewFork', false],
      ['Old', false],
    ])
    expect(user.contributionsCollection).toEqual({ contributionCalendar })
    expect(request.mock.calls[0][0].variables).toMatchObject({
      isFork: null,
      order: 'UPDATED_AT',
      heatmap: true,
    })
  })

  it('合并规范化后相同的并发请求，成功结果不跨请求保留', async () => {
    let resolveRequest
    request.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve
        }),
    )
    request.mockResolvedValue(profileResponse())
    const first = fetchInfo('TestUser', '3', { include: ['B', 'a', 'A'], exclude: ['C'] })
    const second = fetchInfo('TESTUSER', 3, { include: ['a', 'b'], exclude: ['c'] })
    const different = fetchInfo('testuser', 3, { include: ['a', 'b'], exclude: ['c'], heatmap: true })

    expect(request).toHaveBeenCalledTimes(2)
    resolveRequest(profileResponse())
    const [firstResult, secondResult, differentResult] = await Promise.all([first, second, different])
    expect(firstResult).toBe(secondResult)
    expect(firstResult).not.toBe(differentResult)

    await fetchInfo('TESTUSER', 3, { include: ['a', 'b'], exclude: ['c'] })
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('失败请求结束后可以重新开始查询', async () => {
    const failure = new Error('Temporary failure')
    request.mockRejectedValueOnce(failure).mockResolvedValueOnce(profileResponse())

    const results = await Promise.allSettled([fetchInfo('TestUser'), fetchInfo('TESTUSER')])
    expect(results).toEqual([
      { status: 'rejected', reason: failure },
      { status: 'rejected', reason: failure },
    ])
    expect(request).toHaveBeenCalledTimes(1)
    await expect(fetchInfo('TestUser')).resolves.toMatchObject({ login: 'TestUser' })
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('追加分页达到上限后优雅停止，返回已收集的仓库', async () => {
    request.mockResolvedValueOnce(profileResponse({ repositories: page([repo('Drop', 100)], 'c1') }))
    for (let i = 1; i <= 6; i++) {
      request.mockResolvedValueOnce(response({ repositories: page([repo(`Keep${i}`, 10 - i)], `c${i + 1}`) }))
    }

    const user = await fetchInfo('TestUser', 10, { exclude: ['drop'] })

    // 首次请求 + 最多 5 次追加分页 = 6 次
    expect(request).toHaveBeenCalledTimes(6)
    expect(getRepos(user)).toEqual([
      ['Keep1', false],
      ['Keep2', false],
      ['Keep3', false],
      ['Keep4', false],
      ['Keep5', false],
    ])
  })
})
