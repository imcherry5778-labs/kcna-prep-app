import { AlertTriangle } from 'lucide-react';
import Card from './Card';
import Modal from './Modal';
import { T, fontBody, fontHead, fontMono } from '../utils/theme';

const ROWS = [
  ['Answered questions', (p) => Object.keys(p.q).length],
  ['Section quiz answers', (p) => Object.keys(p.quiz).length],
  ['Runs', (p) => p.runs.length],
  ['Notes', (p) => p.notes.length],
];

const buttonStyle = {
  padding: '10px 18px',
  background: 'transparent',
  color: T.textMuted,
  border: `1px solid ${T.border}`,
  borderRadius: 2,
  cursor: 'pointer',
  fontFamily: fontBody,
  fontSize: 13,
};

const cellStyle = { padding: '8px 0 8px 12px', textAlign: 'right', borderTop: `1px solid ${T.border}` };

// Asks before an import replaces anything, or says why a file was refused.
// backup: { user, exportedAt, progress } from backup.js, or null when refused
// existing: progress now saved for backup.user, or null if there is none
export default function ImportDialog({ backup, error, existing, currentUser, synced, onConfirm, onClose }) {
  return (
    <Modal open onClose={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Import progress" style={{ width: '100%', maxWidth: 480 }}>
        <Card style={{ padding: 28, borderRadius: 12 }}>
          <div style={{ fontFamily: fontHead, fontSize: 20, fontWeight: 600, marginBottom: 14 }}>
            {backup ? 'Import this progress?' : 'Import failed'}
          </div>

          {backup && (
            <>
              <div style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 14, overflowWrap: 'anywhere' }}>
                <strong>{backup.user}</strong>
                <div style={{ fontFamily: fontMono, fontSize: 11, color: T.textMuted }}>
                  Exported {new Date(backup.exportedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                </div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, marginBottom: 16 }}>
                <thead>
                  <tr style={{ fontFamily: fontMono, fontSize: 11, color: T.textMuted }}>
                    <td />
                    <th scope="col" style={{ ...cellStyle, borderTop: 'none', fontWeight: 500 }}>Saved now</th>
                    <th scope="col" style={{ ...cellStyle, borderTop: 'none', fontWeight: 500 }}>In the file</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(([label, count]) => (
                    <tr key={label}>
                      <th scope="row" style={{ ...cellStyle, padding: '8px 0', textAlign: 'left', fontWeight: 400 }}>{label}</th>
                      <td style={{ ...cellStyle, color: T.textMuted }}>{existing ? count(existing) : '—'}</td>
                      <td style={{ ...cellStyle, fontWeight: 600 }}>{count(backup.progress)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ fontSize: 13, color: T.textMuted, lineHeight: 1.6, marginBottom: 16, overflowWrap: 'anywhere' }}>
                {existing
                  ? `Everything saved for "${backup.user}" in this browser will be replaced, including the exam date, flashcards, reviewed concepts and flags. This cannot be undone.`
                  : `"${backup.user}" has no progress in this browser yet, so nothing here will be replaced.`}
                {currentUser && currentUser !== backup.user && ` You will be switched from "${currentUser}" to "${backup.user}".`}
              </div>

              {synced && (
                <div className="flex items-start gap-2" style={{ fontSize: 13, color: T.accent, lineHeight: 1.6, marginBottom: 16 }}>
                  <AlertTriangle size={14} style={{ marginTop: 4, flexShrink: 0 }} />
                  <span>Sync is on, so the synced copy in your GitHub Gist will be replaced too, and your other devices will receive it.</span>
                </div>
              )}
            </>
          )}

          {error && (
            <div role="alert" style={{
              background: 'rgba(201, 104, 104, 0.08)',
              border: `1px solid ${T.wrong}`,
              borderRadius: 2, padding: 12, marginBottom: 16,
              fontSize: 13, lineHeight: 1.6, overflowWrap: 'anywhere',
            }}>
              {error} Nothing was changed.
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button autoFocus onClick={onClose} style={buttonStyle}>
              {backup ? 'Cancel' : 'Close'}
            </button>
            {backup && (
              <button
                onClick={onConfirm}
                style={{ ...buttonStyle, background: T.primary, color: T.bg, borderColor: T.primary, fontWeight: 600 }}
              >
                {existing ? 'Replace and import' : 'Import'}
              </button>
            )}
          </div>
        </Card>
      </div>
    </Modal>
  );
}
