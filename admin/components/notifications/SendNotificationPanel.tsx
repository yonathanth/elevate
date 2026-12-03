'use client';

import { useEffect, useState } from 'react';
import { MESSAGE_AUDIENCE_LABELS, MessageAudience, notificationsApi } from '@/lib/api';
import { notifyNotificationsChanged } from '@/lib/notifications';
import Icon from '@/components/ui/Icon';
import Modal, { Chip, ChipGroup } from '@/components/ui/Modal';

const AUDIENCES = Object.keys(MESSAGE_AUDIENCE_LABELS) as MessageAudience[];

/**
 * Admins and supervisors write a message to the team. It appears in
 * their notifications and is pushed to their devices; each send is in the audit log.
 */
export default function SendNotificationPanel() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  return (
    <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter px-4 py-3 flex items-center gap-3">
      <Icon name="campaign" className="text-primary text-xl shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-white text-sm font-semibold">Send a notification</p>
        <p className={`text-xs truncate ${sent ? 'text-emerald-400' : 'text-white/50'}`}>{sent ?? 'Message the team'}</p>
      </div>
      <button
        onClick={() => {
          setSent(null);
          setOpen(true);
        }}
        className="h-9 px-4 inline-flex items-center gap-1.5 bg-primary text-black rounded-lg text-sm font-medium hover:bg-primary/90 shrink-0"
      >
        <Icon name="edit" className="text-base" />
        Write
      </button>
      {open && (
        <ComposeModal
          onClose={() => setOpen(false)}
          onSent={(text) => {
            setSent(text);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function ComposeModal({ onClose, onSent }: { onClose: () => void; onSent: (text: string) => void }) {
  const [audience, setAudience] = useState<MessageAudience>('all_staff');
  const [counted, setCounted] = useState<{ audience: MessageAudience; count: number } | null>(null);
  const count = counted?.audience === audience ? counted.count : null;
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    notificationsApi
      .audience(audience)
      .then((r) => alive && setCounted({ audience, count: r.count }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [audience]);

  const ready = !!title.trim() && !!body.trim() && count !== 0;

  const send = async () => {
    if (!ready) return;
    setSending(true);
    setError(null);
    try {
      const r = await notificationsApi.send({ title: title.trim(), body: body.trim(), audience });
      notifyNotificationsChanged();
      onSent(`Sent to ${r.recipients} ${r.recipients === 1 ? 'person' : 'people'}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sending failed');
      setSending(false);
    }
  };

  const field =
    'w-full px-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:border-primary/50';

  return (
    <Modal
      title="New notification"
      onClose={onClose}
      footer={
        <>
          <span className={`flex-1 text-sm ${error ? 'text-red-400' : 'text-white/50'}`}>
            {error ?? (count == null ? 'Counting…' : count === 0 ? 'Nobody to send to' : '')}
          </span>
          <button
            onClick={onClose}
            className="h-10 px-4 bg-surface-dark-lighter text-white/80 rounded-lg hover:text-white"
          >
            Cancel
          </button>
          <button
            onClick={send}
            disabled={sending || !ready || count == null}
            className="h-10 px-5 inline-flex items-center gap-1.5 bg-primary text-black rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            <Icon name="send" className="text-base" />
            {sending ? 'Sending…' : count ? `Send to ${count} ${count === 1 ? 'person' : 'people'}` : 'Send'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <ChipGroup title="Send to">
          {AUDIENCES.map((a) => (
            <Chip key={a} on={audience === a} onClick={() => setAudience(a)}>
              {MESSAGE_AUDIENCE_LABELS[a]}
            </Chip>
          ))}
        </ChipGroup>
        <div>
          <label htmlFor="notify-title" className="block text-white/45 text-[11px] font-semibold uppercase tracking-[0.1em] mb-2">
            Title
          </label>
          <input
            id="notify-title"
            value={title}
            maxLength={120}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Closed on Monday"
            className={`${field} h-10`}
          />
        </div>
        <div>
          <label htmlFor="notify-body" className="flex justify-between text-white/45 text-[11px] font-semibold uppercase tracking-[0.1em] mb-2">
            Message
            <span className="font-normal normal-case tracking-normal tabular-nums">{body.length}/1000</span>
          </label>
          <textarea
            id="notify-body"
            rows={4}
            value={body}
            maxLength={1000}
            onChange={(e) => setBody(e.target.value)}
            placeholder="The gym is closed on Monday for the holiday. See you on Tuesday!"
            className={`${field} py-2 resize-none`}
          />
        </div>
      </div>
    </Modal>
  );
}
