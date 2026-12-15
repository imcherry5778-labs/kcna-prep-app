import { useState, useEffect, useMemo } from 'react';
import { ChevronRight, Shuffle } from 'lucide-react';
import Card from './Card';
import Filters from './Filters';
import QuestionBody from './QuestionBody';
import { T, fontBody, fontHead, fontMono } from '../utils/theme';
import { shuffleArray, optionOrder } from '../utils/helpers';
import { useKo, useKoToggle } from '../utils/ko';
import config from '../data/config.json';
import QUESTIONS from '../data/questions.json';

const DOMAINS = config.domains;

// Right answer, but only after opening the Korean text.
const solvedWithKo = (status) => !!status?.correct && !!status.ko;

export default function FreePractice({ progress, updateQuestion, flagQuestion, unflagQuestion }) {
  const [domainFilter, setDomainFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [onlyKo, setOnlyKo] = useState(false);
  const [deck, setDeck] = useState([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  // Bumped every time a question is put on screen: reshuffles its options and
  // puts it back to English only.
  const [round, setRound] = useState(0);

  useEffect(() => {
    let filtered = QUESTIONS;
    if (domainFilter !== 'all') filtered = filtered.filter(q => q.d === domainFilter);
    if (sourceFilter !== 'all') filtered = filtered.filter(q => q.src === sourceFilter);
    if (onlyUnanswered) filtered = filtered.filter(q => !progress.q[q.id]);
    if (onlyWrong) filtered = filtered.filter(q => progress.q[q.id] && !progress.q[q.id].correct);
    if (onlyKo) filtered = filtered.filter(q => solvedWithKo(progress.q[q.id]));
    setDeck(filtered);
    setIdx(0);
    setSelected(null);
    setSubmitted(false);
    setRound(r => r + 1);
  }, [domainFilter, sourceFilter, onlyUnanswered, onlyWrong, onlyKo]);

  const current = deck[idx];
  const order = useMemo(() => (current ? optionOrder(current) : []), [current, round]);
  const ko = useKo('questions', current?.id);
  const koToggle = useKoToggle(round, { enabled: !!ko, shortcut: true });
  const koCount = Object.values(progress.q).filter(solvedWithKo).length;

  const submit = () => {
    if (selected === null || !current) return;
    const isCorrect = selected === current.correct;
    updateQuestion(current.id, {
      correct: isCorrect,
      attempts: (progress.q[current.id]?.attempts || 0) + 1,
      last: Date.now(),
      ...(koToggle.used ? { ko: true } : {}), // opened Korean before answering
    });
    setSubmitted(true);
  };

  const next = () => {
    if (idx + 1 < deck.length) {
      setIdx(idx + 1);
    } else {
      setIdx(0);
    }
    setSelected(null);
    setSubmitted(false);
    setRound(r => r + 1);
  };

  const shuffle = () => {
    setDeck(shuffleArray(deck));
    setIdx(0);
    setSelected(null);
    setSubmitted(false);
    setRound(r => r + 1);
  };

  if (deck.length === 0) {
    return (
      <div>
        <Filters
          domainFilter={domainFilter} setDomainFilter={setDomainFilter}
          sourceFilter={sourceFilter} setSourceFilter={setSourceFilter}
          onlyUnanswered={onlyUnanswered} setOnlyUnanswered={setOnlyUnanswered}
          onlyWrong={onlyWrong} setOnlyWrong={setOnlyWrong}
          onlyKo={onlyKo} setOnlyKo={setOnlyKo} koCount={koCount}
        />
        <Card style={{ textAlign: 'center', padding: 48 }}>
          <div style={{ fontFamily: fontHead, fontSize: 22, fontWeight: 500, color: T.textMuted }}>
            No questions match these filters.
          </div>
          <div style={{ fontSize: 13, color: T.textDim, marginTop: 8 }}>
            Try "All domains" / "All sources", or clear the unanswered/wrong toggles.
          </div>
        </Card>
      </div>
    );
  }

  const dom = DOMAINS[current.d];
  const priorStatus = progress.q[current.id];

  return (
    <div>
      <Filters
        domainFilter={domainFilter} setDomainFilter={setDomainFilter}
        sourceFilter={sourceFilter} setSourceFilter={setSourceFilter}
        onlyUnanswered={onlyUnanswered} setOnlyUnanswered={setOnlyUnanswered}
        onlyWrong={onlyWrong} setOnlyWrong={setOnlyWrong}
        onlyKo={onlyKo} setOnlyKo={setOnlyKo} koCount={koCount}
      />

      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div style={{ fontFamily: fontMono, fontSize: 12, color: T.textMuted, letterSpacing: '0.1em' }}>
          {idx + 1} / {deck.length} &nbsp;·&nbsp;{' '}
          <span style={{ color: dom.tone }}>{dom.short.toUpperCase()}</span>
          <span style={{ color: T.textDim, marginLeft: 8 }}>· {current.src}</span>
          {priorStatus && (
            <span style={{ color: priorStatus.correct ? T.correct : T.wrong, marginLeft: 10 }}>
              · previously {priorStatus.correct ? 'correct' : 'wrong'}{priorStatus.ko ? ' (한글)' : ''}
            </span>
          )}
        </div>
        <button
          onClick={shuffle}
          style={{
            padding: '6px 12px',
            background: 'transparent',
            color: T.textMuted,
            border: `1px solid ${T.border}`,
            borderRadius: 2,
            cursor: 'pointer',
            fontFamily: fontMono,
            fontSize: 11,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Shuffle size={12} /> Shuffle
        </button>
      </div>

      <Card style={{ padding: 28 }}>
        <QuestionBody
          question={current}
          order={order}
          selected={selected}
          submitted={submitted}
          onSelect={setSelected}
          ko={ko}
          koToggle={koToggle}
          flag={progress.flags?.[current.id]}
          onFlag={(reason) => flagQuestion(current.id, reason)}
          onUnflag={() => unflagQuestion(current.id)}
        />

        <div className="flex justify-end gap-2 mt-5">
          {!submitted ? (
            <button
              onClick={submit}
              disabled={selected === null}
              style={{
                padding: '10px 20px',
                background: selected === null ? T.border : T.primary,
                color: selected === null ? T.textDim : T.bg,
                border: 'none',
                borderRadius: 2,
                cursor: selected === null ? 'not-allowed' : 'pointer',
                fontFamily: fontBody,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: '0.02em',
              }}
            >
              Submit
            </button>
          ) : (
            <button
              onClick={next}
              style={{
                padding: '10px 20px',
                background: T.primary,
                color: T.bg,
                border: 'none',
                borderRadius: 2,
                cursor: 'pointer',
                fontFamily: fontBody,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: '0.02em',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {idx + 1 < deck.length ? 'Next' : 'Restart deck'} <ChevronRight size={14} />
            </button>
          )}
        </div>
      </Card>
    </div>
  );
}
