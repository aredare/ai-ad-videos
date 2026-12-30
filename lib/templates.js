// Ad templates are JSON files in templates/. Their text uses {placeholders}
// that name brief fields, such as {product} or {business.name}.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TEMPLATES_DIR = fileURLToPath(new URL('../templates/', import.meta.url));
const PLACEHOLDER = /\{([a-z_.]+)\}/g;

export function loadTemplates(dir = TEMPLATES_DIR) {
  const templates = new Map();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const template = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    templates.set(template.id, template);
  }
  return templates;
}

export function placeholders(text) {
  return [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);
}

function lookup(brief, path) {
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), brief);
}

export function fill(text, brief) {
  return text.replace(PLACEHOLDER, (_, path) => {
    const value = lookup(brief, path);
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`The template uses {${path}}, but the brief has no value for it.`);
    }
    return value.trim();
  });
}
