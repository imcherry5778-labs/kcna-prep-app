import { useState, useEffect, useRef } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import Card from './Card';
import Modal from './Modal';
import QuestionBody from './QuestionBody';
import { T, fontBody, fontHead, fontMono } from '../utils/theme';
import { optionOrder } from '../utils/helpers';
import { useKo, useKoToggle } from '../utils/ko';
import config from '../data/config.json';

const DOMAINS = config.domains;

const secondaryButton = {
  padding: '10px 16px',
  background: 'transparent',
  color: T.textMuted,
  border: `1px solid ${T.border}`,
  borderRadius: 2,
  cursor: 'pointer',
  fontFamily: fontBody,
  fontSize: 13,
  display: 'flex',
  alignItems: 'center',
  gap: 6,
};

const primaryButton = {
  ...secondaryButton,
  background: T.primary,
  color: T.bg,
  border: `1px solid ${T.primary}`,
  fontWeight: 600,
};

const disabledButton = { color: T.textDim, cursor: 'not-allowed' };

// An exam set without the clock: feedback and Korean on every question.
// Each submitted answer is saved right away; finishing only records the run.
export default function StudySession({
  set, questions, progress, updateQuestion,
  flagQuestion, unflagQuestion,
  onFinish, onLeave,
}) {
  const startedAtRef = useRef(Date.now());
  const stripRef = useRef(null);
  // Fixed for the whole session so options don't move when navigating back.
  const [orders] = useState(() => Object.fromEntries(questions.map(q => [q.id, optionOrder(q)])));
  const [answers, setAnswers] = useState({}); // submitted answers only
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null); // picked but not submitted yet
  // Bumped every time a question is put on screen, to go back to English only.
  const [visit, setVisit] = useState(0);
  // Questions where Korean was opened on an earlier visit.
  const [koOpened, setKoOpened] = useState({});
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);

  const current = questions[idx];
  const submitted = answers[current.id] !== undefined;
  const isLast = idx === questions.length - 1;
  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter(q => answers[q.id] === q.correct).length;
  const blankCount = questions.length - answeredCount;
  const dom = DOMAINS[current.d];

  const ko = useKo('questions', current.id);
  const koToggle = useKoToggle(visit, { enabled: !!ko, shortcut: !showFinishConfirm });

  // The strip scrolls on narrow screens; keep the current question visible in it.
  useEffect(() => {
    const strip = stripRef.current;
    const button = strip?.children[idx];
    if (button) strip.scrollTop = button.offsetTop - (strip.clientHeight - button.offsetHeight) / 2;
  }, [idx]);

  const goTo = (i) => {
    if (i === idx) return;
    if (koToggle.used) setKoOpened(k => ({ ...k, [current.id]: true }));
    setIdx(i);
    setSelected(null);
    setVisit(v => v + 1);
  };

  const submit = () => {
    if (selected === null || submitted) return;
    updateQuestion(current.id, {
      correct: selected === current.correct,
      attempts: (progress.q[current.id]?.attempts || 0) + 1,
      last: Date.now(),
      ...(koToggle.used || koOpened[current.id] ? { ko: true } : {}), // opened Korean before answering
    });
    setAnswers(a => ({ ...a, [current.id]: selected }));
  };

  const finish = () => onFinish({ startedAt: startedAtRef.current, answers, orders });
  const requestFinish = () => (blankCount > 0 ? setShowFinishConfirm(true) : finish());

  return (
    <div>
      {/* Study bar */}
      <div style={{
        background: T.bgRaised,
        border: `1px solid ${T.border}`,
        borderRadius: 2,
        padding: '12px 16px',
        marginBottom: 16,
      }}>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div style={{ fontFamily: fontMono, fontSize: 12, color: T.textMuted, letterSpacing: '0.1em' }}>
            <span style={{ color: T.primary }}>STUDY</span> · {set.name.toUpperCase()} · {idx + 1} / {questions.length}
            {' · '}{answeredCount} ANSWERED, {correctCount} CORRECT
          </div>
          <button
            onClick={requestFinish}
            style={{
              padding: '6px 14px',
              background: T.accent,
              color: T.bg,
              border: 'none',
              borderRadius: 2,
              cursor: 'pointer',
              fontFamily: fontMono,
              fontSize: 11,
              letterSpacing: '0.15em',
              textTransform: 'uppercase',
              fontWeight: 600,
            }}
          >
            Finish
          </button>
        </div>
      </div>

      {/* Question nav strip */}
      <div
        ref={stripRef}
        className="flex flex-wrap gap-1 mb-4"
        style={{ maxHeight: 72, overflowY: 'auto', position: 'relative' }}
      >
        {questions.map((q, i) => {
          const isCurrent = i === idx;
          let status = 'not answered';
          let bg = 'transparent';
          let color = T.textDim;
          let border = T.border;
          if (answers[q.id] !== undefined) {
            const right = answers[q.id] === q.correct;
            status = right ? 'correct' : 'wrong';
            bg = right ? T.correct : T.wrong;
            color = T.bg;
            border = bg;
          } else if (isCurrent) {
            color = T.text;
          }
          if (isCurrent) border = T.text;
          return (
            <button
              key={q.id}
              onClick={() => goTo(i)}
              title={`Question ${i + 1}: ${status}`}
              aria-label={`Question ${i + 1}: ${status}`}
              aria-current={isCurrent ? 'true' : undefined}
              style={{
                width: 28, height: 28,
                background: bg,
                color,
                border: `${isCurrent ? 2 : 1}px solid ${border}`,
                borderRadius: 2,
                cursor: 'pointer',
                fontFamily: fontMono,
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <Card style={{ padding: 28 }}>
        <div style={{ fontFamily: fontMono, fontSize: 11, color: dom.tone, letterSpacing: '0.1em', marginBottom: 12 }}>
          {dom.short.toUpperCase()}
        </div>

        <QuestionBody
          key={visit}
          question={current}
          order={orders[current.id]}
          selected={submitted ? answers[current.id] : selected}
          submitted={submitted}
          onSelect={setSelected}
          ko={ko}
          koToggle={koToggle}
          flag={progress.flags?.[current.id]}
          onFlag={(reason) => flagQuestion(current.id, reason)}
          onUnflag={() => unflagQuestion(current.id)}
        />

        <div className="flex flex-wrap justify-between gap-2 mt-5">
          <button
            onClick={() => goTo(idx - 1)}
            disabled={idx === 0}
            style={{ ...secondaryButton, ...(idx === 0 ? disabledButton : {}) }}
          >
            <ChevronLeft size={14} /> Previous
          </button>
          <div className="flex gap-2">
            {!submitted && (
              <button
                onClick={submit}
                disabled={selected === null}
                style={{
                  ...primaryButton,
                  ...(selected === null ? { ...disabledButton, background: T.border, borderColor: T.border } : {}),
                }}
              >
                Submit
              </button>
            )}
            <button
              onClick={isLast ? requestFinish : () => goTo(idx + 1)}
              style={submitted ? primaryButton : secondaryButton}
            >
              {isLast ? 'Finish' : 'Next'} <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </Card>

      <div className="flex justify-center mt-4">
        <button
          onClick={() => onLeave(answeredCount)}
          style={{
            padding: '6px 12px',
            background: 'transparent',
            color: T.textDim,
            border: `1px solid ${T.border}`,
            borderRadius: 2,
            cursor: 'pointer',
            fontFamily: fontMono,
            fontSize: 11,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
          }}
        >
          Leave without finishing
        </button>
      </div>

      <Modal open={showFinishConfirm} onClose={() => setShowFinishConfirm(false)} dim="rgba(0,0,0,0.6)">
        <div
          style={{
            background: T.bgCard, border: `1px solid ${T.border}`,
            borderRadius: 12, padding: 24, maxWidth: 420, width: '100%',
          }}
        >
          <div className="flex items-start gap-3 mb-3">
            <AlertTriangle size={20} style={{ color: T.accent, flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontFamily: fontHead, fontSize: 18, fontWeight: 600, marginBottom: 6 }}>
                Finish this study run?
              </div>
              <div style={{ fontSize: 13, color: T.textMuted, lineHeight: 1.55 }}>
                {answeredCount} of {questions.length} answered — the {blankCount} without a submitted answer will
                count as wrong in this run.
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button onClick={() => setShowFinishConfirm(false)} style={secondaryButton}>
              Keep going
            </button>
            <button onClick={finish} style={primaryButton}>
              Finish now
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
