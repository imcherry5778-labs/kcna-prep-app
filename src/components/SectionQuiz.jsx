import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, RotateCcw } from 'lucide-react';
import QuestionBody from './QuestionBody';
import { T, fontBody, fontHead, fontMono } from '../utils/theme';
import { optionOrder } from '../utils/helpers';
import { useKo, useKoToggle, KoButton } from '../utils/ko';
import { sectionQuestions, quizScore } from '../utils/quiz';

const buttonStyle = {
  padding: '9px 18px',
  background: T.primary,
  color: T.bg,
  border: `1px solid ${T.primary}`,
  borderRadius: 2,
  cursor: 'pointer',
  fontFamily: fontBody,
  fontSize: 13,
  fontWeight: 600,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
};
const quietStyle = { ...buttonStyle, background: 'transparent', color: T.textMuted, borderColor: T.border, fontWeight: 500 };
const disabledStyle = { ...buttonStyle, background: T.border, color: T.textDim, borderColor: T.border, cursor: 'not-allowed' };

// Saved score of a section, for lists of sections. Empty until a question was answered.
export function QuizBadge({ at, records }) {
  const { total, answered, correct } = quizScore(at, records);
  if (answered === 0) return null;
  return (
    <span style={{
      fontFamily: fontMono, fontSize: 10, letterSpacing: '0.1em', whiteSpace: 'nowrap',
      color: correct === total ? T.correct : T.textMuted,
    }}>
      QUIZ {correct}/{total}
    </span>
  );
}

// Recall questions below one section (see utils/quiz.js for `at`).
// records: progress.quiz. onAnswer(id, { correct, last }) saves one answer.
export default function SectionQuiz({ at, records, onAnswer }) {
  const questions = sectionQuestions(at);
  // Comes back where the user left off: answered questions are not asked again
  // until they choose a retry.
  const [deck, setDeck] = useState(() => questions.filter((q) => !records[q.id]));
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  // Bumped every time a question is put on screen: reshuffles its options and
  // puts it back to English only.
  const [round, setRound] = useState(0);
  const boxRef = useRef(null);

  const current = deck[idx];
  const order = useMemo(() => (current ? optionOrder(current) : []), [current, round]);
  const ko = useKo('section-quiz', current?.id);
  const koToggle = useKoToggle(round, { enabled: !!ko });

  // The box gets shorter when an explanation closes, so keep the next question in view.
  useEffect(() => {
    if (idx > 0) boxRef.current?.scrollIntoView({ block: 'nearest' });
  }, [idx]);

  if (questions.length === 0) return null;

  const show = (nextDeck, nextIdx) => {
    setDeck(nextDeck);
    setIdx(nextIdx);
    setSelected(null);
    setSubmitted(false);
    setRound(round + 1);
  };

  const submit = () => {
    onAnswer(current.id, { correct: selected === current.correct, last: Date.now() });
    setSubmitted(true);
  };

  const score = quizScore(at, records);
  const wrong = questions.filter((q) => records[q.id] && !records[q.id].correct);

  return (
    <div
      ref={boxRef}
      role="group"
      aria-label="Check yourself"
      style={{
        margin: '20px 0 8px',
        padding: 18,
        background: T.bg,
        border: `1px solid ${T.border}`,
        borderLeft: `3px solid ${T.primary}`,
        borderRadius: 2,
        scrollMargin: 16,
      }}
    >
      <div className="flex items-center justify-between flex-wrap gap-2" style={{ minHeight: 28, marginBottom: 12 }}>
        <div style={{
          fontFamily: fontMono, fontSize: 11, color: T.primary, fontWeight: 600,
          letterSpacing: '0.15em', textTransform: 'uppercase',
        }}>
          Check yourself{current && ` · ${questions.indexOf(current) + 1} / ${questions.length}`}
        </div>
        {ko && <KoButton show={koToggle.show} onToggle={koToggle.toggle} />}
      </div>

      {current ? (
        <>
          <QuestionBody
            inline
            question={current}
            order={order}
            selected={selected}
            submitted={submitted}
            onSelect={setSelected}
            ko={ko}
            koToggle={koToggle}
          />
          <div className="flex justify-end" style={{ marginTop: 16 }}>
            {submitted ? (
              <button onClick={() => show(deck, idx + 1)} style={buttonStyle}>
                {idx + 1 < deck.length ? 'Next' : 'See result'} <ChevronRight size={14} />
              </button>
            ) : (
              <button onClick={submit} disabled={selected === null} style={selected === null ? disabledStyle : buttonStyle}>
                Submit
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div style={{ fontFamily: fontHead, fontSize: 18, fontWeight: 500 }}>
            {score.correct} / {score.total} correct
          </div>
          <div className="flex flex-wrap gap-2">
            {wrong.length > 0 && (
              <button onClick={() => show(wrong, 0)} style={buttonStyle}>
                <RotateCcw size={13} /> Retry wrong ({wrong.length})
              </button>
            )}
            <button onClick={() => show(questions, 0)} style={quietStyle}>
              Do all again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
