const { request } = require('./utils')
const retryer = require('./retryer')

const MAX_REPOSITORIES_PER_PAGE = 100
const MAX_PAGINATION_PAGES = 5
const pendingRequests = new Map()

const repoFragment = `
fragment RepoInfo on Repository {
  name
  description
  url
  homepageUrl
  isFork
  updatedAt
  primaryLanguage {
    name
    color
  }
  stargazers {
    totalCount
  }
  forkCount
}
`

const repositoryVariables = '$repoNum: Int!, $after: String, $isFork: Boolean, $order: RepositoryOrderField!'
const repositoryConnection = `
repositories(
  first: $repoNum,
  after: $after,
  ownerAffiliations: OWNER,
  privacy: PUBLIC,
  isFork: $isFork,
  orderBy: {direction: DESC, field: $order}
) {
  nodes {
    ...RepoInfo
  }
  pageInfo {
    hasNextPage
    endCursor
  }
}
`

const repositoryPageQuery = `
${repoFragment}
query userRepositoryPage($username: String!, ${repositoryVariables}) {
  user(login: $username) {
    ${repositoryConnection}
  }
}
`

const buildProfileQuery = (lookups, hasIncludeList) => {
  const declarations = Object.keys(lookups).map((alias) => `$${alias}: String!`)
  if (!hasIncludeList) declarations.push(repositoryVariables)

  const variables = ['$username: String!', '$heatmap: Boolean!', '$pinned: Boolean!', ...declarations].join(', ')
  const selections = Object.keys(lookups)
    .map((alias) => `${alias}: repository(name: $${alias}, followRenames: false) { ...OwnedRepoInfo }`)
    .join('\n')

  return `
${repoFragment}
fragment OwnedRepoInfo on Repository {
  ...RepoInfo
  owner {
    login
  }
  visibility
}
query userInfo(${variables}) {
  user(login: $username) {
    name
    login
    avatarUrl
    bio
    websiteUrl
    isHireable
    company
    location
    url
    socialAccounts(first: 5) {
      nodes {
        provider
        displayName
        url
      }
    }
    followers {
      totalCount
    }
    following {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar @include(if: $heatmap) {
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
    pinnedItems(first: 6, types: [REPOSITORY]) @include(if: $pinned) {
      nodes {
        ...OwnedRepoInfo
      }
    }
    ${hasIncludeList ? selections : repositoryConnection}
  }
}
`
}

const requestUser = async (query, variables, lookups = {}) => {
  const response = await retryer(
    (variables, token) => request({ query, variables }, { Authorization: `bearer ${token}` }),
    variables,
  )
  const { data, errors } = response.data

  // 白名单里不存在的仓库会返回局部错误，只忽略这些仓库字段的 NOT_FOUND。
  const error = errors?.find(({ type, path }) => {
    return !(type === 'NOT_FOUND' && path?.length === 2 && path[0] === 'user' && Object.hasOwn(lookups, path[1]))
  })

  if (error) {
    const failure = new Error(error.message || 'Could not fetch user')
    if (error.type === 'NOT_FOUND' && (!error.path || (error.path.length === 1 && error.path[0] === 'user'))) {
      failure.code = 'NOT_FOUND'
    }
    throw failure
  }

  if (data?.user === null) {
    throw Object.assign(new Error('Could not resolve to a User'), { code: 'NOT_FOUND' })
  }
  if (!data?.user) throw new Error('Could not fetch user')
  return data.user
}

const fetchProfile = async (username, repoNum, { includeFork, include, exclude, pinned, sort, heatmap }) => {
  const exclusions = new Set(exclude)
  const hasIncludeList = include.length > 0
  const lookups = {}
  include.forEach((name, index) => {
    if (!exclusions.has(name)) lookups[`repo${index}`] = name
  })

  const repositoryArgs = {
    username,
    repoNum: Math.min(repoNum, MAX_REPOSITORIES_PER_PAGE),
    isFork: includeFork ? null : false,
    order: sort === 'updated' ? 'UPDATED_AT' : 'STARGAZERS',
  }
  const query = buildProfileQuery(lookups, hasIncludeList)
  const variables = { ...(hasIncludeList ? { username, ...lookups } : repositoryArgs), heatmap, pinned }
  const user = await requestUser(query, variables, lookups)

  const { contributionsCollection, pinnedItems, repositories, ...profile } = user
  const isOwnedPublicRepo = (repo) =>
    repo?.visibility === 'PUBLIC' && repo.owner?.login.toLowerCase() === user.login.toLowerCase()

  const pinnedRepos = pinned ? (pinnedItems?.nodes || []).filter(isOwnedPublicRepo) : []
  const pinnedNames = new Set(pinnedRepos.map(({ name }) => name.toLowerCase()))
  const selected = new Map()

  const addRepository = (repo) => {
    if (!repo || (!includeFork && repo.isFork)) return
    const name = repo.name.toLowerCase()
    if (exclusions.has(name) || selected.has(name)) return

    const repository = { ...repo, isPinned: pinnedNames.has(name) }
    delete repository.owner
    delete repository.visibility
    selected.set(name, repository)
  }

  if (hasIncludeList) {
    for (const alias of Object.keys(lookups)) {
      const repo = profile[alias]
      delete profile[alias]
      if (isOwnedPublicRepo(repo)) addRepository(repo)
    }
  } else {
    pinnedRepos.forEach(addRepository)
    repositories.nodes.forEach(addRepository)

    let pageInfo = repositories.pageInfo
    let fetchedPages = 0
    while (selected.size < repoNum && pageInfo?.hasNextPage && fetchedPages < MAX_PAGINATION_PAGES) {
      const after = pageInfo.endCursor
      if (!after) throw new Error('Could not paginate repositories')
      fetchedPages++
      const page = await requestUser(repositoryPageQuery, {
        ...repositoryArgs,
        repoNum: Math.min(MAX_REPOSITORIES_PER_PAGE, repoNum - selected.size + exclusions.size),
        after,
      })
      page.repositories.nodes.forEach(addRepository)
      pageInfo = page.repositories.pageInfo
      if (pageInfo?.hasNextPage && pageInfo.endCursor === after) {
        throw new Error('Could not paginate repositories')
      }
    }
  }

  const nodes = [...selected.values()]
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return Number(b.isPinned) - Number(a.isPinned)
      if (sort === 'updated') return b.updatedAt.localeCompare(a.updatedAt)
      return b.stargazers.totalCount - a.stargazers.totalCount
    })
    .slice(0, repoNum)

  const result = {
    ...profile,
    totalCommits: contributionsCollection.totalCommitContributions,
    repositories: { nodes },
  }
  if (heatmap) result.contributionsCollection = { contributionCalendar: contributionsCollection.contributionCalendar }
  return result
}

const normalizeNames = (names = []) => [...new Set(names.map((name) => name.toLowerCase()))].sort()

const fetchInfo = async (username, repoNum = 30, options = {}) => {
  if (!username) throw new Error('Invalid username')

  const count = Math.trunc(Number(repoNum)) || 30
  const normalized = {
    includeFork: options.includeFork === true,
    include: normalizeNames(options.include),
    exclude: normalizeNames(options.exclude),
    pinned: options.pinned === true,
    sort: options.sort === 'updated' ? 'updated' : 'stars',
    heatmap: options.heatmap === true,
  }
  const key = JSON.stringify([username.toLowerCase(), count, normalized])

  if (!pendingRequests.has(key)) {
    // 同进程的相同请求共享尚未完成的结果，结束后立即移除。
    pendingRequests.set(
      key,
      fetchProfile(username, count, normalized).finally(() => pendingRequests.delete(key)),
    )
  }
  return pendingRequests.get(key)
}

module.exports = fetchInfo
