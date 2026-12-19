// The link-preview page for a stage: which addresses it lives at, and the
// <meta> tags social sites read. Pure; scripts/og-pages.mjs does the I/O.
import { HANDLE_PATTERN } from './handles.js';
import { findStageBySlug, slugOf } from './stageUrls.js';

// Anything written into a path comes from a public database, so only plain
// names are accepted: no "..", no slashes.
export const SAFE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SAFE_ID = /^[A-Za-z0-9]{1,64}$/;

export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export function stageMeta(stage, { url, image }) {
  const title = `${stage.name || 'A stage'} · Txokas`;
  const by = stage.authorHandle ? ` by ${stage.authorHandle}` : '';
  const description = stage.description?.trim()
    || `A Txokas stage${by}. Can you ring the bell?`;
  const tags = [
    ['property', 'og:site_name', 'Txokas'],
    ['property', 'og:type', 'website'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:image', image.url],
    ['property', 'og:image:width', image.width],
    ['property', 'og:image:height', image.height],
    ['name', 'twitter:card', image.large ? 'summary_large_image' : 'summary'],
    ['name', 'description', description],
  ];
  return {
    title,
    html: tags.map(([kind, key, value]) => `    <meta ${kind}="${key}" content="${escapeHtml(value)}" />`).join('\n'),
  };
}

export function pageFor(template, meta) {
  // The original description goes: the block below carries the stage's own.
  const page = template
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(meta.title)}</title>`)
    .replace(/\n\s*<meta name="description"[^>]*>/, '');
  const start = page.indexOf('<!-- og:start');
  const end = page.indexOf('<!-- og:end -->');
  if (start < 0 || end < 0) throw new Error('dist/index.html has lost its og:start / og:end markers');
  return page.slice(0, start)
    + `<!-- og:start (written by scripts/og-pages.mjs) -->\n${meta.html}\n    `
    + page.slice(end);
}

// The page addresses of each stage: the readable one only where that address
// really leads to this stage (an older stage sharing a name with an older one
// does not get it), and always /play/<id>.
export function addressesOf(stage, byAuthor) {
  const paths = SAFE_ID.test(stage.id) ? [`play/${stage.id}`] : [];
  const handle = stage.authorHandle;
  const slug = slugOf(stage);
  if (handle && HANDLE_PATTERN.test(handle) && SAFE_SLUG.test(slug)
      && findStageBySlug(byAuthor.get(stage.userId) ?? [], slug)?.id === stage.id) {
    paths.unshift(`${handle}/stage/${slug}`);
  }
  return paths;
}
