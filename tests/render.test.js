const renderInfo = require('../src/render')

const project = {
  name: 'sample',
  url: 'https://example.org/repo',
  description: 'Useful project',
  isFork: false,
  primaryLanguage: { name: 'JavaScript', color: '#f1e05a' },
  forkCount: 2,
  stargazers: { totalCount: 10 },
}
const fork = { ...project, name: 'fork1', isFork: true, stargazers: { totalCount: 35 } }
const user = {
  name: 'Test User',
  login: 'tester',
  url: 'https://example.org',
  avatarUrl: 'https://example.org/avatar.png',
  bio: 'Example',
  websiteUrl: 'https://example.org',
  totalCommits: 34,
  followers: { totalCount: 2 },
  following: { totalCount: 3 },
  repositories: { nodes: [project, fork] },
}

function page(data = user, options) {
  const html = renderInfo(data, options)
  return new DOMParser().parseFromString(html, 'text/html')
}

describe('作品集模板', () => {
  it.each(['auto', 'dark', 'light', 'dracula', 'ocean', 'forest'])('主题 %s 可用，无需脚本和加载遮罩', (theme) => {
    const doc = page(user, { theme })
    expect(doc.documentElement.dataset.theme).toBe(theme)
    expect(doc.querySelector('style').textContent).toContain('--bg-color:')
    expect(doc.querySelector('script,#loading')).toBeNull()
    expect(doc.querySelector('h1').textContent).toBe(user.name)
    expect(doc.querySelector('meta[property="og:image"]').content).toBe(user.avatarUrl)
    expect(doc.querySelector('h3').textContent).toContain(project.name)
    expect(doc.querySelector('#forks')).toBeNull()
    expect(doc.querySelector('#about').textContent).toContain('10 stars on displayed projects')
    expect(doc.querySelector('#about').textContent).toContain('34 commits in the past year')
  })
  it('无效主题回退为自动，空值和零提交可显示', () => {
    const doc = page({ login: 'zero', repositories: null, totalCommits: 0 }, { theme: 'unknown' })
    expect(doc.documentElement.dataset.theme).toBe('auto')
    expect(doc.querySelector('style').textContent).toContain('prefers-color-scheme')
    expect(doc.querySelector('h1').textContent).toBe('zero')
    expect(doc.querySelector('.empty')).not.toBeNull()
    expect(doc.querySelector('.view-picker')).toBeNull()
    expect(doc.querySelector('#about').textContent).toContain('0 commits')
    expect(doc.body.textContent).not.toMatch(/undefined|null|NaN/)
    expect(doc.querySelector('.available')).toBeNull()
  })
  it('页首和页尾可编辑当前作品集，个人资料使用本地插画和简短网址', () => {
    const doc = page({ ...user, websiteUrl: 'https://example.org/blog/' })
    const customize = doc.querySelector('.masthead .customize')
    expect(customize.textContent.trim()).toBe('Customize')
    expect(customize.getAttribute('href')).toBe('/builder?username=tester')
    expect(doc.querySelector('footer a').href).toBe(customize.href)
    expect(doc.querySelector('.brand img').getAttribute('src')).toBe('/assets/mark.svg')
    expect(doc.querySelector('#profile .desk').getAttribute('src')).toBe('/assets/desk.svg')
    expect(doc.querySelector('.website').textContent).toBe('example.org/blog')
    expect(doc.querySelector('.website').href).toBe('https://example.org/blog/')
    expect(doc.querySelector('.social').textContent).toContain('2 followers')
  })
  it('自定义封面替换默认插画，保留无脚本的本地化布局开关', () => {
    const background = 'https://example.org/cover.jpg?x=1&y=2'
    const doc = page(user, { lang: 'zh', background })
    expect(doc.querySelector('.desk')).toBeNull()
    expect(doc.querySelector('.backdrop').getAttribute('src')).toBe(background)
    expect(doc.querySelector('.customize').textContent.trim()).toBe('自定义作品集')
    expect(doc.querySelector('.view-picker legend').textContent).toBe('项目布局')
    const views = [...doc.querySelectorAll('.view-picker input[type=radio][name=view]')]
    expect(views.map((view) => [view.value, view.checked, view.getAttribute('aria-label')])).toEqual([
      ['list', true, '列表'],
      ['grid', false, '网格'],
    ])
    expect(doc.querySelector('#work h2 small').textContent).toBe('1')
    expect(doc.querySelector('.project .project-link').href).toBe(project.url)
  })
  it('中文、隐藏或显示派生仓库、语言图及贡献热力图', () => {
    const data = {
      ...user,
      isHireable: true,
      contributionsCollection: {
        contributionCalendar: { weeks: [{ contributionDays: [{ date: '2026-01-01', contributionCount: 12 }] }] },
      },
    }
    const doc = page(data, { lang: 'zh', includeFork: true, languages: true, heatmap: true })
    expect(doc.documentElement.lang).toBe('zh-CN')
    expect(doc.querySelector('#forks h3').textContent).toContain('fork1')
    expect(doc.querySelector('#about').textContent).toContain('45 展示项目获得的星标')
    expect(doc.querySelector('.available').textContent).toBe('接受工作机会')
    expect(doc.querySelector('.languages b').textContent).toBe('2')
    expect(doc.querySelector('.calendar i').dataset.level).toBe('3')
    expect(doc.querySelector('.calendar i').style.gridRow).toBe('5')
    expect(page(data).querySelector('.calendar,.languages')).toBeNull()
  })
  it('置顶 Fork 先于普通原创项目展示且不重复计入星标', () => {
    const doc = page(
      { ...user, repositories: { nodes: [{ ...fork, isPinned: true }, project] } },
      { includeFork: true },
    )
    expect(doc.querySelector('[data-portfolio] section').id).toBe('pinned')
    expect(doc.querySelector('#pinned .pin').textContent).toBe('Fork')
    expect(doc.querySelectorAll('.project')).toHaveLength(2)
    expect(doc.querySelector('#forks')).toBeNull()
    expect(doc.querySelector('#about').textContent).toContain('45 stars')
  })
  it('简介、项目名和描述作为纯文本渲染，语言颜色非法时回退', () => {
    const text = '<strong>"<&</strong>'
    const doc = page({
      ...user,
      bio: text,
      repositories: {
        nodes: [{ ...project, name: text, description: text, primaryLanguage: { name: 'X', color: 'invalid' } }],
      },
    })
    expect(doc.querySelector('.bio').textContent).toBe(text)
    expect(doc.querySelector('h3').textContent).toContain(text)
    expect(doc.querySelector('.project p').textContent).toBe(text)
    expect(doc.querySelector('.project strong,.bio strong')).toBeNull()
    expect(doc.querySelector('.language i').getAttribute('style')).toContain('#8b8b8b')
  })
  it('支持默认网格布局、社交账号、演示链接与按更新排序日期', () => {
    const doc = page(
      {
        ...user,
        socialAccounts: {
          nodes: [
            { provider: 'TWITTER', displayName: '@tester', url: 'https://x.com/tester' },
            { provider: 'GENERIC', displayName: 'Dup', url: 'https://example.org/' },
            { provider: 'GENERIC', displayName: 'Bad', url: 'javascript:alert(1)' },
          ],
        },
        repositories: {
          nodes: [
            {
              ...project,
              homepageUrl: 'https://demo.example.org',
              updatedAt: '2026-04-02T12:00:00Z',
            },
          ],
        },
      },
      { layout: 'grid', sort: 'updated', lang: 'zh' },
    )
    expect(doc.querySelector('.view-picker input[value="grid"]').checked).toBe(true)
    expect(doc.querySelector('.view-picker input[value="list"]').checked).toBe(false)
    const socials = [...doc.querySelectorAll('.social-link')]
    expect(socials).toHaveLength(1)
    expect(socials[0].href).toBe('https://x.com/tester')
    expect(socials[0].textContent).toContain('@tester')
    expect(doc.querySelector('.project .demo').href).toBe('https://demo.example.org/')
    expect(doc.querySelector('.project .updated').textContent).toBe('2026-04-02')
  })
})
