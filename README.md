![](https://cdn.jsdelivr.net/gh/wangningkai/wangningkai/assets/20200726173312.png)

<h1 align="center">Gitfolio Online</h1>

<p align="center">
  <strong>A personal portfolio website for every GitHub user</strong>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> •
  <a href="#features">Features</a> •
  <a href="#customization">Customization</a> •
  <a href="#local-development">Local Development</a> •
  <a href="#deployment">Deployment</a>
</p>

<p align="center">
  <a href="https://gitfolio-online.vercel.app/user/wangningkai">
    <img src="https://cdn.jsdelivr.net/gh/wangningkai/wangningkai/assets/gitfolio-demo.gif" alt="Gitfolio Demo" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://gitfolio-online.vercel.app/user/wangningkai">
    <img src="https://img.shields.io/badge/Live_Demo-Visit-success.svg?logo=vercel&style=for-the-badge" alt="Live Demo">
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/languages/top/wangningkai/gitfolio-online.svg?style=flat-square" alt="GitHub Top Language">
  <img src="https://img.shields.io/github/last-commit/wangningkai/gitfolio-online.svg?style=flat-square" alt="GitHub Last Commit">
  <img src="https://img.shields.io/github/license/wangningkai/gitfolio-online.svg?style=flat-square" alt="License">
  <img src="https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square" alt="Code Style">
  <img src="https://visitor-badge.laobi.icu/badge?page_id=WangNingkai.gitfolio-online" alt="Visitors">
</p>

<p align="center">
  <a href="./README_CN.md">中文文档</a>
</p>

---

## Introduction

Gitfolio is a zero-configuration personal portfolio website that automatically fetches and displays your GitHub profile and repositories. No coding required—just use it and showcase your work to the world in seconds.

Perfect for developers, open-source contributors, and anyone who wants a professional GitHub portfolio without the hassle.

---

## Quick Start

Open `/u/{username}` or `/user/{username}` with a GitHub username. The root path retains the default portfolio. The endpoint `/api?username={username}` also returns HTML.

Click **Customize** in the top right of a portfolio to edit its current username, theme and filters. You can also open `/builder` or prefill the username with `/builder?username=octocat`. Compare desktop and mobile previews, then click **Copy link** to save or share your settings.

The builder uses JavaScript. The portfolio works without it. Desktop visitors can switch between a list and a grid next to the project heading. Phones show a single column. The layout choice applies to the current view and stays out of shared links.

```text
/u/octocat
/u/octocat?lang=zh&theme=ocean&pinned=true&sort=updated&repoNum=12
/user/octocat?include=Hello-World,Spoon-Knife&languages=true&heatmap=true
```

## Features

- Node.js and Handlebars render HTML on the server. A standard cache miss uses one GitHub GraphQL request. Concurrent requests for the same data within one process share in-flight work until it settles.
- Only public repositories owned by the user qualify. Sort by stars or latest update, optionally prioritize pinned projects, then display pinned projects first, followed by the remaining original and forked projects in separate sections.
- Commits use GitHub's [totalCommitContributions](https://docs.github.com/en/graphql/reference/users) for the past year. The heatmap covers all types of daily contributions, with color thresholds at 1, 4, 8 and 16.
- Stars cover the projects on the page. The language chart counts displayed projects by primary language, skipping projects without one.
- Local styles, system fonts and SVG illustrations keep the portfolio lightweight. Bios and descriptions use plain text. Browsers load avatars and custom backgrounds directly.

## Customization

| Parameter | Default | Options |
| --- | --- | --- |
| `theme` | `auto` | Follow the system or use `light`, `dark`, `dracula`, `ocean` or `forest`. Unknown values fall back to `auto` |
| `lang` | `en` | English (`en`) or Chinese (`zh`), independent of the builder locale |
| `repoNum` | `30` | 1–100 repositories across all sections. Zero or invalid input uses the default |
| `sort` | `stars` | `stars` or `updated`, descending |
| `includeFork` | `false` | Set to `true` to include forks |
| `pinned` | `false` | Set to `true` to prioritize eligible pinned projects before applying the count limit |
| `include` | Empty | Show only these repositories, including ones outside the top 100 |
| `exclude` | Empty | Hide these repositories even if included or pinned |
| `languages` | `false` | Set to `true` to show the language breakdown |
| `heatmap` | `false` | Set to `true` to fetch and display the contribution calendar |
| `background` | Local illustration | Replaces the illustration beside the profile. Use a URL-encoded, public HTTPS image URL up to 1024 characters, without credentials or private parameters |
| `cache_seconds` | Environment or `1800` | CDN cache duration in seconds, clamped to 1800–86400 |

Each list accepts up to 20 comma-separated, case-insensitive repository names without an owner prefix. Forks still require `includeFork=true`. Unavailable or renamed repositories are skipped. Exclusions can require an extra page of results.

## Local Development

Use Node.js 22.x from 22.18 or Node.js 24.x and npm. Keep any existing `.env` file.

```bash
npm ci
cp -n .env.example .env
npm start
```

Set `PAT_1` in `.env` to a [GitHub Personal Access Token](https://github.com/settings/tokens) with public read access. Optionally set consecutive tokens up to `PAT_8` for GraphQL rate limits or invalid credentials. Keep tokens out of URLs and source control.

- `npm start` serves the [builder](http://127.0.0.1:4000/builder) and [portfolios](http://127.0.0.1:4000/u/octocat). Set `SERVER_PORT` or `PORT` to change the port.
- `npm run dev` runs the watcher and [BrowserSync](http://localhost:3000/builder). Use `npm run dev:server` for the watcher alone.
- `npm run lint` and `npm test -- --runInBand` run ESLint and Jest. Tests use mock data and require no GitHub token.
- See `src/templates/` for page templates, `assets/index.css` for layout, `assets/themes/` for theme variables and `assets/builder.*` for the builder.

## Deployment

Import the repository into Vercel, select a supported Node.js version and set `PAT_1`. Keep the rewrites, template inclusion rules and same-origin preview settings in `vercel.json`. Check `/builder`, `/u/octocat` and `/user/octocat?lang=zh` after deployment.

Successful pages use the query parameter, then `CACHE_SECONDS`, then 1800 seconds. Invalid values fall back and out-of-range integers are clamped. Stale content may be served for up to another 1800 seconds during revalidation. Errors use `no-store`. The local server does not simulate CDN caching.

---

## Contributing

Contributions are welcome! Here's how you can help:

### Reporting Bugs

Before reporting bugs, please read [How To Ask Questions The Smart Way](http://www.catb.org/~esr/faqs/smart-questions.html).

Report bugs via:

- [GitHub Issues](https://github.com/WangNingkai/gitfolio-online/issues) (preferred)
- [Email: i@ningkai.wang](mailto:i@ningkai.wang)

### Submitting Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b my-feature`
3. Commit your changes: `git commit -am 'Add some feature'`
4. Push to the branch: `git push origin my-feature`
5. Submit a pull request

### Development Guidelines

- Follow Prettier code style
- Write clear commit messages
- Test thoroughly before submitting

---

## Support the Project

I open-source almost everything I can, and I try to help everyone using these projects. This takes time, and the service is provided for free.

If you find Gitfolio useful and want to support its development:

### 👏 Star and Share

- Star the repo on GitHub: ⭐
- Share it with your friends and colleagues: 🚀

### 💸 Donate

- **PayPal**: [paypal.me/wangningkai](https://www.paypal.me/wangningkai)
- **WeChat & AliPay**: [pay.ningkai.wang](https://pay.ningkai.wang)

Your support helps me continue creating and maintaining open-source projects! ❤️

---

## License

GPL-3.0 License - see [LICENSE](LICENSE) for details.

---

## Acknowledgments

- Inspired by the original [Gitfolio](https://github.com/imfunniee/gitfolio) project
- Built with [Vercel](https://vercel.com)
- Powered by [GitHub GraphQL API](https://docs.github.com/en/graphql)

---

**Made with ❤️ and JavaScript by [@wangningkai](https://github.com/wangningkai) and the open-source community.**
