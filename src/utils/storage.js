// Per-user local storage.
// Schema (all under one key for easy export later):
// {
//   currentUser: "Fisayo",
//   users: {
//     "Fisayo": {
//       examDate: "2026-04-29T09:00",   // ISO date+time (local) the user is sitting the exam
//       q: { [questionId]: { correct, attempts, last, ko? } },   // ko: opened the Korean text before answering
//       f: { [cardId]:   { status, last } },
//       quiz: { [section quiz id]: { correct, last } },   // kept apart from q, so it never counts as practice
//       runs: [ { setId, startedAt, finishedAt, durationMs, score, total, byDomain, answers } ],
//     }
//   }
// }

const STORAGE_KEY = 'kcna-progress-v2';
const LEGACY_KEY = 'kcna-progress-v1';
// { [user name]: time of import }: imported progress the synced copy does not
// have yet. Kept across reloads, so a pull cannot bring the old data back.
const UNSYNCED_KEY = 'kcna-unsynced-imports-v1';

function emptyUser() {
  return { examDate: null, q: {}, f: {}, runs: [], notes: [], reviewed: {}, flags: {}, quiz: {} };
}

function emptyStore() {
  return { currentUser: null, users: {} };
}

export function readStoreRaw() {
  return readStore();
}

export function writeStoreRaw(store) {
  writeStore({
    currentUser: store.currentUser ?? null,
    users: store.users ?? {},
  });
}

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        currentUser: parsed.currentUser ?? null,
        users: parsed.users ?? {},
      };
    }
    // One-shot migration from v1 (single anonymous user).
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const old = JSON.parse(legacy);
      return {
        currentUser: null,
        users: {
          __legacy: { examDate: null, q: old.q || {}, f: old.f || {}, runs: [], notes: [], reviewed: {}, flags: {}, quiz: {} },
        },
      };
    }
  } catch (err) {
    console.error('Failed to read store:', err);
  }
  return emptyStore();
}

// Returns false if the data could not be saved; the old data is then still there.
function writeStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch (err) {
    console.error('Failed to write store:', err);
    return false;
  }
}

export function getCurrentUser() {
  return readStore().currentUser;
}

export function listUsers() {
  const store = readStore();
  return Object.keys(store.users).filter(n => n !== '__legacy');
}

export function setCurrentUser(name) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const store = readStore();
  if (!store.users[trimmed]) {
    // If switching from legacy anonymous progress, migrate it under this name
    if (store.users.__legacy && Object.keys(store.users).length === 1) {
      store.users[trimmed] = store.users.__legacy;
      delete store.users.__legacy;
    } else {
      store.users[trimmed] = emptyUser();
    }
  }
  store.currentUser = trimmed;
  writeStore(store);
}

export function loadProgress(name) {
  if (!name) return emptyUser();
  const store = readStore();
  const user = store.users[name];
  if (!user) return emptyUser();
  return {
    examDate: user.examDate || null,
    q: user.q || {},
    f: user.f || {},
    runs: user.runs || [],
    notes: user.notes || [],
    reviewed: user.reviewed || {},
    flags: user.flags || {},
    quiz: user.quiz || {},
  };
}

export function saveProgress(name, state) {
  if (!name) return;
  const store = readStore();
  store.users[name] = {
    examDate: state.examDate || null,
    q: state.q || {},
    f: state.f || {},
    runs: state.runs || [],
    notes: state.notes || [],
    reviewed: state.reviewed || {},
    flags: state.flags || {},
    quiz: state.quiz || {},
  };
  writeStore(store);
}

// Replaces one user's progress with an imported one and makes that user current.
// `progress` must come from parseBackup. Returns false if it could not be saved,
// in which case nothing has changed.
export function importProgress(name, progress, { synced }) {
  const store = readStore();
  store.users[name] = progress;
  store.currentUser = name;
  if (!synced) return writeStore(store);

  const unsynced = readUnsyncedImports();
  // Mark first: saved but unmarked progress could be undone by the next pull.
  if (!writeUnsyncedImports({ ...unsynced, [name]: Date.now() })) return false;
  if (writeStore(store)) return true;
  writeUnsyncedImports(unsynced);
  return false;
}

export function readUnsyncedImports() {
  try {
    return JSON.parse(localStorage.getItem(UNSYNCED_KEY)) || {};
  } catch {
    return {};
  }
}

// Call once `pushed` (an earlier readUnsyncedImports result) is in the synced
// copy. Anything imported since then stays marked.
export function clearUnsyncedImports(pushed) {
  const left = Object.entries(readUnsyncedImports()).filter(([name, at]) => pushed[name] !== at);
  writeUnsyncedImports(Object.fromEntries(left));
}

function writeUnsyncedImports(imports) {
  try {
    if (Object.keys(imports).length === 0) localStorage.removeItem(UNSYNCED_KEY);
    else localStorage.setItem(UNSYNCED_KEY, JSON.stringify(imports));
    return true;
  } catch (err) {
    console.error('Failed to mark import as unsynced:', err);
    return false;
  }
}

export function clearProgress(name) {
  if (!name) return;
  const store = readStore();
  if (store.users[name]) {
    store.users[name] = emptyUser();
    writeStore(store);
  }
}

export function deleteUser(name) {
  const store = readStore();
  delete store.users[name];
  if (store.currentUser === name) store.currentUser = null;
  writeStore(store);
}
