// Sincroniza la versión de package.json en el código y los tipos.
// Se ejecuta automáticamente con `npm version <patch|minor|major>`.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const { version } = require(path.join(root, "package.json"));

const replacements = {
  "embedded-intragation.js": [
    [/^(\/\/ sintesis-pasarela-universal\.js v)[\d.]+[^\s]*/m, `$1${version}`],
    [/(const VERSION = ")[^"]+(")/, `$1${version}$2`],
  ],
  "index.d.ts": [
    [/^(\/\/ Type definitions for sintesis-pasarela-universal)( v[^\s]+)?$/m, `$1 v${version}`],
  ],
};

for (const [file, rules] of Object.entries(replacements)) {
  const filePath = path.join(root, file);
  let content = fs.readFileSync(filePath, "utf8");
  for (const [pattern, replacement] of rules) {
    if (!pattern.test(content)) {
      console.error(`sync-version: patrón no encontrado en ${file}: ${pattern}`);
      process.exit(1);
    }
    content = content.replace(pattern, replacement);
  }
  fs.writeFileSync(filePath, content);
}

console.log(`sync-version: versión ${version} aplicada`);
