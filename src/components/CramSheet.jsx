import { Fragment, memo, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChevronUp, List, X as XIcon } from 'lucide-react';
import Section from './Section';
import SectionQuiz, { QuizBadge } from './SectionQuiz';
import { T, fontBody, fontHead, fontMono } from '../utils/theme';
import { splitNotes } from '../utils/notes';
import { useKo, useKoToggle, KoButton } from '../utils/ko';
// Single source of truth for the cram sheet. Vite inlines it into the bundle
// at build time via `?raw`, so editing this file is the only step needed to
// update the in-app cram sheet.
import notes from '../data/study-notes.md?raw';

const quizOf = (heading) => {
  const number = /^## (\d+)\./.exec(heading)?.[1];
  return number ? `cram-${number}` : null;
};

// One block per heading, so each part can switch to Korean on its own.
// The last block of each `## ` section also gets that section's quiz.
let sectionQuiz = null;
const BLOCKS = splitNotes(notes).map((block, i, all) => {
  if (block.heading.startsWith('## ')) sectionQuiz = quizOf(block.heading);
  const endsSection = !all[i + 1] || all[i + 1].heading.startsWith('## ');
  return { ...block, quiz: endsSection ? sectionQuiz : null };
});

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

// The H2 headings make the table of contents.
const TOC = BLOCKS.filter((b) => b.heading.startsWith('## ')).map((b) => {
  const title = b.heading.slice(3).replace(/[*_`]/g, '');
  return { id: slugify(title), title, quiz: quizOf(b.heading) };
});

const components = {
  h2: ({ node, children, ...props }) => {
    const id = slugify(typeof children === 'string' ? children : (Array.isArray(children) ? children.join('') : ''));
    return (
      <h2
        id={id}
        style={{
          fontFamily: fontHead, fontSize: 24, fontWeight: 600,
          marginTop: 36, marginBottom: 12,
          paddingTop: 16, borderTop: `1px solid ${T.border}`,
          letterSpacing: '-0.01em',
        }}
        {...props}
      >
        {children}
      </h2>
    );
  },
  h3: ({ children, ...props }) => (
    <h3 style={{
      fontFamily: fontHead, fontSize: 18, fontWeight: 600,
      marginTop: 22, marginBottom: 10, color: T.text,
    }} {...props}>{children}</h3>
  ),
  h4: ({ children, ...props }) => (
    <h4 style={{
      fontFamily: fontMono, fontSize: 11, fontWeight: 600,
      letterSpacing: '0.15em', textTransform: 'uppercase',
      color: T.textDim, marginTop: 18, marginBottom: 8,
    }} {...props}>{children}</h4>
  ),
  p: ({ children, ...props }) => (
    <p style={{ fontSize: 14, lineHeight: 1.7, color: T.text, marginBottom: 12 }} {...props}>{children}</p>
  ),
  ul: ({ children, ...props }) => (
    <ul style={{ paddingLeft: 22, marginBottom: 14, color: T.text, fontSize: 14, lineHeight: 1.7 }} {...props}>
      {children}
    </ul>
  ),
  ol: ({ children, ...props }) => (
    <ol style={{ paddingLeft: 22, marginBottom: 14, color: T.text, fontSize: 14, lineHeight: 1.7 }} {...props}>
      {children}
    </ol>
  ),
  li: ({ children, ...props }) => (
    <li style={{ marginBottom: 4 }} {...props}>{children}</li>
  ),
  strong: ({ children, ...props }) => (
    <strong style={{ color: T.text, fontWeight: 600 }} {...props}>{children}</strong>
  ),
  em: ({ children, ...props }) => (
    <em style={{ color: T.textMuted, fontStyle: 'italic' }} {...props}>{children}</em>
  ),
  code: ({ inline, children, ...props }) => {
    if (inline === false) {
      return (
        <pre style={{
          background: T.bgRaised, border: `1px solid ${T.border}`,
          padding: 12, borderRadius: 4, overflowX: 'auto',
          fontFamily: fontMono, fontSize: 12, lineHeight: 1.5,
          marginBottom: 14,
        }}>
          <code {...props}>{children}</code>
        </pre>
      );
    }
    return (
      <code style={{
        fontFamily: fontMono, fontSize: 12,
        background: T.bgRaised, color: T.accent,
        padding: '1px 6px', borderRadius: 3,
      }} {...props}>{children}</code>
    );
  },
  pre: ({ children }) => <>{children}</>,
  blockquote: ({ children, ...props }) => (
    <blockquote style={{
      borderLeft: `3px solid ${T.primary}`,
      background: T.bgRaised,
      padding: '10px 14px',
      margin: '14px 0',
      color: T.textMuted, fontSize: 13, lineHeight: 1.6,
      borderRadius: 2,
    }} {...props}>{children}</blockquote>
  ),
  hr: () => (
    <hr style={{ border: 'none', borderTop: `1px solid ${T.border}`, margin: '28px 0' }} />
  ),
  table: ({ children, ...props }) => (
    <div style={{ overflowX: 'auto', marginBottom: 16 }}>
      <table style={{
        width: '100%', borderCollapse: 'collapse',
        background: T.bgRaised, border: `1px solid ${T.border}`,
        borderRadius: 4, overflow: 'hidden',
        fontSize: 13,
      }} {...props}>{children}</table>
    </div>
  ),
  thead: ({ children, ...props }) => (
    <thead style={{ background: T.bgCard, borderBottom: `1px solid ${T.border}` }} {...props}>{children}</thead>
  ),
  th: ({ children, ...props }) => (
    <th style={{
      textAlign: 'left', padding: '10px 12px',
      fontFamily: fontMono, fontSize: 10, fontWeight: 600,
      letterSpacing: '0.15em', textTransform: 'uppercase',
      color: T.textDim, borderBottom: `1px solid ${T.border}`,
    }} {...props}>{children}</th>
  ),
  td: ({ children, ...props }) => (
    <td style={{
      padding: '10px 12px', verticalAlign: 'top',
      color: T.text, lineHeight: 1.55,
      borderBottom: `1px solid ${T.border}`,
    }} {...props}>{children}</td>
  ),
  a: ({ children, href, ...props }) => (
    <a href={href} target={href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer"
       style={{ color: T.primary, textDecoration: 'underline' }} {...props}>{children}</a>
  ),
};

function Markdown({ children }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{children}</ReactMarkdown>;
}

// A table cannot show a Korean line under every English cell, so the whole part
// swaps language in place. The heading stays in English either way.
const NotesBlock = memo(function NotesBlock({ block }) {
  const ko = useKo('notes', block.heading);
  const koView = useKoToggle(block.heading, { enabled: !!ko?.body });
  // The page header already shows the H1.
  const heading = block.heading.startsWith('# ') ? '' : block.heading;

  return (
    <section>
      <div className="notes-head">
        {heading && <Markdown>{heading}</Markdown>}
        {ko?.body && <KoButton show={koView.show} onToggle={koView.toggle} />}
      </div>
      <div lang={koView.show ? 'ko' : 'en'} style={{ wordBreak: koView.show ? 'keep-all' : 'normal', overflowWrap: 'break-word' }}>
        <Markdown>{koView.show ? ko.body : block.body}</Markdown>
      </div>
    </section>
  );
});

export default function CramSheet({ quiz, updateQuiz }) {
  const [showToc, setShowToc] = useState(false);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setShowToc(false);
  };

  return (
    <div className="anim-in" style={{ position: 'relative' }}>
      <Section
        subtitle="Last-mile cheat sheet"
        title="Cram sheet"
      >
        <div style={{ fontSize: 14, lineHeight: 1.6, color: T.textMuted, marginBottom: 8 }}>
          Dense, exam-focused notes. Read once the night before, again the morning of.
          Trap callouts mark the places people lose points. Tap the menu icon for a section jump,
          or <span lang="ko">한글 보기</span> to switch one part to Korean.
          Each section ends with a short quiz on what you just read.
        </div>
      </Section>

      <div style={{
        background: T.bgCard, border: `1px solid ${T.border}`,
        borderRadius: 8, padding: '8px 24px 28px',
      }}>
        {BLOCKS.map((block) => (
          <Fragment key={block.heading}>
            <NotesBlock block={block} />
            {block.quiz && <SectionQuiz at={block.quiz} records={quiz} onAnswer={updateQuiz} />}
            {block.rule && <hr style={{ border: 'none', borderTop: `1px solid ${T.border}`, margin: '28px 0' }} />}
          </Fragment>
        ))}
      </div>

      {/* Floating TOC trigger (always visible) */}
      <button
        onClick={() => setShowToc(true)}
        title="Jump to section"
        style={{
          position: 'fixed', right: 20, bottom: 20, zIndex: 5,
          width: 44, height: 44, borderRadius: '50%',
          background: T.primary, color: T.bg, border: 'none',
          cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <List size={20} strokeWidth={2} />
      </button>

      {/* Back-to-top (only after scrolling) */}
      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Back to top"
          style={{
            position: 'fixed', right: 20, bottom: 76, zIndex: 5,
            width: 44, height: 44, borderRadius: '50%',
            background: T.bgRaised, color: T.text, border: `1px solid ${T.border}`,
            cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <ChevronUp size={20} strokeWidth={2} />
        </button>
      )}

      {/* TOC drawer, outside the page content: that sits below the header */}
      {showToc && createPortal(
        <div
          onClick={() => setShowToc(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 50,
            display: 'flex', justifyContent: 'flex-end',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: 320, height: '100%', overflowY: 'auto',
              background: T.bgCard, borderLeft: `1px solid ${T.border}`,
              padding: 22,
            }}
          >
            <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
              <div style={{
                fontFamily: fontMono, fontSize: 10, color: T.textDim,
                letterSpacing: '0.2em', textTransform: 'uppercase',
              }}>
                Sections
              </div>
              <button
                onClick={() => setShowToc(false)}
                style={{
                  background: 'transparent', border: 'none', color: T.textMuted,
                  cursor: 'pointer', padding: 4,
                }}
              >
                <XIcon size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {TOC.map(({ id, title, quiz: at }) => (
                <button
                  key={id}
                  onClick={() => scrollToSection(id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    background: 'transparent',
                    color: T.text, border: 'none', borderRadius: 4,
                    cursor: 'pointer',
                    fontFamily: fontBody, fontSize: 13, lineHeight: 1.4,
                    display: 'flex', alignItems: 'baseline', gap: 10,
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = T.bgRaised)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ flex: 1 }}>{title}</span>
                  <QuizBadge at={at} records={quiz} />
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
