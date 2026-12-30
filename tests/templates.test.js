import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplates, fill, placeholders } from '../lib/templates.js';
import { TEXT_FIELDS } from '../lib/brief.js';

const templates = loadTemplates();

test('the three ad templates load by id', () => {
  assert.deepEqual([...templates.keys()].sort(), ['grand-opening', 'new-menu-item', 'seasonal-offer']);
});

test('every template has three shots with all their parts', () => {
  for (const [id, template] of templates) {
    assert.ok(template.name && template.use_when, id);
    assert.equal(template.shots.length, 3, id);
    for (const shot of template.shots) {
      for (const key of ['name', 'purpose', 'prompt', 'on_screen_text']) {
        assert.ok(typeof shot[key] === 'string' && shot[key].trim(), `${id}: ${shot.name} needs ${key}`);
      }
    }
  }
});

test('every placeholder in a template is a brief field', () => {
  for (const [id, template] of templates) {
    for (const shot of template.shots) {
      for (const field of [...placeholders(shot.prompt), ...placeholders(shot.on_screen_text)]) {
        assert.ok(TEXT_FIELDS.includes(field), `${id}: {${field}} is not a brief field`);
      }
    }
  }
});

test('every template shows the product on camera', () => {
  for (const [id, template] of templates) {
    assert.ok(template.shots.some((s) => s.prompt.includes('{product_visual}')), id);
  }
});

test('fill swaps placeholders, including nested fields', () => {
  const brief = { product: 'Rye', business: { name: 'Test Bakery' } };
  assert.equal(fill('{product} at {business.name}', brief), 'Rye at Test Bakery');
});

test('fill refuses a placeholder the brief has no value for', () => {
  assert.throws(() => fill('{offer}', { product: 'Rye' }), /\{offer\}/);
});
