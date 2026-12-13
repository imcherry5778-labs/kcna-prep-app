// Deterministically split src/data/questions.json into exam sets.
// - Practice exams: 60 questions each, mixed by the current KCNA domain weights.
//   As many as the question bank supports at that mix.
// - Review sets: everything left over, grouped by domain. These are not weighted
//   like the exam, so their scores don't predict an exam score.
// - Each question appears in exactly one set.
// Run: node scripts/generate-exam-sets.js

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const questions = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/data/questions.json'), 'utf8')
);

// Mulberry32 — tiny seeded PRNG for reproducible shuffles.
function seededRng(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = t;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SEED = 20260429; // just a stable number

// Questions per exam: 44 / 28 / 16 / 12 % of 60. Architecture and Observability
// are one 12% domain on the exam, so they share 7 questions and alternate 4/3.
const EXAM_SIZE = 60;
const examMix = (n) => ({
  k8s: 26,
  orch: 17,
  del: 10,
  arch: n % 2 ? 4 : 3,
  obs: n % 2 ? 3 : 4,
});

const REVIEW_MAX = 40; // split leftovers of one domain into sets no larger than this
const REVIEW_MIN = 20; // domains with fewer leftovers are merged into one mixed set
const DOMAIN_NAMES = {
  k8s: 'Fundamentals',
  orch: 'Orchestration',
  del: 'Delivery',
  arch: 'Architecture',
  obs: 'Observability',
};

const rng = seededRng(SEED);

// One shuffled queue per domain; sets take questions off the front.
const queue = Object.fromEntries(Object.keys(DOMAIN_NAMES).map(d => [d, []]));
for (const q of questions) {
  if (!queue[q.d]) throw new Error(`${q.id}: unknown domain "${q.d}"`);
  queue[q.d].push(q.id);
}
for (const d of Object.keys(queue)) queue[d] = shuffle(queue[d], rng);

const sets = [];
const addSet = (id, name, kind, ids) => {
  // Shuffle the set itself so domains are interleaved, not grouped.
  const questionIds = shuffle(ids, rng);
  sets.push({ id, name, kind, size: questionIds.length, questionIds });
};

// Practice exams, until some domain can't fill its share.
for (let n = 1; ; n++) {
  const mix = Object.entries(examMix(n));
  if (mix.some(([d, take]) => queue[d].length < take)) break;
  const ids = mix.flatMap(([d, take]) => queue[d].splice(0, take));
  if (ids.length !== EXAM_SIZE) throw new Error(`Exam ${n} has ${ids.length} questions`);
  addSet(`exam-${n}`, `Practice Exam ${n}`, 'exam', ids);
}

// Review sets from what is left.
const mixed = [];
for (const [d, rest] of Object.entries(queue)) {
  if (rest.length < REVIEW_MIN) {
    mixed.push(...rest);
    continue;
  }
  const parts = Math.ceil(rest.length / REVIEW_MAX);
  for (let i = 0; i < parts; i++) {
    const ids = rest.filter((_, j) => j % parts === i);
    const suffix = parts > 1 ? ` ${i + 1}` : '';
    addSet(`review-${d}${parts > 1 ? `-${i + 1}` : ''}`, `${DOMAIN_NAMES[d]} Review${suffix}`, 'review', ids);
  }
}
if (mixed.length) addSet('review-mixed', 'Mixed Review', 'review', mixed);

// Sanity checks
const allIds = sets.flatMap(s => s.questionIds);
const uniqueIds = new Set(allIds);
if (allIds.length !== questions.length || uniqueIds.size !== questions.length) {
  throw new Error(
    `Partition invariant broken: ${allIds.length} slots, ${uniqueIds.size} unique, ${questions.length} source questions`
  );
}

const out = {
  generatedAt: new Date().toISOString(),
  seed: SEED,
  totalQuestions: questions.length,
  sets,
};

fs.writeFileSync(
  path.join(ROOT, 'src/data/exam-sets.json'),
  JSON.stringify(out, null, 2)
);

console.log(`Wrote ${sets.length} sets:`);
for (const s of sets) console.log(`  ${s.id}: ${s.name} — ${s.size} questions`);
