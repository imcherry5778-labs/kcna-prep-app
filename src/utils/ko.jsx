import { useCallback, useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { T, fontBody } from './theme';
import { splitNotes } from './notes';

// Korean reading aid, one question, concept or section at a time. Questions and
// flashcards show it as a line underneath the English (Ko), so the exam wording
// stays in view. Concepts (koConcept) and the cram sheet switch language in place.
//
// Translations live in src/data/ko/ keyed by the same ids (or, for the cram
// sheet, the same headings) as the English data, and are loaded on demand so
// they never slow down the first paint.
// `npm run check:ko` verifies they still match the English.

const LOADERS = {
  questions: () => import('../data/ko/questions.json').then((m) => m.default),
  concepts: () => import('../data/ko/concepts.json').then((m) => m.default),
  flashcards: () => import('../data/ko/flashcards.json').then((m) => m.default),
  'section-quiz': () => import('../data/ko/section-quiz.json').then((m) => m.default),
  notes: () => import('../data/ko/study-notes.md?raw')
    .then((m) => Object.fromEntries(splitNotes(m.default).map((b) => [b.heading, b]))),
};
const cache = {};

// Returns the translation for one item, or null while loading / untranslated.
export function useKo(kind, id) {
  const [data, setData] = useState(cache[kind] || null);

  useEffect(() => {
    if (cache[kind]) return undefined;
    let alive = true;
    LOADERS[kind]()
      .then((loaded) => {
        cache[kind] = loaded;
        if (alive) setData(loaded);
      })
      .catch((err) => console.error('Failed to load Korean text:', err));
    return () => { alive = false; };
  }, [kind]);

  return data?.[id] || null;
}

const isTyping = (el) =>
  !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// Show/hide state that falls back to English whenever `key` changes.
// `used` stays true once Korean has been opened for the current key.
export function useKoToggle(key, { enabled = true, shortcut = false } = {}) {
  const [state, setState] = useState({ key, show: false, used: false });
  const current = state.key === key ? state : { key, show: false, used: false };

  const toggle = useCallback(() => {
    setState((s) => ({ key, show: s.key === key ? !s.show : true, used: true }));
  }, [key]);

  useEffect(() => {
    if (!shortcut || !enabled) return undefined;
    const onKey = (e) => {
      // `code` is the physical key, so this also works with a Korean IME on.
      if (e.code !== 'KeyK' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTyping(e.target)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcut, enabled, toggle]);

  return { show: enabled && current.show, used: current.used, toggle };
}

export function KoButton({ show, onToggle, shortcut = false }) {
  return (
    <button
      type="button"
      lang="ko"
      aria-pressed={show}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      style={{
        padding: '5px 10px',
        background: show ? T.accent : 'transparent',
        color: show ? T.bg : T.accent,
        border: `1px solid ${T.accent}`,
        borderRadius: 2,
        cursor: 'pointer',
        fontFamily: fontBody,
        fontSize: 12,
        fontWeight: 500,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        whiteSpace: 'nowrap',
      }}
    >
      <Languages size={12} /> {show ? '한글 숨기기' : '한글 보기'}{shortcut ? ' (K)' : ''}
    </button>
  );
}

// The concept with its text in Korean, for showing in place of the English.
// A null item reads the same in English.
export function koConcept(concept, ko) {
  const pick = (key) => concept[key]?.map((text, i) => ko[key]?.[i] ?? text);
  return { ...concept, summary: ko.summary, points: pick('points'), traps: pick('traps') };
}

// One Korean line under its English source. Renders nothing when hidden or when
// the English needs no translation (e.g. an option that is just "etcd").
export function Ko({ show, children, size = 14 }) {
  if (!show || !children) return null;
  return (
    <span
      lang="ko"
      style={{
        display: 'block',
        marginTop: 4,
        fontFamily: fontBody,
        fontSize: size,
        fontWeight: 400,
        fontStyle: 'normal',
        lineHeight: 1.6,
        letterSpacing: 0,
        color: T.accent,
        wordBreak: 'keep-all',
        overflowWrap: 'anywhere',
      }}
    >
      {children}
    </span>
  );
}
