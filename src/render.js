const fs = require('node:fs')
const path = require('node:path')
const hbs = require('handlebars').create()
const { kFormatter, sanitizeUrl } = require('./utils')
const { themes } = require('./themes')

const templates = path.join(__dirname, 'templates')
const compile = (name) => hbs.compile(fs.readFileSync(path.join(templates, name + '.hbs'), 'utf8'))
for (const name of ['repository', 'profile', 'activity']) hbs.registerPartial(name, compile(name))
const layout = compile('layout')
const labels = {
  en: {
    title: 'GitHub Portfolio',
    work: 'Projects',
    forks: 'Forks',
    fork: 'Fork',
    pinned: 'Pinned',
    empty: 'No projects match these filters.',
    followers: 'followers',
    following: 'following',
    stars: 'stars on displayed projects',
    commits: 'commits in the past year',
    available: 'Available for hire',
    languages: 'Primary languages',
    activity: 'Contributions over the past year',
    less: 'Less',
    more: 'More',
    starCount: 'Stars',
    forkCount: 'Forks',
    builder: 'Customize',
    layout: 'Project layout',
    list: 'List',
    grid: 'Grid',
    demo: 'Demo',
    updated: 'Updated',
    top: 'Back to top',
    profile: 'Profile',
  },
  zh: {
    title: 'GitHub 作品集',
    work: '项目',
    forks: '派生仓库',
    fork: '派生仓库',
    pinned: '已置顶',
    empty: '没有符合筛选条件的项目。',
    followers: '关注者',
    following: '正在关注',
    stars: '展示项目获得的星标',
    commits: '近一年提交',
    available: '接受工作机会',
    languages: '项目主要语言',
    activity: '近一年贡献记录',
    less: '少',
    more: '多',
    starCount: '星标',
    forkCount: '派生数',
    builder: '自定义作品集',
    layout: '项目布局',
    list: '列表',
    grid: '网格',
    demo: '演示',
    updated: '更新于',
    top: '回到顶部',
    profile: '个人资料',
  },
}

function formatDate(iso) {
  if (typeof iso !== 'string') return ''
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

function project(repo, sort) {
  const language = repo.primaryLanguage
  const url = sanitizeUrl(repo.url)
  const homepage = sanitizeUrl(repo.homepageUrl)
  return {
    name: repo.name,
    description: repo.description,
    url,
    homepage: homepage && homepage !== url ? homepage : '',
    updated: sort === 'updated' ? formatDate(repo.updatedAt) : '',
    isPinned: repo.isPinned,
    isFork: repo.isFork,
    language: language?.name,
    color: /^#[0-9a-f]{6}$/i.test(language?.color) ? language.color : '#8b8b8b',
    stars: kFormatter(repo.stargazers?.totalCount || 0),
    forks: kFormatter(repo.forkCount || 0),
  }
}

function socialLinks(accounts, website) {
  const seen = new Set(website ? [website.replace(/\/$/, '').toLowerCase()] : [])
  const result = []
  for (const account of accounts || []) {
    const url = sanitizeUrl(account?.url)
    if (!url) continue
    const normalized = url.replace(/\/$/, '').toLowerCase()
    if (seen.has(normalized)) continue
    seen.add(normalized)
    const label = account.displayName?.trim() || account.provider?.toLowerCase() || ''
    if (label) result.push({ label, url })
  }
  return result
}

function languageBreakdown(repos) {
  const counts = new Map()
  for (const { language, color } of repos) {
    if (!language) continue
    if (!counts.has(language)) counts.set(language, { language, color, count: 0 })
    counts.get(language).count++
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)
}

function activity(weeks) {
  return weeks.map(({ contributionDays }) =>
    contributionDays.map(({ date, contributionCount }) => ({
      date,
      count: contributionCount,
      day: new Date(date).getUTCDay() + 1,
      level: [1, 4, 8, 16].filter((min) => contributionCount >= min).length,
    })),
  )
}

function renderInfo(user, options = {}) {
  const t = labels[options.lang === 'zh' ? 'zh' : 'en']
  const nodes = (user.repositories?.nodes || []).filter(
    (repo) => repo && (!repo.isFork || options.includeFork === true),
  )
  const repos = nodes.map((repo) => project(repo, options.sort))
  const theme = themes.has(options.theme) ? options.theme : 'auto'
  const name = user.name || user.login
  const website = sanitizeUrl(user.websiteUrl)
  return layout({
    t,
    lang: options.lang === 'zh' ? 'zh-CN' : 'en',
    theme,
    themeCss: themes.get(theme),
    isGrid: options.layout === 'grid',
    title: name + ' — ' + t.title,
    description: user.bio?.slice(0, 160) || name + ' · ' + t.title,
    user,
    url: sanitizeUrl(user.url),
    avatar: sanitizeUrl(user.avatarUrl),
    website,
    websiteLabel: website.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
    socials: socialLinks(user.socialAccounts?.nodes, website),
    background: options.background,
    builderUrl: options.builderUrl || '/builder?username=' + encodeURIComponent(user.login),
    followers: kFormatter(user.followers?.totalCount || 0),
    following: kFormatter(user.following?.totalCount || 0),
    stars: kFormatter(nodes.reduce((sum, repo) => sum + (repo.stargazers?.totalCount || 0), 0)),
    commits: kFormatter(user.totalCommits || 0),
    groups: [
      { id: 'pinned', title: t.pinned, projects: repos.filter((repo) => repo.isPinned) },
      { id: 'work', title: t.work, projects: repos.filter((repo) => !repo.isPinned && !repo.isFork) },
      { id: 'forks', title: t.forks, projects: repos.filter((repo) => !repo.isPinned && repo.isFork) },
    ].filter((group) => group.projects.length),
    languages: options.languages ? languageBreakdown(repos) : [],
    weeks: options.heatmap ? activity(user.contributionsCollection?.contributionCalendar?.weeks || []) : [],
  })
}

module.exports = renderInfo
