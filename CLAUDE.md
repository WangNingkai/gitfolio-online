# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Install dependencies
npm install

# Start development server with hot reload
npm run dev

# Run tests
npm test

# Run single test file
npm test -- tests/render.test.js

# Lint code
npm run lint
```

## Architecture

Gitfolio Online is a Vercel serverless function that generates GitHub portfolio pages on-the-fly.

### Data Flow

```
Request → api/index.js → src/options.js → src/fetch.js → GitHub GraphQL API
                                                ↓
                                           src/retryer.js (token rotation & cooldown)
                                                ↓
                                           src/render.js → HTML output
```

### Core Modules

| File | Purpose |
|------|---------|
| `api/index.js` | Vercel entry point, handles HTTP requests & builder URL |
| `src/options.js` | Query parameter parsing and validation |
| `src/fetch.js` | GitHub GraphQL API queries, fetches user + repo data |
| `src/retryer.js` | Token rotation & cooldown logic (PAT_1~PAT_8), handles rate limits |
| `src/render.js` | Handlebars template rendering, generates final HTML |
| `src/themes.js` | Loads theme CSS files from `assets/themes/` (single source of truth) |
| `src/utils.js` | Shared utilities (native `fetch` request, logger, formatters) |
| `assets/builder.*` | Interactive portfolio builder page with live preview |

### Theming

Themes are CSS files in `assets/themes/`. Each theme defines CSS variables and overrides. The `auto.css` theme uses `prefers-color-scheme` media query.

### Token Configuration

Requires `PAT_1` environment variable (GitHub Personal Access Token). Supports PAT_1 through PAT_8 for rotation when rate limited.

## Testing

Tests use Jest with jsdom environment. Test files in `tests/` directory.

## Deployment

Deployed to Vercel. The `vercel.json` configures routing and caching headers.