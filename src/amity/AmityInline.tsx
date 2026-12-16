import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { resolveAmityDestination, type AmityNavAction } from "./amityNav";

const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/(?:alloy\.|glint\.)?joinfoundry\.xyz)?\/[^\s)]*\)|\[[^\]\n]{1,160}\]\(https:\/\/[^\s)]+\))/g;

function renderResolvedLink(key: number, label: string, destination: string, onNavigate?: () => void) {
  if (destination.startsWith("/")) {
    return (
      <Link key={key} to={destination} onClick={onNavigate}>
        {label}
      </Link>
    );
  }
  return (
    <a key={key} href={destination} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}

export function renderAmityInline(text: string, onNavigate?: () => void) {
  return text.split(INLINE_TOKEN_RE).map((piece, index) => {
    if (/^`[^`]+`$/.test(piece)) return <code key={index}>{piece.slice(1, -1)}</code>;
    if (/^\*\*[^*]+\*\*$/.test(piece)) return <strong key={index}>{piece.slice(2, -2)}</strong>;

    const mdLink = piece.match(/^\[([^\]\n]{1,160})\]\(([^\s)]+)\)$/);
    if (mdLink) {
      const resolved = resolveAmityDestination(mdLink[2]);
      if (resolved) {
        return renderResolvedLink(index, mdLink[1], resolved.to, onNavigate);
      }
    }
    return piece;
  });
}

export function AmityNavButtons({
  actions,
  className,
  buttonClassName,
  onNavigate
}: {
  actions: AmityNavAction[];
  className: string;
  buttonClassName: string;
  onNavigate?: () => void;
}) {
  if (!actions.length) return null;
  return (
    <div className={className} role="group" aria-label="Suggested navigation">
      {actions.map(action =>
        action.external ? (
          <a
            key={action.to}
            className={buttonClassName}
            href={action.to}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{action.label}</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        ) : (
          <Link key={action.to} className={buttonClassName} to={action.to} onClick={onNavigate}>
            <span>{action.label}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )
      )}
    </div>
  );
}
