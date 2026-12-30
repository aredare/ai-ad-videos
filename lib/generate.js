// Makes a plan's clips through the Higgsfield client, one shot at a time.
// A clip that already exists is skipped, so a rerun after a failure does
// not pay for the same clip twice.
import { existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';

export function clipPath(dir, shot) {
  return join(dir, `shot-${shot.number}.mp4`);
}

export function pendingShots(plan, dir) {
  return plan.shots.filter((shot) => !existsSync(clipPath(dir, shot)));
}

export async function generateClips(plan, { client, dir, log = console.log }) {
  mkdirSync(dir, { recursive: true });
  const saved = [];
  for (const shot of pendingShots(plan, dir)) {
    log(`Shot ${shot.number}, ${shot.name} (${shot.seconds} s): sent to Higgsfield, waiting for the clip...`);
    const { status_url: statusUrl } = await client.submit(plan.model, shot.request);
    const videoUrl = await client.waitForVideo(statusUrl);
    // Download to a temporary name first, so a broken download is never
    // mistaken for a finished clip on the next run.
    const file = clipPath(dir, shot);
    await client.download(videoUrl, `${file}.part`);
    renameSync(`${file}.part`, file);
    log(`Shot ${shot.number}: saved ${file}`);
    saved.push(file);
  }
  return saved;
}
