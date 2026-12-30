import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXAMPLE = join(ROOT, 'examples', 'marigold-cafe', 'brief.json');

// Runs a script with no Higgsfield keys in its environment.
function run(script, args) {
  const env = { ...process.env };
  delete env.HF_API_KEY_ID;
  delete env.HF_API_KEY_SECRET;
  return spawnSync(process.execPath, [join(ROOT, 'scripts', script), ...args], { encoding: 'utf8', env });
}

function tempBrief(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ad-plan-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'my ad'));
  const brief = join(dir, 'my ad', 'brief.json');
  copyFileSync(EXAMPLE, brief);
  return { dir: join(dir, 'my ad'), brief };
}

test('plan writes plan.md and plan.json next to the brief', (t) => {
  const { dir, brief } = tempBrief(t);
  const result = run('plan.js', [brief]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(join(dir, 'plan.md'), 'utf8'), /^# Ad plan: Marigold Corner Café/);
  assert.equal(JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8')).shots.length, 3);
  assert.match(result.stdout, /about \$1\.37/);
});

test('plan names the problems in a bad brief and exits with an error', (t) => {
  const { dir } = tempBrief(t);
  const bad = join(dir, 'brief.json');
  const brief = JSON.parse(readFileSync(bad, 'utf8'));
  delete brief.offer;
  writeFileSync(bad, JSON.stringify(brief));
  const result = run('plan.js', [bad]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /"offer" needs some text/);
  assert.equal(existsSync(join(dir, 'plan.md')), false);
});

test('generate without --yes shows the cost, sends nothing and needs no key', (t) => {
  const { dir, brief } = tempBrief(t);
  const result = run('generate.js', [brief]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /3 clips to make: 17 s of video, about \$1\.37/);
  assert.match(result.stdout, /Nothing was sent/);
  assert.equal(existsSync(join(dir, 'clips')), false);
});

test('generate --yes without keys stops and explains what to set', (t) => {
  const { brief } = tempBrief(t);
  const result = run('generate.js', [brief, '--yes']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /HF_API_KEY_ID and HF_API_KEY_SECRET/);
});
