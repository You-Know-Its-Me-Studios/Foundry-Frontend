import { Link } from "../components/ApplicationNavigation";
import { CourseInstruction } from "../courses/CourseInstruction";
import { ALLOY_ORIGIN, FOUNDRY_ORIGIN, GLINT_ORIGIN, alloyPath, glintPath } from "../domain/origins";
import type { AmityWidgetSurface } from "./amityWidgetStore";

const FOUNDRY_SITES = [FOUNDRY_ORIGIN, ALLOY_ORIGIN, GLINT_ORIGIN];

function renderWidgetInline(
  text: string,
  surface: AmityWidgetSurface,
  onNavigate?: () => void
) {
  return text
    .split(
      /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]{1,160}\]\((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles|workspace)\/[^\s)]+\)|\[[^\]\n]{1,160}\]\(https:\/\/(?:alloy\.|glint\.)?joinfoundry\.xyz\/[^\s)]*\))/g
    )
    .map((piece, index) => {
      if (/^`[^`]+`$/.test(piece)) return <code key={index}>{piece.slice(1, -1)}</code>;
      if (/^\*\*[^*]+\*\*$/.test(piece)) return <strong key={index}>{piece.slice(2, -2)}</strong>;

      const relativeFoundry = piece.match(
        /^\[([^\]\n]{1,160})\]\(((?:https:\/\/joinfoundry\.xyz)?\/(?:alloy|projects|people|marketplace|learning|profiles|workspace)\/[^\s)]+)\)$/
      );
      if (relativeFoundry) {
        const target = new URL(relativeFoundry[2], FOUNDRY_ORIGIN);
        if (
          target.origin === FOUNDRY_ORIGIN &&
          /^\/(?:alloy|projects|people|marketplace|learning|profiles|workspace)\//.test(target.pathname) &&
          !/%(?:2f|5c)/i.test(target.pathname)
        ) {
          if (surface === "alloy" && target.pathname.startsWith("/alloy/")) {
            return (
              <Link
                key={index}
                to={alloyPath(`${target.pathname}${target.search}${target.hash}`)}
                onClick={onNavigate}
              >
                {relativeFoundry[1]}
              </Link>
            );
          }
          if (surface === "foundry" && !target.pathname.startsWith("/alloy/")) {
            return (
              <Link
                key={index}
                to={`${target.pathname}${target.search}${target.hash}`}
                onClick={onNavigate}
              >
                {relativeFoundry[1]}
              </Link>
            );
          }
          return (
            <a key={index} href={target.href} target="_blank" rel="noopener noreferrer">
              {relativeFoundry[1]}
            </a>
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
          if (surface === "alloy" && target.origin === ALLOY_ORIGIN) {
            return (
              <Link
                key={index}
                to={alloyPath(`/alloy${target.pathname === "/" ? "" : target.pathname}${target.search}${target.hash}`)}
                onClick={onNavigate}
              >
                {site[1]}
              </Link>
            );
          }
          if (
            (surface === "glint" || surface === "glint-studio") &&
            target.origin === GLINT_ORIGIN
          ) {
            return (
              <Link
                key={index}
                to={glintPath(`${target.pathname}${target.search}${target.hash}`)}
                onClick={onNavigate}
              >
                {site[1]}
              </Link>
            );
          }
          return (
            <a key={index} href={target.href} target="_blank" rel="noopener noreferrer">
              {site[1]}
            </a>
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
