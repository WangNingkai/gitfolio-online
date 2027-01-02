const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { JSDOM } = require('jsdom')

const assets = join(__dirname, '../assets')
const html = readFileSync(join(assets, 'builder.html'), 'utf8')
const script = readFileSync(join(assets, 'builder.js'), 'utf8')
const origin = 'https://gitfolio.test'

describe('作品集配置工作台', () => {
  let dom
  let document

  function start(search = '', smallScreen = false) {
    dom = new JSDOM(html, { url: origin + '/builder' + search, runScripts: 'outside-only' })
    document = dom.window.document
    dom.window.setTimeout = setTimeout
    dom.window.clearTimeout = clearTimeout
    dom.window.matchMedia = () => ({ matches: smallScreen, addEventListener: jest.fn() })
    Object.defineProperties(element('preview-stage'), {
      clientWidth: { value: 735 },
      clientHeight: { value: 490 },
    })
    dom.window.eval(script)
  }

  function element(id) {
    return document.getElementById(id)
  }

  function setField(name, value) {
    if (name === 'theme') {
      document.querySelector(`[name="theme"][value="${value}"]`).click()
      return
    }
    const field = document.querySelector('[name="' + name + '"]')
    if (field.type === 'checkbox') field.checked = value
    else field.value = value
    field.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  }

  function frameLoaded(title) {
    const frame = element('portfolio-preview')
    Object.defineProperty(frame, 'contentDocument', {
      configurable: true,
      value: {
        URL: frame.src,
        title,
        querySelector: (selector) => (title === 'GitHub Portfolio' && selector === '[data-portfolio]' ? {} : null),
      },
    })
    frame.dispatchEvent(new dom.window.Event('load'))
  }

  beforeEach(() => jest.useFakeTimers())

  afterEach(() => {
    dom?.window.close()
    jest.useRealTimers()
  })

  it('默认以示例账号预览并省略默认配置', () => {
    start()

    expect(document.documentElement.lang).toBe('zh-CN')
    expect(element('username').value).toBe('wangningkai')
    expect(document.querySelector('.advanced').open).toBe(false)
    expect(element('generated-link').value).toBe(origin + '/u/wangningkai')
    expect(element('portfolio-preview').src).toBe(element('generated-link').value)
    expect(element('open-link').href).toBe(element('generated-link').value)
  })

  it('六个主题可直接点选，恢复自动主题时清除链接中的主题参数', () => {
    start('?username=octocat&lang=zh')
    for (const theme of ['light', 'dark', 'dracula', 'ocean', 'forest', 'auto']) {
      const radio = document.querySelector(`input[name="theme"][value="${theme}"]`)
      radio.closest('label').click()
      expect(radio.checked).toBe(true)
      const url = new URL(element('generated-link').value)
      expect(url.searchParams.get('theme')).toBe(theme === 'auto' ? null : theme)
      expect(url.searchParams.get('lang')).toBe('zh')
    }
  })

  it('读取初始账号，序列化所有配置并对 iframe 刷新防抖', () => {
    start('?username=octo-cat')

    const configuration = {
      theme: 'ocean',
      lang: 'zh',
      includeFork: true,
      pinned: true,
      heatmap: true,
      languages: true,
      repoNum: '61',
      sort: 'updated',
      include: 'demo.one， demo_two',
      exclude: 'demo-two',
      background: 'https://example.test/a.jpg?x=one&y=two#img',
      cache_seconds: '3600',
    }

    for (const [name, value] of Object.entries(configuration)) setField(name, value)

    const result = new URL(element('generated-link').value)
    expect(result.origin).toBe(origin)
    expect(result.pathname).toBe('/u/octo-cat')
    expect(Object.fromEntries(result.searchParams)).toEqual({
      ...configuration,
      includeFork: 'true',
      pinned: 'true',
      heatmap: 'true',
      languages: 'true',
      include: 'demo.one,demo_two',
    })
    expect(element('portfolio-preview').src).toBe(origin + '/u/octo-cat')

    jest.advanceTimersByTime(349)
    expect(element('portfolio-preview').src).toBe(origin + '/u/octo-cat')

    jest.advanceTimersByTime(1)
    expect(element('portfolio-preview').src).toBe(result.href)
  })

  it('从自定义链接回填全部字段，并还原作品集地址', () => {
    const config = {
      theme: 'dracula',
      lang: 'zh',
      repoNum: '42',
      sort: 'updated',
      includeFork: 'true',
      pinned: 'true',
      heatmap: 'true',
      languages: 'true',
      include: 'Demo-One,Demo_Two',
      exclude: 'archive',
      background: 'https://example.org/bg.jpg?x=1&y=2#img',
      cache_seconds: '3600',
    }
    start('?' + new URLSearchParams({ username: 'Octo-Cat', ...config, redirect: 'https://example.org' }))
    expect(document.querySelector('.advanced').open).toBe(true)

    for (const [name, value] of Object.entries(config)) {
      const field = document.querySelector(`[name="${name}"]`)
      if (field.type === 'radio') expect(document.querySelector('[name="theme"]:checked').value).toBe(value)
      else if (field.type === 'checkbox') expect(field.checked).toBe(true)
      else expect(field.value).toBe(value)
    }
    const url = origin + '/u/Octo-Cat?' + new URLSearchParams(config)
    expect(element('generated-link').value).toBe(url)
    expect(element('open-link').href).toBe(url)
    expect(element('portfolio-preview').src).toBe(url)
  })

  it('回填时跳过未知枚举值，开关仅接受 true', () => {
    start('?theme=custom&lang=custom&sort=custom&includeFork=1&heatmap=false')

    expect(document.querySelector('[name="theme"]:checked').value).toBe('auto')
    expect(element('lang').value).toBe('en')
    expect(element('sort').value).toBe('stars')
    expect(element('generated-link').value).toBe(origin + '/u/wangningkai')
  })

  it('同样校验从链接回填的项目数量和背景地址', () => {
    start('?repoNum=101&background=javascript%3Aalert%281%29')

    expect(document.querySelector('.advanced').open).toBe(true)
    expect(element('repoNum').getAttribute('aria-invalid')).toBe('true')
    expect(element('background').getAttribute('aria-invalid')).toBe('true')
    expect(element('generated-link').value).toBe('')
    expect(element('portfolio-preview').hasAttribute('src')).toBe(false)
  })

  it('阻止无效用户名进入链接和 iframe，恢复后才更新', () => {
    start('?username=%3Cscript%3E')

    expect(element('username').getAttribute('aria-invalid')).toBe('true')
    expect(element('generated-link').value).toBe('')
    expect(element('portfolio-preview').hasAttribute('src')).toBe(false)
    expect(element('copy-link').disabled).toBe(true)
    expect(element('open-link').hasAttribute('href')).toBe(false)

    setField('username', 'Valid-user')
    expect(element('username').hasAttribute('aria-invalid')).toBe(false)
    expect(element('copy-link').disabled).toBe(false)
    jest.advanceTimersByTime(350)
    expect(element('portfolio-preview').src).toBe(origin + '/u/Valid-user')
  })

  it.each([
    ['include', Array(21).fill('repo').join(',')],
    ['exclude', 'owner/repo'],
    ['exclude', 'repo,,archive'],
    ['repoNum', '1e2'],
    ['repoNum', '101'],
    ['cache_seconds', '1799'],
    ['background', 'javascript:alert(1)'],
    ['background', 'http://example.test/image.png'],
    ['background', 'https://user:pass@example.test/image.png'],
    ['background', 'https://@example.test/image.png'],
    ['background', 'https://example.test/' + 'x'.repeat(1024)],
  ])('无效的 %s 配置会清空链接并保留上次预览', (name, value) => {
    start()
    setField(name, value)

    expect(element(name).getAttribute('aria-invalid')).toBe('true')
    expect(element(name + '-error').hidden).toBe(false)
    expect(element('generated-link').value).toBe('')
    expect(element('portfolio-preview').src).toBe(origin + '/u/wangningkai')
  })

  it('切换界面语言及手机预览尺寸时保留作品集链接', () => {
    start()
    const frameUrl = element('portfolio-preview').src

    document.querySelector('[data-locale=en]').click()
    element('mobile-preview').click()

    expect(document.documentElement.lang).toBe('en')
    expect(element('copy-link').textContent).toContain('Copy link')
    expect(element('desktop-preview').getAttribute('aria-pressed')).toBe('false')
    expect(element('mobile-preview').getAttribute('aria-pressed')).toBe('true')
    expect(element('preview-stage').classList.contains('is-mobile')).toBe(true)
    expect(element('portfolio-preview').src).toBe(frameUrl)
    expect(element('generated-link').value).toBe(frameUrl)
  })

  it('窄屏默认显示手机预览，切换桌面时保留桌面渲染宽度', () => {
    start('', true)
    expect(element('mobile-preview').getAttribute('aria-pressed')).toBe('true')
    expect(element('preview-stage').classList.contains('is-mobile')).toBe(true)

    element('desktop-preview').click()
    const stage = element('preview-stage')
    expect(stage.classList.contains('is-mobile')).toBe(false)
    expect(stage.style.getPropertyValue('--preview-width')).toBe('1050px')
    expect(Number.parseFloat(stage.style.getPropertyValue('--preview-height'))).toBeCloseTo(700)
    expect(stage.style.getPropertyValue('--preview-scale')).toBe('0.7')
  })

  it('报告 iframe 返回的错误并提供重试，成功加载后更新状态', () => {
    start()
    frameLoaded('Error')

    expect(element('preview-status').textContent).toContain('预览加载失败')
    expect(element('retry-preview').hidden).toBe(false)

    element('retry-preview').click()
    expect(element('preview-status').textContent).toContain('正在加载')

    frameLoaded('GitHub Portfolio')
    expect(element('preview-status').textContent).toBe('预览已同步')
    expect(element('retry-preview').hidden).toBe(true)
  })

  it('代理错误页即使能正常加载也不表示作品集渲染成功', () => {
    start()
    frameLoaded('502 Bad Gateway')
    expect(element('preview-status').textContent).toContain('预览加载失败')
    expect(element('retry-preview').hidden).toBe(false)
  })

  it('预览超时后提供重试', () => {
    start()
    jest.advanceTimersByTime(15000)
    expect(element('retry-preview').hidden).toBe(false)
  })

  it('将完整链接写入剪贴板并显示复制结果', async () => {
    start()
    const writeText = jest.fn(() => dom.window.Promise.resolve())
    Object.defineProperty(dom.window.navigator, 'clipboard', { value: { writeText } })

    element('copy-link').click()
    await Promise.resolve()

    expect(writeText).toHaveBeenCalledWith(origin + '/u/wangningkai')
    expect(element('preview-notice').textContent).toBe('链接已复制。')
  })

  it('剪贴板权限不可用时选中地址以便手动复制', async () => {
    start()
    const writeText = jest.fn(() => dom.window.Promise.reject(new Error('Clipboard unavailable')))
    Object.defineProperty(dom.window.navigator, 'clipboard', { value: { writeText } })

    element('copy-link').click()
    await Promise.resolve()

    const link = element('generated-link')
    expect(document.activeElement.id).toBe('generated-link')
    expect(link.selectionStart).toBe(0)
    expect(link.selectionEnd).toBe(link.value.length)
    expect(element('preview-notice').textContent).toContain('请手动复制')
  })

  it('支持默认布局参数、重置表单、复制 Markdown 及语言联动', async () => {
    start('?username=octocat&lang=en&layout=grid&theme=ocean')

    expect(document.documentElement.lang).toBe('en')
    expect(element('layout').value).toBe('grid')
    expect(new URL(element('generated-link').value).searchParams.get('layout')).toBe('grid')

    const writeText = jest.fn(() => dom.window.Promise.resolve())
    Object.defineProperty(dom.window.navigator, 'clipboard', { value: { writeText } })
    element('copy-markdown').click()
    await Promise.resolve()
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('[![Gitfolio]'))
    expect(element('preview-notice').textContent).toBe('Markdown badge copied.')

    element('reset-form').click()
    expect(element('username').value).toBe('octocat')
    expect(element('layout').value).toBe('list')
    expect(document.querySelector('[name="theme"]:checked').value).toBe('auto')
    expect(element('generated-link').value).toBe(origin + '/u/octocat')
  })
})
