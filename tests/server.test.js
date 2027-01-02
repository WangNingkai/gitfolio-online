/** @jest-environment node */
const { JSDOM } = require('jsdom')
const createServer = require('../scripts/server')

const original = process.env.PAT_1
const originalFetch = global.fetch
const graphqlMock = jest.fn()
const server = createServer()
let base
beforeAll(async () => {
  process.env.PAT_1 = 'mock-token'
  global.fetch = (url, init) => {
    if (url === 'https://api.github.com/graphql') return graphqlMock(url, init)
    return originalFetch(url, init)
  }
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = 'http://127.0.0.1:' + server.address().port
})
afterAll(async () => {
  global.fetch = originalFetch
  if (original === undefined) delete process.env.PAT_1
  else process.env.PAT_1 = original
  await new Promise((resolve) => server.close(resolve))
})
beforeEach(() => {
  graphqlMock.mockReset()
  graphqlMock.mockImplementation(async (_url, init) => {
    const { variables } = JSON.parse(init.body)
    const repo = {
      name: 'portfolio',
      url: 'https://example.com/project',
      stargazers: { totalCount: 7 },
      isFork: false,
      owner: { login: variables.username },
      visibility: 'PUBLIC',
      primaryLanguage: { name: 'CSS', color: '#123456' },
    }
    return new Response(
      JSON.stringify({
        data: {
          user: {
            login: variables.username,
            url: 'https://example.com',
            contributionsCollection: {
              totalCommitContributions: 8,
              contributionCalendar: { weeks: [{ contributionDays: [{ date: '2026-01-01', contributionCount: 8 }] }] },
            },
            repositories: { nodes: [repo] },
            repo0: repo,
            pinnedItems: { nodes: [repo] },
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  })
})
it.each([
  ['/', 'wangningkai'],
  ['/u/sample', 'sample'],
  ['/user/tester', 'tester'],
  ['/api?username=example', 'example'],
])('%s 直接返回可阅读的作品集', async (path, username) => {
  const response = await fetch(base + path)
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('text/html')
  expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN')
  expect(response.headers.get('cache-control')).toContain('s-maxage=')
  const html = await response.text()
  expect(html).toContain('@' + username)
  expect(html).toContain('8</strong> commits in the past year')
  expect(html).not.toContain('id="loading"')
  expect(graphqlMock).toHaveBeenCalledTimes(1)
  expect(graphqlMock.mock.calls[0][1].method).toBe('POST')
  expect(JSON.parse(graphqlMock.mock.calls[0][1].body)).toMatchObject({
    variables: { username, isFork: false },
  })
})
it('预览参数经过 HTTP、GraphQL、模板到达中文页面', async () => {
  const response = await fetch(
    base +
      '/u/tester?theme=ocean&lang=zh&heatmap=true&languages=true&pinned=true&include=portfolio&background=https%3A%2F%2Fexample.org%2Fa.jpg&redirect=https%3A%2F%2Fexample.org',
  )
  const html = await response.text()
  expect(response.status).toBe(200)
  expect(html).toContain('data-theme="ocean"')
  expect(html).toContain('已置顶')
  expect(html).toContain('项目主要语言')
  expect(html).toContain('近一年贡献记录')
  expect(html).toContain('src="https://example.org/a.jpg"')
  expect(JSON.parse(graphqlMock.mock.calls[0][1].body).variables).toMatchObject({
    repo0: 'portfolio',
    heatmap: true,
    pinned: true,
  })

  const customize = JSDOM.fragment(html).querySelector('a.customize')
  expect(customize.getAttribute('target')).toBe('_top')
  const builderUrl = new URL(customize.getAttribute('href'), base)
  expect(builderUrl.origin).toBe(base)
  expect(builderUrl.pathname).toBe('/builder')
  expect(Object.fromEntries(builderUrl.searchParams)).toEqual({
    username: 'tester',
    theme: 'ocean',
    lang: 'zh',
    pinned: 'true',
    heatmap: 'true',
    languages: 'true',
    include: 'portfolio',
    background: 'https://example.org/a.jpg',
  })
  expect((await fetch(builderUrl)).status).toBe(200)
})
it('配置页静态资源可离线获取，未匹配路径返回 404，非 GET 返回 405', async () => {
  for (const path of [
    '/builder',
    '/assets/builder.css',
    '/assets/builder.js',
    '/assets/index.css',
    '/assets/desk.svg',
    '/assets/mark.svg',
  ]) {
    const response = await fetch(base + path)
    expect(response.status).toBe(200)
    expect((await response.text()).length).toBeGreaterThan(100)
  }
  const missing = await fetch(base + '/missing')
  expect(missing.status).toBe(404)
  const postRes = await fetch(base + '/u/sample', { method: 'POST' })
  expect(postRes.status).toBe(405)
  expect(postRes.headers.get('allow')).toBe('GET, HEAD')
  expect(graphqlMock).not.toHaveBeenCalled()
})
