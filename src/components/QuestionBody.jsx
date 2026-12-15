import { Check, X } from 'lucide-react';
import RelatedConcepts from './RelatedConcepts';
import FlagButton from './FlagButton';
import { T, fontBody, fontHead, fontMono } from '../utils/theme';
import { KoButton, Ko } from '../utils/ko';

// One question with instant feedback: Korean button, question, options and,
// once submitted, the explanation. Shared by Free practice, study mode and the
// section quizzes. `inline` is for a quiz below the text it asks about: smaller,
// without related concepts or a flag, and the caller places the Korean button.
export default function QuestionBody({
  question, order, selected, submitted, onSelect,
  ko, koToggle,
  flag, onFlag, onUnflag,
  inline = false,
}) {
  return (
    <>
      {ko && !inline && (
        <div className="flex justify-end mb-3">
          <KoButton show={koToggle.show} onToggle={koToggle.toggle} shortcut />
        </div>
      )}
      <div style={{
        fontFamily: fontHead, fontSize: inline ? 17 : 21, fontWeight: 500, lineHeight: 1.4,
        marginBottom: inline ? 16 : 24, letterSpacing: '-0.005em',
      }}>
        {question.q}
        <Ko show={koToggle.show} size={15}>{ko?.q}</Ko>
      </div>

      <div className="flex flex-col gap-2">
        {order.map((i, pos) => {
          const opt = question.opts[i];
          const isSelected = selected === i;
          const isCorrect = submitted && i === question.correct;
          const isWrong = submitted && isSelected && i !== question.correct;
          let bg = T.bgRaised;
          let border = T.border;
          if (submitted) {
            if (isCorrect) { bg = 'rgba(156, 175, 136, 0.1)'; border = T.correct; }
            else if (isWrong) { bg = 'rgba(201, 104, 104, 0.1)'; border = T.wrong; }
          } else if (isSelected) {
            bg = 'rgba(122, 184, 178, 0.1)';
            border = T.primary;
          }

          return (
            <button
              key={i}
              onClick={() => !submitted && onSelect(i)}
              disabled={submitted}
              style={{
                padding: '14px 16px',
                background: bg,
                border: `1px solid ${border}`,
                borderRadius: 2,
                color: T.text,
                textAlign: 'left',
                cursor: submitted ? 'default' : 'pointer',
                fontFamily: fontBody,
                fontSize: 14,
                lineHeight: 1.5,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                transition: 'all 0.15s',
              }}
            >
              <span style={{
                fontFamily: fontMono,
                fontSize: 11,
                color: isCorrect ? T.correct : isWrong ? T.wrong : T.textDim,
                fontWeight: 600,
                marginTop: 2,
                minWidth: 16,
              }}>
                {String.fromCharCode(65 + pos)}
              </span>
              <span style={{ flex: 1 }}>{opt}<Ko show={koToggle.show}>{ko?.opts[i]}</Ko></span>
              {isCorrect && <Check size={16} style={{ color: T.correct, marginTop: 2 }} />}
              {isWrong && <X size={16} style={{ color: T.wrong, marginTop: 2 }} />}
            </button>
          );
        })}
      </div>

      {submitted && (
        <div
          className="anim-in"
          style={{
            marginTop: 20,
            padding: 16,
            background: T.bgRaised,
            border: `1px solid ${T.border}`,
            borderLeft: `3px solid ${selected === question.correct ? T.correct : T.wrong}`,
            borderRadius: 2,
          }}
        >
          <div style={{
            fontFamily: fontMono, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase',
            color: selected === question.correct ? T.correct : T.wrong, marginBottom: 8,
          }}>
            {selected === question.correct ? 'Correct' : 'Not quite'}
          </div>
          <div style={{ fontSize: 14, lineHeight: 1.6, color: T.text }}>
            {question.expl}
            <Ko show={koToggle.show}>{ko?.expl}</Ko>
          </div>
          {!inline && (
            <>
              <FlagButton
                flag={flag}
                onFlag={onFlag}
                onUnflag={onUnflag}
              />
              <RelatedConcepts question={question} />
            </>
          )}
        </div>
      )}
    </>
  );
}
