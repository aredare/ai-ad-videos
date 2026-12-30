import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { credentialsFromEnv, createClient, API_BASE } from '../lib/higgsfield.js';

const credentials = { id: 'key-id-123', secret: 'very-secret-456' };
const STATUS_URL = `${API_BASE}/requests/abc/status`;

// A stand-in for fetch that answers from a list and records every call.
function fakeFetch(answers) {
  const calls = [];
  const fetch = async (url, options = {}) => {
    calls.push({ url, ...options });
    const answer = answers.shift();
    if (!answer) throw new Error(`unexpected call to ${url}`);
    const status = answer.status ?? 200;
    const body = answer.bytes ?? (typeof answer.json === 'string' ? answer.json : JSON.stringify(answer.json));
    return new Response(body, { status });
  };
  return { fetch, calls };
}

function client(answers, options = {}) {
  const sleeps = [];
  const { fetch, calls } = fakeFetch(answers);
  const c = createClient({ credentials, fetch, sleep: async (ms) => sleeps.push(ms), pollIntervalMs: 10, timeoutMs: 30, ...options });
  return { c, calls, sleeps };
}

test('credentialsFromEnv: no keys means no live mode', () => {
  assert.equal(credentialsFromEnv({}), null);
});

test('credentialsFromEnv: reads both keys', () => {
  assert.deepEqual(credentialsFromEnv({ HF_API_KEY_ID: 'a', HF_API_KEY_SECRET: 'b' }), { id: 'a', secret: 'b' });
});

test('credentialsFromEnv: one key alone is an error that names both and shows neither', () => {
  assert.throws(() => credentialsFromEnv({ HF_API_KEY_SECRET: 'shh-value' }), (error) => {
    assert.match(error.message, /HF_API_KEY_ID/);
    assert.match(error.message, /HF_API_KEY_SECRET/);
    assert.doesNotMatch(error.message, /shh-value/);
    return true;
  });
});

test('submit posts the request to the model path with the Key header', async () => {
  const { c, calls } = client([{ json: { status: 'queued', request_id: 'abc', status_url: STATUS_URL } }]);
  const body = { prompt: 'a loaf', duration: 5, aspect_ratio: '9:16', resolution: '720p', generate_audio: false };
  const result = await c.submit('bytedance/seedance-2.0/text-to-video', body);
  assert.equal(result.status_url, STATUS_URL);
  assert.equal(calls[0].url, 'https://api.higgsfield.ai/bytedance/seedance-2.0/text-to-video');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers.Authorization, 'Key key-id-123:very-secret-456');
  assert.equal(calls[0].headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].body), body);
});

test('a rejected request shows the status and the answer, never the secret', async () => {
  const { c } = client([{ status: 401, json: { detail: 'Invalid credentials' } }]);
  await assert.rejects(c.submit('m', { prompt: 'x' }), (error) => {
    assert.match(error.message, /401/);
    assert.match(error.message, /Invalid credentials/);
    assert.doesNotMatch(error.message, /very-secret-456/);
    return true;
  });
});

test('waitForVideo checks until the clip is ready and returns its URL', async () => {
  const { c, calls, sleeps } = client([
    { json: { status: 'queued' } },
    { json: { status: 'in_progress' } },
    { json: { status: 'completed', video: { url: 'https://cdn.example/clip.mp4' } } },
  ]);
  assert.equal(await c.waitForVideo(STATUS_URL), 'https://cdn.example/clip.mp4');
  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => call.url === STATUS_URL && call.headers.Authorization));
  assert.deepEqual(sleeps, [10, 10]);
});

for (const [status, pattern] of [['failed', /failed: out of credit/], ['nsfw', /moderation/], ['canceled', /canceled/]]) {
  test(`waitForVideo stops with an error when the request is ${status}`, async () => {
    const { c } = client([{ json: { status, error: 'out of credit' } }]);
    await assert.rejects(c.waitForVideo(STATUS_URL), pattern);
  });
}

test('waitForVideo gives up after the time limit and says where to look', async () => {
  const { c, calls } = client([{ json: { status: 'queued' } }, { json: { status: 'queued' } }, { json: { status: 'queued' } }]);
  await assert.rejects(c.waitForVideo(STATUS_URL), new RegExp(STATUS_URL.replace(/[.]/g, '\\.')));
  assert.equal(calls.length, 3);
});

test('the key is never sent to a status URL on another host', async () => {
  const { c, calls } = client([]);
  await assert.rejects(c.waitForVideo('https://elsewhere.example/requests/abc/status'), /another host/);
  assert.equal(calls.length, 0);
});

test('download saves the bytes and does not send the key to the file host', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'clip-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { c, calls } = client([{ bytes: 'fake mp4 bytes' }]);
  const file = join(dir, 'shot-1.mp4');
  await c.download('https://cdn.example/clip.mp4', file);
  assert.equal(readFileSync(file, 'utf8'), 'fake mp4 bytes');
  assert.equal(calls[0].headers, undefined);
});
