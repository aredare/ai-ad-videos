import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadTemplates } from '../lib/templates.js';
import { readBrief } from '../lib/brief.js';
import { buildPlan } from '../lib/plan.js';
import { generateClips, pendingShots } from '../lib/generate.js';

const templates = loadTemplates();
const brief = readBrief(new URL('../examples/marigold-cafe/brief.json', import.meta.url), [...templates.keys()]);
const plan = buildPlan(brief, templates.get(brief.template));

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'clips-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'clips');
}

// A stand-in for the Higgsfield client. failOn makes that shot's download fail.
function fakeClient({ failOn } = {}) {
  const submitted = [];
  return {
    submitted,
    async submit(model, request) {
      submitted.push({ model, request });
      return { status_url: `status-${submitted.length}` };
    },
    async waitForVideo(statusUrl) {
      return `video-for-${statusUrl}`;
    },
    async download(url, file) {
      if (failOn && url === `video-for-status-${failOn}`) throw new Error('network dropped');
      writeFileSync(file, url);
    },
  };
}

test('makes one clip per shot, in order, with each shot\'s request', async (t) => {
  const dir = tempDir(t);
  const client = fakeClient();
  await generateClips(plan, { client, dir, log: () => {} });
  assert.deepEqual(client.submitted.map((s) => s.request), plan.shots.map((s) => s.request));
  assert.ok(client.submitted.every((s) => s.model === plan.model));
  assert.deepEqual(readdirSync(dir).sort(), ['shot-1.mp4', 'shot-2.mp4', 'shot-3.mp4']);
});

test('skips a shot whose clip already exists, so it is not paid for twice', async (t) => {
  const dir = tempDir(t);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'shot-1.mp4'), 'made earlier');
  assert.deepEqual(pendingShots(plan, dir).map((s) => s.number), [2, 3]);
  const client = fakeClient();
  await generateClips(plan, { client, dir, log: () => {} });
  assert.equal(client.submitted.length, 2);
  assert.equal(client.submitted[0].request, plan.shots[1].request);
});

test('a failed download keeps earlier clips and leaves no half-written file', async (t) => {
  const dir = tempDir(t);
  await assert.rejects(generateClips(plan, { client: fakeClient({ failOn: 2 }), dir, log: () => {} }), /network dropped/);
  assert.deepEqual(readdirSync(dir), ['shot-1.mp4']);
  assert.deepEqual(pendingShots(plan, dir).map((s) => s.number), [2, 3]);
});
