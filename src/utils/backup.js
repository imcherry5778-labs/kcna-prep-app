// Progress backup files: export, and the checks an import has to pass.
// Nothing here touches the DOM or localStorage, so it can be tested with Node.
//
// File format (version 1):
// {
//   app: "kcna-prep-app",
//   version: 1,
//   exportedAt: "2026-04-29T09:00:00.000Z",
//   user: "Fisayo",
//   progress: { examDate, q, f, runs, notes, reviewed, flags, quiz }   // see storage.js
// }

const APP_ID = 'kcna-prep-app';
const FORMAT_VERSION = 1;
// localStorage holds about 5M characters, at most 3 bytes each in UTF-8, so
// any progress the app can store fits.
const MAX_FILE_BYTES = 16 * 1024 * 1024;

export function serializeBackup(user, progress, now = new Date()) {
  const { examDate, q, f, runs, notes, reviewed, flags, quiz } = progress;
  return JSON.stringify({
    app: APP_ID,
    version: FORMAT_VERSION,
    exportedAt: now.toISOString(),
    user,
    progress: { examDate, q, f, runs, notes, reviewed, flags, quiz },
  });
}

export function backupFileName(user, now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  // Keep letters of any script (Korean included), replace everything else.
  const safe = [...user.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-')]
    .slice(0, 40).join('')
    .replace(/^-+|-+$/g, '');
  return `kcna-progress-${safe || 'user'}-${date}.json`;
}

// Every error thrown by readBackupFile / parseBackup has a message meant for the user.
export async function readBackupFile(file, domains) {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('This file is too large to be a KCNA progress file.');
  }
  let text;
  try {
    text = await file.text();
  } catch {
    throw new Error('This file could not be read.');
  }
  return parseBackup(text, domains);
}

// `domains` is the domain map from config.json. Returns { user, exportedAt, progress }.
export function parseBackup(text, domains) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This is not a KCNA progress file: it does not contain valid JSON.');
  }
  if (!isObject(data) || data.app !== APP_ID) {
    throw new Error('This is not a KCNA progress file. Choose a file made with the Export button.');
  }
  if (Number.isInteger(data.version) && data.version > FORMAT_VERSION) {
    throw new Error('This file was made by a newer version of the app. Reload the page to update, then try again.');
  }
  check(data.version === FORMAT_VERSION, 'version', data.version);
  check(isDate(data.exportedAt), 'exportedAt', data.exportedAt);
  check(isUserName(data.user), 'user', data.user);
  check(isObject(data.progress), 'progress', data.progress);

  // Files exported before the section quizzes existed have no `quiz`.
  const { examDate, q, f, runs, notes, reviewed, flags, quiz = {} } = data.progress;

  check(examDate === null || isDate(examDate), 'examDate', examDate);

  checkMap(q, 'q', (s, at) => {
    check(isObject(s), at, s);
    check(typeof s.correct === 'boolean', `${at}.correct`, s.correct);
    check(isOptional(s.attempts, isCount), `${at}.attempts`, s.attempts);
    check(isOptional(s.last, Number.isFinite), `${at}.last`, s.last);
    check(isOptional(s.ko, isBoolean), `${at}.ko`, s.ko);
  });

  checkMap(f, 'f', (s, at) => {
    check(isObject(s), at, s);
    check(isString(s.status), `${at}.status`, s.status);
    check(isOptional(s.last, Number.isFinite), `${at}.last`, s.last);
  });

  check(Array.isArray(runs), 'runs', runs);
  runs.forEach((run, i) => checkRun(run, `runs[${i}]`, domains));

  check(Array.isArray(notes), 'notes', notes);
  notes.forEach((note, i) => {
    const at = `notes[${i}]`;
    check(isObject(note), at, note);
    check(isString(note.id) && isSafeKey(note.id), `${at}.id`, note.id);
    check(isString(note.title), `${at}.title`, note.title);
    check(isString(note.body), `${at}.body`, note.body);
    check(isDomain(note.d, domains), `${at}.d`, note.d);
    check(isOptional(note.summary, isString), `${at}.summary`, note.summary); // shown if present
    check(isOptional(note.created, Number.isFinite), `${at}.created`, note.created);
    check(isOptional(note.updated, Number.isFinite), `${at}.updated`, note.updated);
  });

  checkMap(reviewed, 'reviewed', (at, where) => check(Number.isFinite(at), where, at));

  checkMap(flags, 'flags', (flag, at) => {
    check(isObject(flag), at, flag);
    check(isString(flag.reason), `${at}.reason`, flag.reason);
    check(isOptional(flag.at, Number.isFinite), `${at}.at`, flag.at);
  });

  checkMap(quiz, 'quiz', (s, at) => {
    check(isObject(s), at, s);
    check(isBoolean(s.correct), `${at}.correct`, s.correct);
    check(isOptional(s.last, Number.isFinite), `${at}.last`, s.last);
  });

  return {
    user: data.user,
    exportedAt: data.exportedAt,
    progress: { examDate, q, f, runs, notes, reviewed, flags, quiz },
  };
}

// Fields not listed here are kept as they are.
function checkRun(run, at, domains) {
  check(isObject(run), at, run);
  check(isString(run.setId), `${at}.setId`, run.setId);
  check(isString(run.setName), `${at}.setName`, run.setName);
  check(isOptional(run.mode, isString), `${at}.mode`, run.mode);
  check(Number.isFinite(run.startedAt), `${at}.startedAt`, run.startedAt);
  check(Number.isFinite(run.finishedAt), `${at}.finishedAt`, run.finishedAt);
  check(Number.isFinite(run.durationMs), `${at}.durationMs`, run.durationMs);
  check(isCount(run.total) && run.total > 0, `${at}.total`, run.total);
  check(isCount(run.score) && run.score <= run.total, `${at}.score`, run.score);

  checkMap(run.byDomain, `${at}.byDomain`, (s, where, key) => {
    check(isDomain(key, domains) && isObject(s), where, s);
    check(isCount(s.total) && s.total > 0, `${where}.total`, s.total);
    check(isCount(s.correct) && s.correct <= s.total, `${where}.correct`, s.correct);
  });

  checkMap(run.answers, `${at}.answers`, (a, where) => {
    check(isObject(a), where, a);
    check(a.picked === null || isCount(a.picked), `${where}.picked`, a.picked);
    check(isBoolean(a.correct), `${where}.correct`, a.correct);
    check(isOptional(a.order, isOrder), `${where}.order`, a.order);
  });
  check(Object.keys(run.answers).length > 0, `${at}.answers`, run.answers);
}

function check(ok, where, value) {
  if (ok) return;
  const name = where.length > 80 ? `${where.slice(0, 80)}…` : where;
  throw new Error(
    `This progress file is damaged or was edited: "${name}" ${value === undefined ? 'is missing' : 'has an invalid value'}.`
  );
}

function checkMap(map, where, checkEntry) {
  check(isObject(map), where, map);
  for (const [key, value] of Object.entries(map)) {
    const at = `${where}.${key}`;
    check(isSafeKey(key), at, value);
    checkEntry(value, at, key);
  }
}

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v) => typeof v === 'string';
const isBoolean = (v) => typeof v === 'boolean';
const isCount = (v) => Number.isInteger(v) && v >= 0;
const isOptional = (v, test) => v === undefined || test(v);
const isDate = (v) => isString(v) && /^\d{4}-\d{2}-\d{2}(T|$)/.test(v) && !Number.isNaN(Date.parse(v));
const isDomain = (v, domains) => isString(v) && Object.hasOwn(domains, v);
// A display order has to contain every option index exactly once.
const isOrder = (v) => Array.isArray(v) && new Set(v).size === v.length &&
  v.every(i => isCount(i) && i < v.length);
// The app looks ids up in plain objects, where names like "constructor" always exist.
const isSafeKey = (key) => !(key in {});
// __legacy is reserved by storage.js; __proto__ cannot be stored as a normal key.
const isUserName = (v) => isString(v) && v !== '' && v === v.trim() && v !== '__proto__' && v !== '__legacy';
