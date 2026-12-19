// Readable stage addresses: txokas.com/<handle>/stage/<slug>.
//
// A slug is made from the stage name when the stage is first saved and then
// kept, so renaming a stage does not break links already shared. Stages saved
// before slugs existed have none; for them the slug is worked out from the
// name on the fly (slugOf), so they get the same kind of address without a
// migration. Pure, no Firebase: also used by scripts/og-pages.mjs at build time.

export const MAX_SLUG = 60;

// "Castle of Doom!" -> "castle-of-doom", "Árbol Ñandú" -> "arbol-nandu".
export function slugify(name) {
  const slug = String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG)
    .replace(/-+$/, '');
  return slug || 'stage';
}

export const slugOf = (stage) => stage?.slug || slugify(stage?.name);

// `base`, or base-2, base-3… whichever is not in `taken`.
export function uniqueSlug(base, taken) {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = base.slice(0, MAX_SLUG - suffix.length) + suffix;
    if (!used.has(candidate)) return candidate;
  }
}

// The slug a stage being saved should get, unique among `others` (the
// author's other stages). A stored slug is kept. An older stage without one
// keeps the address it already had, from its name BEFORE this save.
export const slugForSave = (stage, name, others = []) =>
  stage?.slug || uniqueSlug(
    slugify(stage ? stage.name : name),
    others.filter((other) => other.id !== stage?.id).map(slugOf)
  );

// Which of an author's stages an address means: a stored slug first, then one
// worked out from a name (oldest first, as the older stage had it first), and
// finally a plain stage id, so /<handle>/stage/<id> works too.
export function findStageBySlug(stages, slug) {
  const oldestFirst = [...stages].sort(
    (a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0)
  );
  return oldestFirst.find((stage) => stage.slug === slug)
    || oldestFirst.find((stage) => !stage.slug && slugify(stage.name) === slug)
    || stages.find((stage) => stage.id === slug)
    || null;
}

// The address to link to: the readable one when the author has a handle, the
// stage id otherwise.
export const stagePath = (stage) =>
  (stage?.authorHandle
    ? `/${stage.authorHandle}/stage/${encodeURIComponent(slugOf(stage))}`
    : `/play/${stage?.id}`);
