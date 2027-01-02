const fs = require('node:fs')
const path = require('node:path')

const themeDir = path.join(__dirname, '../assets/themes')
const themes = new Map(
  fs
    .readdirSync(themeDir)
    .filter((name) => name.endsWith('.css'))
    .map((name) => [path.basename(name, '.css'), fs.readFileSync(path.join(themeDir, name), 'utf8')]),
)

const editableThemes = new Set([...themes.keys()].filter((name) => name !== 'auto'))

module.exports = { themes, editableThemes }
