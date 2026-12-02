import { useState, type FormEvent } from 'react';
import { MessageSquare } from 'lucide-react';
import { relativeTime } from '../lib';
import { useApp } from '../store';
import type { TargetType } from '../types';
import { Avatar, EmptyState } from './ui';

export function Comments({
  targetType,
  targetId,
  title = 'Commentaires de l’équipe',
}: {
  targetType: TargetType;
  targetId: string;
  title?: string;
}) {
  const { data, me, addComment } = useApp();
  const [body, setBody] = useState('');
  const thread = data.comments
    .filter(
      (comment) =>
        comment.targetType === targetType && comment.targetId === targetId,
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!body.trim()) return;
    addComment(targetType, targetId, body);
    setBody('');
  }

  return (
    <section className="card">
      <div className="card-head">
        <div className="card-title">
          {title}{' '}
          <span className="muted" style={{ fontWeight: 500 }}>
            ({thread.length})
          </span>
        </div>
      </div>
      <div className="card-body" style={{ paddingTop: 8 }}>
        {thread.length === 0 ? (
          <EmptyState
            icon={<MessageSquare size={20} />}
            title="Aucun commentaire"
            text="Lancez la discussion avec votre équipe : retours, validations, questions."
          />
        ) : (
          <div className="comment-list">
            {thread.map((comment) => {
              const author = data.members.find(
                (member) => member.id === comment.authorId,
              );
              return (
                <div className="comment" key={comment.id}>
                  <Avatar member={author} size={30} />
                  <div className="comment-main">
                    <div className="comment-head">
                      <span className="comment-author">
                        {author?.name ?? 'Membre supprimé'}
                      </span>
                      <span className="comment-time">
                        {relativeTime(comment.createdAt)}
                      </span>
                    </div>
                    <div className="comment-body">{comment.body}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <form className="comment-form" onSubmit={submit}>
          <Avatar member={me} size={30} />
          <textarea
            className="textarea"
            placeholder="Écrire un commentaire…"
            aria-label="Votre commentaire"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!body.trim()}
          >
            Publier
          </button>
        </form>
      </div>
    </section>
  );
}

