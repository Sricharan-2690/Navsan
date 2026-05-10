import { useState, type KeyboardEvent } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { KbdHint } from '@/shared/ui/KbdHint';
import { cn } from '@/shared/ui/cn';
import {
  availableActions,
  availableEscalations,
  type DecisionAction,
} from '@/features/candidates/utils/availableActions';
import type { RecruiterActionType } from '@/shared/types/domain';

const ESCALATE_NOTE_MIN = 8;

const variantClass: Record<DecisionAction['variant'], string> = {
  primary: 'border-good-100 bg-good-50 text-good-700',
  secondary: 'border-good-100 bg-good-50/40 text-ink',
  danger: 'border-line bg-surface-2 text-ink',
  neutral: 'border-line bg-surface text-ink',
};

const variantInactive = 'border-line bg-surface text-ink hover:bg-surface-2';

export function DecisionPanel({
  status,
  suggestedAction,
  decision,
  setDecision,
  note,
  setNote,
  onConfirm,
  isPending,
  onEscalate,
  isEscalating,
  escalateOpen,
  setEscalateOpen,
}: {
  status?: string | null;
  suggestedAction: RecruiterActionType | null;
  decision: RecruiterActionType | null;
  setDecision: (action: RecruiterActionType | null) => void;
  note: string;
  setNote: (note: string) => void;
  onConfirm: () => void;
  isPending: boolean;
  onEscalate?: (note: string) => void;
  isEscalating?: boolean;
  escalateOpen?: boolean;
  setEscalateOpen?: (open: boolean) => void;
}) {
  const actions = availableActions(status);
  const escalations = availableEscalations(status);

  const isControlled = escalateOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const isEscalateOpen = isControlled ? !!escalateOpen : internalOpen;
  const updateEscalateOpen = (next: boolean) => {
    if (isControlled) setEscalateOpen?.(next);
    else setInternalOpen(next);
  };

  const [escalateNote, setEscalateNote] = useState('');

  if (actions.length === 0 && escalations.length === 0) return null;

  const isOverride = decision != null && suggestedAction != null && decision !== suggestedAction;
  const requiresNote = isOverride;
  const noteMissing = requiresNote && note.trim().length === 0;
  const submitDisabled = decision == null || isPending || noteMissing;

  const escalateNoteTrimmed = escalateNote.trim();
  const escalateNoteShort = escalateNoteTrimmed.length < ESCALATE_NOTE_MIN;
  const escalateSendDisabled = !!isEscalating || escalateNoteShort;

  const suggestedLabel = actions.find((a) => a.type === suggestedAction)?.label;

  function handleEscalateKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (!escalateSendDisabled && onEscalate) onEscalate(escalateNote);
    }
  }

  return (
    <section className="flex flex-col gap-3.5 rounded-md border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Decision
        </span>
        <KbdHint label="Submit (Shift + →)">⇧→</KbdHint>
      </div>

      {suggestedLabel && (
        <div className="flex items-start gap-2 rounded-md border border-good-100 bg-good-50/60 px-3 py-2">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-good-700" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-good-700">
              AI suggests
            </div>
            <div className="mt-0.5 text-[13px] font-medium text-ink">{suggestedLabel}</div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        {actions.map((a) => {
          const active = decision === a.type;
          const isSuggested = suggestedAction === a.type;
          return (
            <button
              key={a.type}
              type="button"
              onClick={() => setDecision(active ? null : a.type)}
              className={cn(
                'tb-focus flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-[13px] font-medium transition',
                active ? variantClass[a.variant] : variantInactive,
                isSuggested && !active ? 'ring-1 ring-good-100' : '',
              )}
            >
              <span>{a.label}</span>
              {a.hotkey && (
                <KbdHint label={`Press ${a.hotkey.toUpperCase()}`}>{a.hotkey.toUpperCase()}</KbdHint>
              )}
            </button>
          );
        })}
      </div>

      {actions.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={requiresNote ? 'Reason for override (required)…' : 'Note (optional)…'}
            rows={2}
            className={cn(
              'tb-focus resize-none rounded-md border bg-surface-2 px-3 py-2 text-[12.5px] text-ink outline-none placeholder:text-muted',
              noteMissing ? 'border-bad-100' : 'border-line',
            )}
          />
          {isOverride && (
            <div className="text-[11px] leading-snug text-muted">
              You're overriding the AI's suggestion. Reason will be saved with the action.
            </div>
          )}
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitDisabled}
            className="tb-focus flex w-full items-center justify-center gap-1.5 rounded-md border border-accent bg-accent px-3 py-2 text-[13px] font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? 'Saving…' : 'Confirm & next'}
            <span className="opacity-60">⇧→</span>
          </button>
        </div>
      )}

      {onEscalate && escalations.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          {!isEscalateOpen ? (
            <button
              type="button"
              onClick={() => updateEscalateOpen(true)}
              className="tb-focus flex items-center justify-between gap-2 rounded-md border border-warn-100 bg-warn-50 px-3 py-2 text-[13px] font-medium text-warn-700 transition hover:bg-warn-100/40"
            >
              <span className="inline-flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5" />
                Escalate to hiring manager
              </span>
              <KbdHint label="Press M">M</KbdHint>
            </button>
          ) : (
            <div className="flex flex-col gap-2 rounded-md border border-warn-100 bg-warn-50 p-2.5">
              <div className="text-[11.5px] font-semibold text-warn-700">
                Note for the hiring manager
              </div>
              <textarea
                value={escalateNote}
                onChange={(e) => setEscalateNote(e.target.value)}
                onKeyDown={handleEscalateKey}
                placeholder="Why is this candidate worth their time?"
                rows={3}
                className="tb-focus w-full resize-none rounded-md border border-line bg-surface px-2.5 py-2 text-[12.5px] text-ink outline-none placeholder:text-muted"
              />
              <div className="flex items-center justify-between text-[10.5px] text-muted">
                <span>{escalateNoteShort ? `Need at least ${ESCALATE_NOTE_MIN} characters` : 'Looks good'}</span>
                <span>⌘/Ctrl + ↵ to send</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateEscalateOpen(false);
                    setEscalateNote('');
                  }}
                  disabled={isEscalating}
                  className="tb-focus flex-1 rounded-md border border-line bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onEscalate(escalateNote)}
                  disabled={escalateSendDisabled}
                  className="tb-focus flex-1 rounded-md border border-accent bg-accent px-3 py-1.5 text-[12.5px] font-medium text-accent-ink transition hover:border-accent-hover hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isEscalating ? 'Sending…' : 'Send'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
