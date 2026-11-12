import { useEffect, useRef, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";

export function CourseWorkspaceMenu({
  label,
  children,
  compact = false
}: {
  label: string;
  children: ReactNode;
  compact?: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) ref.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <details
      ref={ref}
      className={`course-workspace-menu${compact ? " is-compact" : ""}`}
      onKeyDown={event => {
        if (event.key === "Escape" && ref.current?.open) {
          event.stopPropagation();
          ref.current.open = false;
          ref.current.querySelector("summary")?.focus();
        }
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node))
          event.currentTarget.open = false;
      }}
    >
      <summary aria-label={compact ? label : undefined}>
        {!compact && label}
        <CaretDown size={15} aria-hidden="true" />
      </summary>
      <div
        onClick={event => {
          if ((event.target as HTMLElement).closest("button,a") && ref.current)
            ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
