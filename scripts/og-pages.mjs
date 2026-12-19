// Link previews for shared stages.
//
// Social sites read <meta property="og:…"> tags from the HTML and do not run
// JavaScript, so the single-page app shows them the same default card for
// every link. Hosting is static (no Cloud Functions on the free plan), so this
// writes, after `vite build`, a copy of dist/index.html per stage with that
// stage's name, description and picture:
//
//   dist/<handle>/stage/<slug>/index.html   the readable address
//   dist/play/<id>/index.html               the plain one
//   dist/og/<id>.png                        the thumbnail stored on the stage
//
// Firebase Hosting serves a real file before applying the SPA rewrite, and the
// copies boot the same app. Stages saved after the build, or without a stored
// thumbnail, get the default card (public/og-default.png) until the next build.
//
// Reads stages through the public Firestore REST API, so it needs no
// credentials. It never fails the build: without network it logs and stops.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addressesOf, pageFor, stageMeta } from '../src/ogPages.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const SITE = (process.env.SITE_URL || 'https://txokas.com').replace(/\/$/, '');

async function projectId() {
  if (process.env.VITE_FIREBASE_PROJECT_ID) return process.env.VITE_FIREBASE_PROJECT_ID;
  for (const file of ['.env.production.local', '.env.production', '.env.local', '.env']) {
    try {
      const match = (await readFile(join(root, file), 'utf8')).match(/^VITE_FIREBASE_PROJECT_ID=["']?([^"'\s]+)/m);
      if (match) return match[1];
    } catch { /* not there */ }
  }
  return null;
}

// Firestore REST values -> plain values, for the fields used here.
const plain = (value = {}) => value.stringValue ?? value.booleanValue
  ?? (value.timestampValue ? { seconds: Date.parse(value.timestampValue) / 1000 } : undefined);

async function loadStages(project) {
  const stages = [];
  let pageToken = '';
  do {
    const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/stages`
      + `?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Firestore answered ${response.status}`);
    const body = await response.json();
    for (const document of body.documents ?? []) {
      const fields = Object.fromEntries(
        Object.entries(document.fields ?? {}).map(([key, value]) => [key, plain(value)])
      );
      stages.push({ id: document.name.split('/').pop(), ...fields });
    }
    pageToken = body.nextPageToken;
  } while (pageToken);
  return stages;
}

async function main() {
  const template = await readFile(join(dist, 'index.html'), 'utf8');
  const project = await projectId();
  if (!project) {
    console.warn('og-pages: no VITE_FIREBASE_PROJECT_ID, so every link gets the default card.');
    return;
  }

  let stages;
  try {
    stages = await loadStages(project);
  } catch (error) {
    console.warn(`og-pages: could not read the stages (${error.message}), so every link gets the default card.`);
    return;
  }

  const byAuthor = new Map();
  for (const stage of stages) {
    if (!byAuthor.has(stage.userId)) byAuthor.set(stage.userId, []);
    byAuthor.get(stage.userId).push(stage);
  }

  let pages = 0;
  let pictures = 0;
  for (const stage of stages) {
    const paths = addressesOf(stage, byAuthor);
    if (!paths.length) continue;

    let image = { url: `${SITE}/og-default.png`, width: 1200, height: 630, large: true };
    const png = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(stage.thumbnail ?? '');
    if (png) {
      await mkdir(join(dist, 'og'), { recursive: true });
      await writeFile(join(dist, 'og', `${stage.id}.png`), Buffer.from(png[1], 'base64'));
      // The stored thumbnail is square, THUMBNAIL_SIZE in src/stageImage.js.
      image = { url: `${SITE}/og/${stage.id}.png`, width: 240, height: 240, large: false };
      pictures += 1;
    }

    const html = pageFor(template, stageMeta(stage, { url: `${SITE}/${paths[0]}`, image }));
    for (const path of paths) {
      await mkdir(join(dist, path), { recursive: true });
      await writeFile(join(dist, path, 'index.html'), html);
      pages += 1;
    }
  }
  console.log(`og-pages: ${pages} pages for ${stages.length} stages, ${pictures} with their own picture.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => console.warn('og-pages failed, links get the default card:', error));
}
