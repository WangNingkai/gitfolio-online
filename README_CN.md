![](https://cdn.jsdelivr.net/gh/wangningkai/wangningkai/assets/20200726173312.png)

<h1 align="center">Gitfolio Online</h1>

<p align="center">
  <strong>每个 GitHub 用户的个人作品集网站</strong>
</p>

<p align="center">
  <a href="#快速开始">快速开始</a> •
  <a href="#功能特性">功能特性</a> •
  <a href="#个性化配置">个性化配置</a> •
  <a href="#本地开发">本地开发</a> •
  <a href="#部署">部署</a>
</p>

<p align="center">
  <a href="https://gitfolio-online.vercel.app/user/wangningkai">
    <img src="https://cdn.jsdelivr.net/gh/wangningkai/wangningkai/assets/gitfolio-demo.gif" alt="Gitfolio 演示" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://gitfolio-online.vercel.app/user/wangningkai">
    <img src="https://img.shields.io/badge/Live_Demo-在线演示-success.svg?logo=vercel&style=for-the-badge" alt="在线演示">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/languages/top/wangningkai/gitfolio-online.svg?style=flat-square" alt="主要语言">
  <img src="https://img.shields.io/github/last-commit/wangningkai/gitfolio-online.svg?style=flat-square" alt="最后提交">
  <img src="https://img.shields.io/github/license/wangningkai/gitfolio-online.svg?style=flat-square" alt="许可证">
  <img src="https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square" alt="代码风格">
  <img src="https://visitor-badge.laobi.icu/badge?page_id=WangNingkai.gitfolio-online" alt="访问量">
</p>

<p align="center">
  <a href="./README.md">English Version</a>
</p>

---

## 简介

Gitfolio 是一个零配置的个人作品集网站，能够自动获取并展示你的 GitHub 个人资料和仓库。无需编写任何代码，只需使用它，几秒钟内就能向全世界展示你的作品。

非常适合开发者、开源贡献者，以及任何想要一个专业 GitHub 作品集但不想折腾的人。

---

## 快速开始

使用 GitHub 用户名访问 `/u/{username}` 或 `/user/{username}`。首页 `/` 保留默认作品集，`/api?username={username}` 也返回 HTML。

点击作品集右上角的「自定义作品集」（英文界面为 Customize），即可带着当前用户名、主题和筛选条件进入配置页。也可以直接打开 `/builder` 或 `/builder?username=octocat`。调整选项后，可切换桌面和手机预览，点击「复制链接」保存或分享配置。

配置页需要 JavaScript。作品集正文无需 JavaScript，桌面端可在项目标题右侧切换列表和网格，手机端使用单列。布局切换只影响当前视图，不写入分享链接。

```text
/u/octocat
/u/octocat?lang=zh&theme=ocean&pinned=true&sort=updated&repoNum=12
/user/octocat?include=Hello-World,Spoon-Knife&languages=true&heatmap=true
```

## 功能特性

- 使用 GitHub GraphQL、Node.js 和 Handlebars 在服务端生成作品集。默认只需一次 GitHub 请求，同进程、同数据参数的并发访问共用进行中的请求。请求完成或失败后释放，页面缓存交给 CDN。
- 展示用户本人拥有的公开仓库。按星标数或更新时间降序排列，可优先展示符合条件的 GitHub 置顶项目。置顶项目单独排在最前，其余项目按原创和 Fork 分区展示，数量限制在分区前生效。
- 提交数来自 GitHub 近一年的 [totalCommitContributions](https://docs.github.com/en/graphql/reference/users)，不叠加提交搜索结果。贡献热力图显示每天的所有贡献，包含提交以外的活动。颜色分界为每天 1、4、8、16 次贡献。
- 星标只累计实际展示的项目。语言图按仓库的主要语言统计项目数，忽略没有主要语言的仓库。数值与 GitHub 上按代码字节数计算的比例可能不同。
- 页面使用本地样式、系统字体和 SVG 图形。简介及项目描述使用纯文本。头像和自定义背景图由浏览器直接加载。

## 个性化配置

| 参数 | 默认值 | 可选值与说明 |
| --- | --- | --- |
| `theme` | `auto` | 跟随系统，或指定 `light`、`dark`、`dracula`、`ocean`、`forest`。未知值回退到 `auto` |
| `lang` | `en` | `zh` 中文或 `en` 英文，独立于配置页界面语言 |
| `repoNum` | `30` | 最多展示 1～100 个项目。0 或格式错误时使用默认值 |
| `sort` | `stars` | `stars` 星标数或 `updated` 最近更新时间 |
| `includeFork` | `false` | 设为 `true` 展示 Fork |
| `pinned` | `false` | 设为 `true` 优先选取置顶项目，每组内仍按 `sort` 排序 |
| `include` | 空 | 只显示指定的仓库，不受前 100 名限制 |
| `exclude` | 空 | 隐藏指定的仓库，优先于 `include` 和置顶 |
| `languages` | `false` | 设为 `true` 展示主要语言分布 |
| `heatmap` | `false` | 设为 `true` 请求并展示近一年贡献热力图 |
| `background` | 本地插画 | 用封面图替换个人资料旁的插画。使用经 URL 编码的公开 HTTPS 图片地址，最多 1024 个字符，不含账号密码。勿使用带私密参数的链接 |
| `cache_seconds` | 环境变量或 `1800` | CDN 缓存秒数，限定在 1800～86400 |

`include` 和 `exclude` 各接受最多 20 个仓库名，以逗号分隔，不区分大小写，不带所有者前缀。过滤规则始终生效，指定的 Fork 仍需开启 `includeFork`。已删除、已更名或不可见的仓库会被略过。排除项目后可能追加分页查询。

## 本地开发

使用 Node.js 22.18+（22.x）或 24.x 和 npm。首次使用时创建本地配置，已有 `.env` 时保留原文件。

```bash
npm ci
cp -n .env.example .env
npm start
```

在 `.env` 中设置 `PAT_1`，使用仅能读取公开数据的 [GitHub Personal Access Token](https://github.com/settings/tokens)。可按编号连续配置 `PAT_2` 至 `PAT_8`。遇到 GitHub GraphQL 限流或凭据失效时会尝试下一个已配置的令牌。不要将令牌放入 URL 或提交到 Git。

- `npm start` 默认访问 [配置页](http://127.0.0.1:4000/builder) 或 [作品集](http://127.0.0.1:4000/u/octocat)。使用 `SERVER_PORT` 或 `PORT` 修改端口。
- `npm run dev` 启动监听和 BrowserSync，访问 [本地预览](http://localhost:3000/builder)。`npm run dev:server` 只监听服务端。
- `npm run lint` 和 `npm test -- --runInBand` 分别运行 ESLint 和 Jest。测试使用模拟数据，无需 GitHub 令牌。
- 页面模板位于 `src/templates/`，公共样式在 `assets/index.css`，主题变量在 `assets/themes/`，配置页使用 `assets/builder.*`。

## 部署

在 Vercel 中导入仓库，选择受支持的 Node.js 版本并设置 `PAT_1`。保留 `vercel.json` 中的路由、模板文件打包规则和同源预览设置。部署后检查 `/builder`、`/u/octocat` 和 `/user/octocat?lang=zh`。

成功页面按 URL 参数、`CACHE_SECONDS` 环境变量、1800 秒默认值的顺序选择缓存时长。无效值回退，整数越界时使用边界值。缓存到期后允许在后台刷新期间继续提供旧页面最多 1800 秒。错误页使用 `no-store`。本地服务器不模拟 CDN。

---

## 贡献指南

欢迎贡献！以下是你可以帮忙的方式：

### 报告问题

报告问题前，请先阅读[提问的智慧](http://www.catb.org/~esr/faqs/smart-questions.html)。

通过以下方式报告问题：

- [GitHub Issues](https://github.com/WangNingkai/gitfolio-online/issues)（推荐）
- [Email: i@ningkai.wang](mailto:i@ningkai.wang)

### 提交 Pull Request

1. Fork 本仓库
2. 创建特性分支：`git checkout -b my-feature`
3. 提交更改：`git commit -am 'Add some feature'`
4. 推送到分支：`git push origin my-feature`
5. 提交 Pull Request

### 开发规范

- 遵循 Prettier 代码风格
- 编写清晰的提交信息
- 提交前进行充分测试

---

## 支持项目

我将几乎所有的代码都开源了，并尽力帮助每一位使用这些项目的开发者。这需要时间，我免费提供这项服务。

如果你觉得 Gitfolio 有用，并想支持它的继续开发：

### 👏 Star 和分享

- 在 GitHub 上 Star 这个项目：⭐
- 分享给朋友和同事：🚀

### 💸 捐赠

- **PayPal**：[paypal.me/wangningkai](https://www.paypal.me/wangningkai)
- **微信 & 支付宝**：[pay.ningkai.wang](https://pay.ningkai.wang)

你的支持帮助我继续创建和维护开源项目！❤️

---

## 许可证

GPL-3.0 许可证 - 查看 [LICENSE](LICENSE) 了解详情。

---

## 致谢

- 灵感来源于原版 [Gitfolio](https://github.com/imfunniee/gitfolio) 项目
- 使用 [Vercel](https://vercel.com) 构建
- 由 [GitHub GraphQL API](https://docs.github.com/en/graphql) 提供支持

---

**由 [@wangningkai](https://github.com/wangningkai) 和开源社区用 ❤️ 和 JavaScript 精心打造。**
