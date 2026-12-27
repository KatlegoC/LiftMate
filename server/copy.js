const fs = require('fs');
const path = require('path');

const COPY_PATH = path.join(__dirname, '..', 'copy', 'en.json');
let cache = null;

function loadCopy() {
  if (!cache) cache = JSON.parse(fs.readFileSync(COPY_PATH, 'utf8'));
  return cache;
}

function t(key, vars = {}) {
  const copy = loadCopy();
  const template = copy[key];
  if (!template) {
    console.warn(`Missing copy key: ${key}`);
    return key;
  }
  return template.replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? `{${name}}` : String(vars[name])));
}

module.exports = { t, loadCopy };
