import type { KeyboardEvent, ReactNode } from 'react';
import {
  Archive,
  Check,
  File,
  FileText,
  Image as ImageIcon,
  Presentation,
} from 'lucide-react';
import { initials } from '../lib';
import type { FileKind, Member, TaskStatus } from '../types';

export function Avatar({
  member,
  size = 32,
  title,
}: {
  member?: Member | null;
  size?: number;
  title?: string;
}) {
  if (!member) {
    return (
      <span
        className="avatar"
        style={{ width: size, height: size, background: '#9aa2ac' }}
        aria-hidden="true"
      >
        ?
      </span>
    );
  }
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.37)),
        background: member.color,
      }}
      title={title ?? `${member.name} · ${member.role}`}
    >
      {initials(member.name)}
    </span>
  );
}

export function AvatarStack({
  members,
  max = 3,
  size = 24,
}: {
  members: Member[];
  max?: number;
  size?: number;
}) {
  const visible = members.slice(0, max);
  const rest = members.length - visible.length;
  return (
    <div className="avatar-stack">
      {visible.map((member) => (
        <Avatar key={member.id} member={member} size={size} />
      ))}
      {rest > 0 && (
        <span
          className="avatar-more"
          style={{ width: size, height: size }}
          title={members
            .slice(max)
            .map((member) => member.name)
            .join(', ')}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}

export function Pill({
  tone = 'gray',
  dot,
  children,
}: {
  tone?: string;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`pill pill-${tone}`}>
      {dot && <span className="pill-dot" />}
      {children}
    </span>
  );
}

export function Progress({ value, small }: { value: number; small?: boolean }) {
  return (
    <div className={`progress${small ? ' progress-sm' : ''}`}>
      <div
        className="progress-bar"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function StatusButton({
  status,
  label,
  onClick,
}: {
  status: TaskStatus;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`status-btn ${status}`}
      title="Changer le statut"
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
    >
      {status === 'termine' ? (
        <Check size={13} strokeWidth={3} />
      ) : status === 'en-cours' ? (
        <span className="status-btn-dot" />
      ) : null}
    </button>
  );
}

export function EmptyState({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text?: string;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">{icon}</span>
      <span className="empty-title">{title}</span>
      {text && <span className="empty-text">{text}</span>}
    </div>
  );
}

export function FileKindIcon({
  kind,
  size = 19,
}: {
  kind: FileKind;
  size?: number;
}) {
  if (kind === 'image') return <ImageIcon size={size} />;
  if (kind === 'document') return <FileText size={size} />;
  if (kind === 'presentation') return <Presentation size={size} />;
  if (kind === 'archive') return <Archive size={size} />;
  return <File size={size} />;
}

export function cardButtonProps(onActivate: () => void) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    onClick: onActivate,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onActivate();
      }
    },
  };
}
