import { useApp } from "../app/state";
import { useRelatedData } from "../app/data";
import { MediaLink } from "./ui";
import "./foundry-transcript.css";
type Message = {
  id: string;
  senderId?: string;
  authorId?: string;
  createdAt: string;
  body?: string;
  deletedAt?: string;
  mediaIds?: string[];
  automated?: boolean;
};
export function FoundryTranscript({
  messages,
  participant = "Participant",
}: {
  messages: Message[];
  participant?: string;
}) {
  const { data } = useApp();
  const missing = [
    ...new Set(
      messages
        .map((message) => message.senderId || message.authorId)
        .filter(
          (id): id is string =>
            !!id && !data.profiles.some((profile) => profile.id === id),
        ),
    ),
  ]
    .sort()
    .join(",");
  const people = useRelatedData({ profileIds: missing });
  const ordered = [...messages].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt),
  );
  return (
    <>
      {people.error && (
        <p className="small muted" role="status">
          Participant names could not be loaded.{" "}
          <button
            type="button"
            className="text-link"
            onClick={() => void people.refresh()}
          >
            Retry participant names
          </button>
        </p>
      )}
      <ol className="foundry-transcript" aria-label="Conversation Messages">
        {messages.length ? (
          ordered.map((message, index) => {
            const sender = message.senderId || message.authorId,
              previous = ordered[index - 1],
              grouped =
                !!sender &&
                !message.automated &&
                !previous?.automated &&
                sender === (previous?.senderId || previous?.authorId) &&
                Math.abs(
                  Date.parse(message.createdAt) -
                    Date.parse(previous.createdAt),
                ) < 300000;
            const author =
              sender === data.session.profileId
                ? "You"
                : data.profiles.find((profile) => profile.id === sender)
                    ?.name ||
                  people.data?.profiles.find((profile) => profile.id === sender)
                    ?.name ||
                  participant;
            return (
              <li
                key={message.id}
                className={
                  message.automated
                    ? "transcript-event"
                    : grouped
                      ? "is-grouped"
                      : undefined
                }
              >
                <article>
                  <header>
                    <strong className={grouped ? "sr-only" : undefined}>
                      {author}
                    </strong>
                    {message.automated && (
                      <span className="transcript-event-label">
                        Automated update
                      </span>
                    )}
                    <time dateTime={message.createdAt}>
                      {new Date(message.createdAt).toLocaleString()}
                    </time>
                  </header>
                  {(message.deletedAt || message.body) && (
                    <p>
                      {message.deletedAt ? "Message removed" : message.body}
                    </p>
                  )}
                  {!message.deletedAt && !!message.mediaIds?.length && (
                    <ul className="transcript-attachments">
                      {message.mediaIds.map((id, index) => (
                        <li key={id}>
                          <MediaLink
                            mediaId={id}
                            label={`Attachment ${index + 1}`}
                          />
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              </li>
            );
          })
        ) : (
          <li className="transcript-empty">No messages yet.</li>
        )}
      </ol>
    </>
  );
}
