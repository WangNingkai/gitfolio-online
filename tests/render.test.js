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
    expect(doc.querySelector('#about').textContent).toContain('0 commits')
    expect(doc.body.textContent).not.toMatch(/undefined|null|NaN/)
    expect(doc.querySelector('.available')).toBeNull()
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
})
