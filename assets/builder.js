;(() => {
  const messages = {
    zh: {
      title: '作品集配置 · Gitfolio',
      interfaceLanguage: '界面语言',
      heading: '自定义作品集',
      jumpToPreview: '查看预览',
      username: 'GitHub 用户名',
      theme: '主题',
      auto: '自动',
      light: '浅色',
      dark: '深色',
      ocean: '海洋',
      forest: '森林',
      portfolioLanguage: '作品集语言',
      layout: '默认布局',
      layoutList: '列表',
      layoutGrid: '网格',
      reset: '重置',
      english: '英文',
      chinese: '中文',
      projects: '项目和统计',
      repoNum: '仓库数量',
      sort: '排序方式',
      sortStars: '星标最多',
      sortUpdated: '最近更新',
      includeFork: '显示 Fork 仓库',
      pinned: '置顶项目优先',
      heatmap: '显示贡献热力图',
      languages: '显示语言统计',
      starsNote: '只统计已展示项目的星标。',
      advanced: '高级设置',
      include: '仅包含以下仓库',
      exclude: '排除以下仓库',
      filtersNote: '填写仓库名，用英文逗号分隔，每项最多 20 个。排除规则优先。',
      background: '封面图地址',
      backgroundNote: '使用公开的 HTTPS 图片替换个人资料旁的插画。',
      cache: '缓存时间（秒）',
      cacheNote: '选填，范围为 1800 到 86400。',
      preview: '实时预览',
      open: '打开作品集',
      copy: '复制链接',
      copyMarkdown: '复制 Markdown',
      linkLabel: '作品集链接',
      viewport: '预览尺寸',
      desktop: '桌面预览',
      mobile: '移动预览',
      frameTitle: '作品集预览',
      retry: '重试',
      loading: '正在加载预览…',
      ready: '预览已同步',
      error: '预览加载失败。请确认用户名存在，或稍后重试。',
      waiting: '等待有效设置',
      invalid: '请修正配置中的错误，预览和链接会随之更新。',
      invalidUsername: '请输入 1 至 39 个字母、数字或单个连字符，以字母或数字开头和结尾。',
      invalidRepoNum: '请输入 1 至 100 之间的整数。',
      invalidRepoList: '请输入最多 20 个有效仓库名，用英文逗号分隔。',
      invalidBackground: '请输入不含用户名、密码且不超过 1024 个字符的 HTTPS 地址。',
      invalidCache: '请输入 1800 至 86400 之间的整数，或留空。',
      copied: '链接已复制。',
      markdownCopied: 'Markdown 徽章代码已复制。',
      copyFallback: '链接已选中，请手动复制。',
    },
    en: {
      title: 'Portfolio builder · Gitfolio',
      interfaceLanguage: 'Interface language',
      heading: 'Your portfolio',
      jumpToPreview: 'Jump to preview',
      username: 'GitHub username',
      theme: 'Theme',
      auto: 'System',
      light: 'Light',
      dark: 'Dark',
      ocean: 'Ocean',
      forest: 'Forest',
      portfolioLanguage: 'Portfolio language',
      layout: 'Default layout',
      layoutList: 'List',
      layoutGrid: 'Grid',
      reset: 'Reset',
      english: 'English',
      chinese: 'Chinese',
      projects: 'Projects and stats',
      repoNum: 'Repository count',
      sort: 'Sort by',
      sortStars: 'Most stars',
      sortUpdated: 'Recently updated',
      includeFork: 'Show forked repositories',
      pinned: 'Prioritize pinned projects',
      heatmap: 'Show contribution heatmap',
      languages: 'Show language stats',
      starsNote: 'Only visible projects count toward total stars.',
      advanced: 'Advanced settings',
      include: 'Include only these repositories',
      exclude: 'Exclude these repositories',
      filtersNote: 'Enter up to 20 repository names per field, separated by commas. Exclusions take precedence.',
      background: 'Cover image URL',
      backgroundNote: 'Use a public HTTPS image in place of the illustration by your profile.',
      cache: 'Cache duration (seconds)',
      cacheNote: 'Optional. Enter a value from 1800 to 86400.',
      preview: 'Live preview',
      open: 'Open portfolio',
      copy: 'Copy link',
      copyMarkdown: 'Copy Markdown',
      linkLabel: 'Portfolio link',
      viewport: 'Preview viewport',
      desktop: 'Desktop preview',
      mobile: 'Mobile preview',
      frameTitle: 'Portfolio preview',
      retry: 'Retry',
      loading: 'Loading preview…',
      ready: 'Preview is up to date',
      error: 'The preview could not load. Check that the username exists, or retry in a moment.',
      waiting: 'Waiting for valid settings',
      invalid: 'Fix the highlighted settings to update the preview and link.',
      invalidUsername: 'Enter 1–39 letters, numbers or single hyphens. Start and end with a letter or number.',
      invalidRepoNum: 'Enter a whole number from 1 to 100.',
      invalidRepoList: 'Enter up to 20 valid repository names, separated by commas.',
      invalidBackground: 'Enter an HTTPS URL up to 1024 characters with no username or password.',
      invalidCache: 'Enter a whole number from 1800 to 86400, or leave this field blank.',
      copied: 'Link copied.',
      markdownCopied: 'Markdown badge copied.',
      copyFallback: 'The link is selected and ready to copy manually.',
    },
  }

  const defaults = { theme: 'auto', lang: 'en', layout: 'list', repoNum: '30', sort: 'stars' }
  const toggles = ['includeFork', 'pinned', 'heatmap', 'languages']
  const validUsername = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i
  const validRepoName = /^(?!\.{1,2}$)[a-z\d_.-]{1,100}$/i
  const previewDelay = 350
  const previewTimeout = 15000
  const minimumDesktopWidth = 1050
  const query = (selector) => document.querySelector(selector)
  const form = query('#builder-form')
  const fields = form.elements
  const frame = query('#portfolio-preview')
  const stage = query('#preview-stage')
  const link = query('#generated-link')
  const openButton = query('#open-link')
  const copyButton = query('#copy-link')
  const copyMarkdownButton = query('#copy-markdown')
  const resetButton = query('#reset-form')
  const retryButton = query('#retry-preview')
  const notice = query('#preview-notice')
  const status = query('#preview-status')
  const dot = query('#status-dot')
  const desktop = query('#desktop-preview')
  const mobile = query('#mobile-preview')
  const smallScreen = window.matchMedia?.('(max-width: 800px)')

  let locale = 'zh'
  let currentUrl = ''
  let frameUrl = ''
  let frameState = 'loading'
  let noticeKey = ''
  let errors = {}
  let refreshTimer
  let timeoutTimer
  let noticeTimer
  let viewportChosen = false

  function isInteger(field, min, max) {
    return /^\d+$/.test(field.value) && Number(field.value) >= min && Number(field.value) <= max
  }

  function validateBackground(raw) {
    if (raw.length > 1024 || !/^https:\/\/[^/?#\\]/i.test(raw) || /[\s\\]/.test(raw)) return false
    try {
      const parsed = new URL(raw)
      const authority = raw.slice('https://'.length).split(/[/?#]/)[0]
      return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !authority.includes('@')
    } catch {
      return false
    }
  }

  function buildUrl() {
    const username = fields.username.value.trim()
    const invalid = {}

    if (!validUsername.test(username)) invalid.username = 'invalidUsername'
    if (!isInteger(fields.repoNum, 1, 100)) invalid.repoNum = 'invalidRepoNum'
    if (
      fields.cache_seconds.validity.badInput ||
      (fields.cache_seconds.value && !isInteger(fields.cache_seconds, 1800, 86400))
    ) {
      invalid.cache_seconds = 'invalidCache'
    }

    const repoLists = {}
    for (const name of ['include', 'exclude']) {
      const text = fields[name].value.trim()
      if (!text) continue
      const items = text.split(/[,，]/).map((item) => item.trim())
      if (items.length > 20 || items.some((item) => !validRepoName.test(item))) {
        invalid[name] = 'invalidRepoList'
      } else {
        repoLists[name] = items.join(',')
      }
    }

    const background = fields.background.value.trim()
    if (background && !validateBackground(background)) invalid.background = 'invalidBackground'

    errors = invalid
    if (Object.keys(invalid).length) return ''

    const url = new URL('/u/' + encodeURIComponent(username), window.location.origin)
    for (const [name, defaultValue] of Object.entries(defaults)) {
      const value = name === 'repoNum' ? String(Number(fields[name].value)) : fields[name].value
      if (value !== defaultValue) url.searchParams.set(name, value)
    }
    for (const name of toggles) {
      if (fields[name].checked) url.searchParams.set(name, 'true')
    }
    for (const [name, value] of Object.entries(repoLists)) {
      url.searchParams.set(name, value)
    }
    if (background) url.searchParams.set('background', background)
    if (fields.cache_seconds.value) url.searchParams.set('cache_seconds', String(Number(fields.cache_seconds.value)))

    return url.href
  }

  function renderFeedback() {
    const copy = messages[locale]
    for (const name of ['username', 'repoNum', 'include', 'exclude', 'background', 'cache_seconds']) {
      const message = query('#' + name + '-error')
      const error = errors[name]
      if (error) fields[name].setAttribute('aria-invalid', 'true')
      else fields[name].removeAttribute('aria-invalid')
      message.textContent = error ? copy[error] : ''
      message.hidden = !error
    }

    const state = !currentUrl ? 'waiting' : currentUrl !== frameUrl ? 'loading' : frameState
    dot.dataset.state = state
    if (status.textContent !== copy[state]) status.textContent = copy[state]
    retryButton.hidden = state !== 'error'
    notice.hidden = !noticeKey
    notice.textContent = noticeKey ? copy[noticeKey] : ''
    notice.dataset.type =
      noticeKey === 'copied' || noticeKey === 'markdownCopied' || noticeKey === 'copyFallback' ? 'success' : 'error'
  }

  function updateLink() {
    const valid = Boolean(currentUrl)
    link.value = currentUrl
    link.placeholder = valid ? '' : '—'
    copyButton.disabled = !valid
    if (copyMarkdownButton) copyMarkdownButton.disabled = !valid
    if (valid) {
      openButton.href = currentUrl
      openButton.removeAttribute('aria-disabled')
    } else {
      openButton.removeAttribute('href')
      openButton.setAttribute('aria-disabled', 'true')
    }
  }

  function setPreviewState(state) {
    frameState = state
    renderFeedback()
  }

  function loadPreview(force = false) {
    if (!currentUrl || (frameUrl === currentUrl && !force)) return
    frameUrl = currentUrl
    clearTimeout(timeoutTimer)
    setPreviewState('loading')
    timeoutTimer = setTimeout(() => setPreviewState('error'), previewTimeout)
    frame.src = frameUrl
  }

  function updatePreview(immediate = false) {
    const nextUrl = buildUrl()
    if (nextUrl !== currentUrl) clearTimeout(noticeTimer)
    if (!nextUrl || nextUrl !== currentUrl || noticeKey === 'invalid') noticeKey = nextUrl ? '' : 'invalid'
    currentUrl = nextUrl
    updateLink()
    renderFeedback()
    clearTimeout(refreshTimer)
    if (immediate) loadPreview()
    else if (currentUrl) refreshTimer = setTimeout(loadPreview, previewDelay)
  }

  function applyLocale(nextLocale) {
    locale = nextLocale
    const copy = messages[locale]
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : locale
    document.title = copy.title
    document.querySelectorAll('[data-i18n]').forEach((element) => {
      element.textContent = copy[element.dataset.i18n]
    })
    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      element.setAttribute('aria-label', copy[element.dataset.i18nAria])
    })
    document.querySelectorAll('[data-i18n-title]').forEach((element) => {
      element.title = copy[element.dataset.i18nTitle]
    })
    document.querySelectorAll('[data-locale]').forEach((element) => {
      element.setAttribute('aria-pressed', String(element.dataset.locale === locale))
    })
    renderFeedback()
  }

  function sizeDesktopPreview() {
    if (stage.classList.contains('is-mobile') || !stage.clientWidth) return
    // 保留作品集的桌面断点，宽度不足时等比缩放整个预览。
    const width = Math.max(minimumDesktopWidth, stage.clientWidth)
    const scale = stage.clientWidth / width
    stage.style.setProperty('--preview-width', width + 'px')
    stage.style.setProperty('--preview-height', stage.clientHeight / scale + 'px')
    stage.style.setProperty('--preview-scale', scale)
  }

  function setMobile(isMobile) {
    mobile.setAttribute('aria-pressed', String(isMobile))
    desktop.setAttribute('aria-pressed', String(!isMobile))
    stage.classList.toggle('is-mobile', isMobile)
    sizeDesktopPreview()
  }

  form.addEventListener('input', () => updatePreview())
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    updatePreview(true)
  })

  frame.addEventListener('load', () => {
    if (!frameUrl) return
    // iframe 的 load 事件也可能来自错误页，需再检查同源文档。
    let state = 'error'
    try {
      const previewDocument = frame.contentDocument
      if (previewDocument?.URL === 'about:blank' || (previewDocument && previewDocument.URL !== frameUrl)) return
      if (previewDocument?.querySelector('[data-portfolio]')) state = 'ready'
    } catch {
      state = 'error'
    }
    clearTimeout(timeoutTimer)
    setPreviewState(state)
  })

  retryButton.addEventListener('click', () => loadPreview(true))
  for (const button of [desktop, mobile]) {
    button.addEventListener('click', () => {
      viewportChosen = true
      setMobile(button === mobile)
    })
  }
  smallScreen?.addEventListener('change', ({ matches }) => {
    if (!viewportChosen) setMobile(matches)
  })
  if (window.ResizeObserver) new window.ResizeObserver(sizeDesktopPreview).observe(stage)
  setMobile(smallScreen?.matches ?? false)
  document.querySelectorAll('[data-locale]').forEach((element) => {
    element.addEventListener('click', () => {
      const nextLocale = element.dataset.locale
      try {
        window.localStorage?.setItem('gitfolio:locale', nextLocale)
      } catch {
        // 隐私模式或禁用存储时忽略
      }
      applyLocale(nextLocale)
    })
  })

  async function copyText(text, successKey) {
    const copyUrl = currentUrl
    if (!copyUrl) return
    let feedback = successKey
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      if (copyUrl !== currentUrl) return
      link.focus()
      link.select()
      feedback = 'copyFallback'
    }
    if (copyUrl !== currentUrl) return
    noticeKey = feedback
    clearTimeout(noticeTimer)
    renderFeedback()
    noticeTimer = setTimeout(() => {
      noticeKey = ''
      renderFeedback()
    }, 4000)
  }

  copyButton.addEventListener('click', () => copyText(currentUrl, 'copied'))
  copyMarkdownButton?.addEventListener('click', () => {
    if (!currentUrl) return
    const badge = `[![Gitfolio](https://img.shields.io/badge/Gitfolio-Portfolio-276449?style=flat-square)](${currentUrl})`
    copyText(badge, 'markdownCopied')
  })

  resetButton?.addEventListener('click', () => {
    const savedUsername = fields.username.value
    form.reset()
    fields.username.value = savedUsername
    query('.advanced').open = false
    updatePreview(true)
  })

  const initial = new URLSearchParams(window.location.search)
  const advanced = ['include', 'exclude', 'background', 'cache_seconds']
  for (const name of ['username', 'repoNum', ...advanced]) {
    if (initial.has(name)) fields[name].value = initial.get(name)
  }
  query('.advanced').open = advanced.some((name) => initial.get(name))
  const selectedTheme = Array.from(fields.theme).find((radio) => radio.value === initial.get('theme'))
  if (selectedTheme) selectedTheme.checked = true
  for (const name of ['lang', 'layout', 'sort']) {
    const value = initial.get(name)
    if (Array.from(fields[name].options).some((option) => option.value === value)) fields[name].value = value
  }
  for (const name of toggles) fields[name].checked = initial.get(name) === 'true'
  let storedLocale
  try {
    storedLocale = window.localStorage?.getItem('gitfolio:locale')
  } catch {
    storedLocale = null
  }
  const paramLang = initial.get('lang')
  const initialLocale =
    paramLang === 'en' || paramLang === 'zh'
      ? paramLang
      : storedLocale === 'en' || storedLocale === 'zh'
        ? storedLocale
        : 'zh'
  if (initialLocale !== locale) applyLocale(initialLocale)
  updatePreview(true)
})()
