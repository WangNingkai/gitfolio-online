<h1 align="center">
  <img src="./assets/mark.svg" width="32" alt=""> Gitfolio Online
</h1>

<p align="center">Turn your public GitHub repositories into a portfolio you can share with one link.</p>

<p align="center">
  <a href="https://gitfolio-online.vercel.app/builder"><strong>Build your portfolio</strong></a> ·
  <a href="https://gitfolio-online.vercel.app/u/WangNingkai">Live demo</a> ·
  <a href="#customization">URL options</a> ·
  <a href="#deployment">Deploy your own</a> ·
  <a href="./README_CN.md">中文文档</a>
</p>

<p align="center">
  <a href="https://gitfolio-online.vercel.app/u/WangNingkai">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./docs/images/portfolio-en-dark.png">
      <img src="./docs/images/portfolio-en-light.png" alt="Gitfolio portfolio with a profile, pixel art desk and project list showing languages, stars and forks" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/languages/top/wangningkai/gitfolio-online.svg?style=flat-square" alt="GitHub Top Language">
  <img src="https://img.shields.io/github/last-commit/wangningkai/gitfolio-online.svg?style=flat-square" alt="GitHub Last Commit">
  <img src="https://img.shields.io/github/license/wangningkai/gitfolio-online.svg?style=flat-square" alt="License">
  <img src="https://img.shields.io/badge/code_style-prettier-ff69b4.svg?style=flat-square" alt="Code Style">
  <img src="https://visitor-badge.laobi.icu/badge?page_id=WangNingkai.gitfolio-online" alt="Visitors">
</p>

## Quick Start

1. Open the [portfolio builder](https://gitfolio-online.vercel.app/builder), select **English** in the header and enter your GitHub username.
2. Pick a theme and choose which projects to show. Under **Advanced settings**, you can list repositories to include or exclude and replace the pixel art with your own cover image.
3. Check the desktop and mobile previews, then click **Copy link**. Your settings live in the URL. Anyone with the link can view the portfolio.

Click **Customize** at the top right of any portfolio to reopen its settings. Copy a new link after editing. Previously shared links keep their original settings.

[![Gitfolio builder with the Forest theme selected and a live preview of 12 repositories](./docs/images/builder-en.png)](https://gitfolio-online.vercel.app/builder?username=WangNingkai&theme=forest&repoNum=12)

### Direct links

Replace `octocat` with a GitHub username in any of these examples.

- [Default portfolio](https://gitfolio-online.vercel.app/u/octocat) · `/u/octocat`
- [Ocean theme, pinned projects first](https://gitfolio-online.vercel.app/u/octocat?theme=ocean&pinned=true&sort=updated&repoNum=12) · `/u/octocat?theme=ocean&pinned=true&sort=updated&repoNum=12`
- [Selected repositories with a contribution calendar](https://gitfolio-online.vercel.app/u/octocat?include=Hello-World,Spoon-Knife&languages=true&heatmap=true) · `/u/octocat?include=Hello-World,Spoon-Knife&languages=true&heatmap=true`

The root path `/` shows the default portfolio. Both `/user/{username}` and `/api?username={username}` also serve portfolio HTML. Use `/builder?username=octocat` to prefill the builder.

## Features

- The portfolio works without JavaScript. Desktop visitors can switch between a list and a two-column grid without reloading. Phones use a single column. The layout choice stays out of shared links.
- The builder uses JavaScript. Switch its interface between English and Chinese independently of the portfolio language.
- Node.js and Handlebars render HTML on the server. A standard cache miss uses one GitHub GraphQL request. Concurrent requests for the same data within one process share in-flight work until it settles.
- Only public repositories owned by the user qualify. Sort by stars or latest update, optionally prioritize pinned projects, then display pinned projects first, followed by the remaining original and forked projects in separate sections.
- Commits use GitHub's [totalCommitContributions](https://docs.github.com/en/graphql/reference/users) for the past year. The heatmap covers all types of daily contributions, with color thresholds at 1, 4, 8 and 16.
- Stars cover the projects on the page. The language chart counts displayed projects by primary language, skipping projects without one.
- Local styles, system fonts and SVG illustrations keep the portfolio lightweight. Bios and descriptions use plain text. Browsers load avatars and custom cover images directly.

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
