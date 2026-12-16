import { CourseInstruction } from "../courses/CourseInstruction";
import type { AmityWidgetSurface } from "./amityWidgetStore";
import { AmityNavButtons, renderAmityInline } from "./AmityInline";
import { extractAmityNavActions } from "./amityNav";
import "./amity-widget.css";

export function AmityAnswerText({
  body,
  surface: _surface,
  onNavigate
}: {
  body: string;
  surface: AmityWidgetSurface;
  onNavigate?: () => void;
}) {
  const { text, actions } = extractAmityNavActions(body);
  return (
    <div className="amity-widget-answer">
      {text && (
        <CourseInstruction
          text={text}
          renderInline={line => renderAmityInline(line, onNavigate)}
        />
      )}
      <AmityNavButtons
        actions={actions}
        className="amity-nav-actions"
        buttonClassName="amity-nav-btn"
        onNavigate={onNavigate}
      />
    </div>
  );
}
