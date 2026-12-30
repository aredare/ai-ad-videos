// A small client for Higgsfield's REST API (https://docs.higgsfield.ai).
// A request is asynchronous: you submit it, check its status until it is
// finished, then download the clip from the URL in the finished status.
import { writeFileSync } from 'node:fs';

export const API_BASE = 'https://api.higgsfield.ai';
export const POLL_INTERVAL_MS = 5_000;
export const TIMEOUT_MS = 15 * 60_000;

const STILL_RUNNING = ['queued', 'in_progress'];

// Returns null when neither key is set, which means live mode is off.
export function credentialsFromEnv(env) {
  const id = env.HF_API_KEY_ID?.trim();
  const secret = env.HF_API_KEY_SECRET?.trim();
  if (!id && !secret) return null;
  if (!id || !secret) {
    throw new Error('Live mode needs both HF_API_KEY_ID and HF_API_KEY_SECRET, but only one of them is set.');
  }
  return { id, secret };
}

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createClient({
  credentials,
  fetch = globalThis.fetch,
  sleep = defaultSleep,
  pollIntervalMs = POLL_INTERVAL_MS,
  timeoutMs = TIMEOUT_MS,
}) {
  const authorization = `Key ${credentials.id}:${credentials.secret}`;

  // Sends a request to the Higgsfield API, and only there, with the key.
  async function call(url, { method, body } = {}) {
    if (new URL(url).origin !== API_BASE) {
      throw new Error(`Higgsfield gave a URL on another host (${url}). Stopping so the key is not sent there.`);
    }
    const headers = { Authorization: authorization };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await response.text();
    if (!response.ok) throw new Error(`Higgsfield answered ${response.status}: ${text.slice(0, 500)}`);
    return JSON.parse(text);
  }

  return {
    async submit(modelPath, body) {
      const answer = await call(`${API_BASE}/${modelPath}`, { method: 'POST', body });
      if (!answer.status_url) throw new Error(`Higgsfield accepted the request but sent no status URL: ${JSON.stringify(answer)}`);
      return answer;
    },

    async waitForVideo(statusUrl) {
      const checks = Math.ceil(timeoutMs / pollIntervalMs);
      for (let i = 0; i < checks; i += 1) {
        const answer = await call(statusUrl, { method: 'GET' });
        if (answer.status === 'completed') {
          if (!answer.video?.url) throw new Error(`The request finished but has no video URL: ${JSON.stringify(answer)}`);
          return answer.video.url;
        }
        if (answer.status === 'failed') throw new Error(`The request failed: ${answer.error ?? 'Higgsfield gave no reason.'}`);
        if (answer.status === 'nsfw') throw new Error('Higgsfield moderation rejected the prompt or the clip. Reword the prompt and try again.');
        if (answer.status === 'canceled') throw new Error('The request was canceled.');
        if (!STILL_RUNNING.includes(answer.status)) throw new Error(`Unexpected status "${answer.status}" from ${statusUrl}`);
        if (i < checks - 1) await sleep(pollIntervalMs);
      }
      throw new Error(`The clip was not ready after ${Math.round(timeoutMs / 60_000)} minutes. It may still finish, and be charged. Its status is at ${statusUrl}`);
    },

    // The clip URL is on Higgsfield's file host, so the key is not sent.
    async download(url, file) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not download the clip (${response.status}) from ${url}`);
      writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    },
  };
}
