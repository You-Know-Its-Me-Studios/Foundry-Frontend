import { Link } from "../components/ApplicationNavigation";
import { CourseInstruction } from "../courses/CourseInstruction";
import { ALLOY_ORIGIN, FOUNDRY_ORIGIN, GLINT_ORIGIN, alloyPath, foundryUrl, glintUrl } from "../domain/origins";
import type { AmityWidgetSurface } from "./amityWidgetStore";

const FOUNDRY_SITES = [FOUNDRY_ORIGIN, ALLOY_ORIGIN, GLINT_ORIGIN];

function resolveSameDomainDestination(target: URL): string {
  const pathWithQuery = `${target.pathname}${target.search}${target.hash}`;
  if (target.origin === ALLOY_ORIGIN) {
    return alloyPath(pathWithQuery);
  }
  if (target.origin === GLINT_ORIGIN) {
    return glintUrl(pathWithQuery);
  }
  if (/^\/alloy(?:\/|$)/.test(target.pathname)) {
    return alloyPath(pathWithQuery);
  }
  if (/^\/glint(?:\/|$)/.test(target.pathname)) {
    return glintUrl(pathWithQuery);
  }
  return foundryUrl(pathWithQuery);
}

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

function renderWidgetInline(
  text: string,
  _surface: AmityWidgetSurface,
  onNavigate?: () => void
) {
  return text
    .split(
      /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|glint|projects|people|marketplace|learning|profiles|workspace)\/[^\s)]+\)|\[[^\]\n]{1,160}\]\(https:\/\/(?:alloy\.|glint\.)?joinfoundry\.xyz\/[^\s)]*\))/g
    )
    .map((piece, index) => {
      if (/^`[^`]+`$/.test(piece)) return <code key={index}>{piece.slice(1, -1)}</code>;
      if (/^\*\*[^*]+\*\*$/.test(piece)) return <strong key={index}>{piece.slice(2, -2)}</strong>;

      const relativeFoundry = piece.match(
        /^\[([^\]\n]{1,160})\]\(((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|glint|projects|people|marketplace|learning|profiles|workspace)\/[^\s)]+)\)$/
      );
      if (relativeFoundry) {
        const target = new URL(relativeFoundry[2], FOUNDRY_ORIGIN);
        if (
          target.origin === FOUNDRY_ORIGIN &&
          /^\/(?:alloy|glint|projects|people|marketplace|learning|profiles|workspace)\//.test(target.pathname) &&
          !/%(?:2f|5c)/i.test(target.pathname)
        ) {
          return renderResolvedLink(
            index,
            relativeFoundry[1],
            resolveSameDomainDestination(target),
            onNavigate
          );
        }
      }

      const site = piece.match(/^\[([^\]\n]{1,160})\]\((https:\/\/[^\s)]+)\)$/);
      if (site && URL.canParse(site[2])) {
        const target = new URL(site[2]);
        if (
          FOUNDRY_SITES.includes(target.origin) &&
          !target.username &&
          !target.password &&
          !/%(?:2f|5c)/i.test(target.pathname)
        ) {
          return renderResolvedLink(
            index,
            site[1],
            resolveSameDomainDestination(target),
            onNavigate
          );
        }
      }
      return piece;
    });
}

export function AmityAnswerText({
  body,
  surface,
  onNavigate
}: {
  body: string;
  surface: AmityWidgetSurface;
  onNavigate?: () => void;
}) {
  return (
    <CourseInstruction
      text={body}
      renderInline={text => renderWidgetInline(text, surface, onNavigate)}
      className="amity-widget-answer"
    />
  );
}
