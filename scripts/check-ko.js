// Checks src/data/ko/* (the Korean reading aid) against the English data.
//
//   npm run check:ko              report problems, exit 1 if there are any
//   npm run check:ko -- --stamp   record the current English text as translated
//
// Each entry stores `h`, a hash of the English it was translated from. If the
// English changes later the hash stops matching and the entry is reported as
// stale: update the Korean, then run with --stamp.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { splitNotes } from '../src/utils/notes.js';

const DATA = new URL('../src/data/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, DATA), 'utf8'));
const stamp = process.argv.includes('--stamp');

const KINDS = {
  questions: { text: ['q', 'expl'], lists: ['opts'] },
  concepts: { text: ['summary'], lists: ['points', 'traps'] },
  flashcards: { text: ['def'], lists: [] },
  'section-quiz': { text: ['q', 'expl'], lists: ['opts'] },
};

// Names a candidate must recognise in the English exam, so they stay in English.
const KEEP = [
  'Pod', 'Deployment', 'ReplicaSet', 'StatefulSet', 'DaemonSet', 'Job', 'CronJob', 'Service', 'Ingress',
  'ConfigMap', 'Secret', 'NetworkPolicy', 'EndpointSlice', 'ServiceAccount', 'PersistentVolume',
  'PersistentVolumeClaim', 'StorageClass', 'HorizontalPodAutoscaler', 'PodDisruptionBudget', 'ResourceQuota',
  'LimitRange', 'ClusterRole', 'RoleBinding', 'ClusterIP', 'NodePort', 'LoadBalancer', 'ExternalName',
  'etcd', 'kubelet', 'kube-proxy', 'kube-scheduler', 'kube-apiserver', 'kube-controller-manager', 'CoreDNS',
  'Prometheus', 'Grafana', 'OpenTelemetry', 'Jaeger', 'Fluentd', 'Fluent Bit', 'Helm', 'Argo CD', 'Flux',
  'Istio', 'Linkerd', 'Envoy', 'containerd', 'CRI-O', 'runc', 'Knative', 'KEDA', 'Harbor',
];
const NEGATIONS = ['NOT', 'LEAST', 'EXCEPT', 'FALSE', 'INCORRECT'];
const COMMAND = /^(kubectl|helm|docker|git|argocd|flux|kustomize)\b/;

// Korean writes many small numbers and all months as digits ("October" -> "10월").
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const spelledOut = (s) => new Set([
  ...WORDS.flatMap((w, i) => (new RegExp(`\\b${w}\\b`, 'i').test(s) ? [String(i)] : [])),
  ...MONTHS.flatMap((m, i) => (new RegExp(`\\b${m}[a-z]*\\.? \\d`, 'i').test(s) ? [String(i + 1)] : [])),
]);

const numbers = (s) => new Set(s.match(/\d+(?:\.\d+)*/g) || []);
const literals = (s) => new Set((s.match(/`[^`]+`/g) || []).map((x) => x.replace(/^`([A-Z]\w+)s`$/, '`$1`')));
const missing = (a, b) => [...a].filter((x) => !b.has(x));
const hashOf = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 8);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compare(en, ko) {
  const out = [];
  if (!/[가-힣]/.test(ko)) out.push('no Korean text');
  for (const [name, fn] of [['number', numbers], ['code', literals]]) {
    const lost = missing(fn(en), fn(ko));
    const added = missing(fn(ko), fn(en)).filter((x) => !spelledOut(en).has(x));
    if (lost.length) out.push(`${name} missing in Korean: ${lost.join(' ')}`);
    if (added.length) out.push(`${name} not in English: ${added.join(' ')}`);
  }
  for (const name of KEEP) {
    const plural = name.endsWith('y') ? `(?:${escapeRe(name)}|${escapeRe(name.slice(0, -1))}ies)` : `${escapeRe(name)}(?:e?s)?`;
    if (new RegExp(`(?<![\\w-])${plural}(?![\\w-]| [Mm]esh| [Pp]roxy| [Dd]iscovery| [Ll]evel| [Cc]atalog)`).test(en) && !ko.includes(name)) out.push(`name missing in Korean: ${name}`);
  }
  if ((en.match(/\*\*/g) || []).length !== (ko.match(/\*\*/g) || []).length) out.push('bold markers differ');
  return out;
}

let problems = 0;
const report = (id, field, message) => {
  problems += 1;
  console.log(`${id} ${field}: ${message}`);
};

for (const [kind, { text, lists }] of Object.entries(KINDS)) {
  const english = new Map(read(`${kind}.json`).map((x) => [x.id, x]));
  const korean = read(`ko/${kind}.json`);

  for (const [id, ko] of Object.entries(korean)) {
    const en = english.get(id);
    if (!en) { report(id, '-', 'no such id in the English data'); continue; }

    const hash = hashOf([...text, ...lists].map((f) => en[f]));
    if (stamp) ko.h = hash;
    else if (ko.h !== hash) report(id, '-', 'stale: the English changed after this was translated');

    for (const f of text) {
      if (!ko[f]) report(id, f, 'missing');
      else compare(en[f], ko[f]).forEach((m) => report(id, f, m));
    }
    for (const f of lists) {
      if (ko[f]?.length !== en[f].length) { report(id, f, `expected ${en[f].length} items`); continue; }
      en[f].forEach((s, i) => {
        if (ko[f][i] !== null) compare(s, ko[f][i]).forEach((m) => report(id, `${f}[${i}]`, m));
        // null means "reads the same in English", which only fits names and commands.
        else if (s.replace(/\s*\([^)]*\)/g, '').split(' / ').some((part) => part.split(/\s+/).length > 3) && !COMMAND.test(s)) report(id, `${f}[${i}]`, `untranslated: ${s}`);
      });
    }
    if (en.opts) {
      for (const word of NEGATIONS) {
        if (new RegExp(`\\b${word}\\b`).test(en.q) && !ko.q?.includes(word)) report(id, 'q', `negation lost: ${word}`);
      }
    }
  }

  if (stamp) writeFileSync(new URL(`ko/${kind}.json`, DATA), `${JSON.stringify(korean, null, 2)}\n`);
  console.log(`${kind}: ${Object.keys(korean).length} of ${english.size} translated`);
}

// The cram sheet is Markdown: compare it heading by heading.
{
  const file = (f) => readFileSync(new URL(f, DATA), 'utf8');
  const FENCE = /^```[\s\S]*?^```$/gm;
  const shape = (body) => {
    const plain = body.replace(FENCE, '');
    return {
      'table rows': (plain.match(/^\|/gm) || []).length,
      'list items': (plain.match(/^\s*(?:-|\d+\.) /gm) || []).length,
      // Comments inside a code block may be translated, the code may not.
      code: (body.match(FENCE) || []).join('\n').replace(/ +#.*$/gm, ''),
    };
  };

  const english = splitNotes(file('study-notes.md'));
  const korean = new Map(splitNotes(file('ko/study-notes.md')).map((b) => [b.heading, b]));
  const withText = english.filter((b) => b.body);

  for (const en of withText) {
    const ko = korean.get(en.heading);
    if (!ko?.body) { report('notes', en.heading, 'missing'); continue; }
    const hash = hashOf(en.body);
    if (stamp) ko.hash = hash;
    else if (ko.hash !== hash) report('notes', en.heading, 'stale: the English changed after this was translated');

    const [a, b] = [shape(en.body), shape(ko.body)];
    for (const key of Object.keys(a)) if (a[key] !== b[key]) report('notes', en.heading, `${key} differ: ${a[key]} / ${b[key]}`);
    compare(en.body.replace(FENCE, ''), ko.body.replace(FENCE, ''))
      .filter((m) => m !== 'bold markers differ')
      .forEach((m) => report('notes', en.heading, m));
  }
  const known = new Set(english.map((b) => b.heading));
  for (const heading of korean.keys()) if (!known.has(heading)) report('notes', heading, 'no such heading in the English notes');

  if (stamp) {
    const out = [...korean.values()].map((b) => [b.heading, b.hash && `<!-- en: ${b.hash} -->`, b.body && `\n${b.body}`].filter(Boolean).join('\n'));
    writeFileSync(new URL('ko/study-notes.md', DATA), `${out.join('\n\n')}\n`);
  }
  console.log(`notes: ${withText.filter((b) => korean.get(b.heading)?.body).length} of ${withText.length} translated`);
}

console.log(problems ? `${problems} problem(s)` : 'OK');
process.exitCode = problems ? 1 : 0;
