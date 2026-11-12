import { useEffect, useRef } from "react";
import { ActionPopover } from "./ActionPopover";
import { hasCommandModifier } from "../app/keyboardShortcuts";

const choices = [
  ["😀", "Smile"],
  ["😊", "Happy"],
  ["😂", "Laugh"],
  ["🤔", "Thinking"],
  ["🎉", "Celebrate"],
  ["❤️", "Heart"],
  ["👍", "Thumbs Up"],
  ["👎", "Thumbs Down"],
  ["👏", "Clap"],
  ["🙌", "Raised Hands"],
  ["🔥", "Fire"],
  ["💯", "Hundred"],
  ["✅", "Check"],
  ["👀", "Eyes"],
  ["💡", "Idea"],
  ["🚀", "Rocket"],
  ["🙏", "Thanks"],
  ["💪", "Strong"],
  ["😅", "Sweat Smile"],
  ["😮", "Surprised"],
  ["😢", "Sad"],
  ["🤝", "Handshake"],
  ["🛠️", "Tools"],
  ["✨", "Sparkles"]
] as const;
export function EmojiPicker({
  anchor,
  close,
  select,
  title = "Add Emoji"
}: {
  anchor: HTMLButtonElement | null;
  close: () => void;
  select: (emoji: string) => void;
  title?: string;
}) {
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (anchor)
      grid.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }, [anchor]);
  return (
    <ActionPopover anchor={anchor} title={title} close={close}>
      <div
        className="alloy-emoji-grid"
        ref={grid}
        role="group"
        aria-label={title}
        onKeyDown={event => {
          if (
            event.defaultPrevented ||
            event.nativeEvent.isComposing ||
            event.keyCode === 229 ||
            hasCommandModifier(event)
          )
            return;
          const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          const columns = getComputedStyle(event.currentTarget)
            .gridTemplateColumns.split(" ")
            .filter(Boolean).length;
          const movement: Record<string, number> = {
            ArrowRight: 1,
            ArrowLeft: -1,
            ArrowDown: columns,
            ArrowUp: -columns
          };
          if (event.key in movement || event.key === "Home" || event.key === "End") {
            event.preventDefault();
            const next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? items.length - 1
                  : (current + movement[event.key] + items.length) % items.length;
            items[next]?.focus();
          }
        }}
      >
        {choices.map(([emoji, label]) => (
          <button
            key={emoji}
            type="button"
            aria-label={label}
            onClick={() => {
              select(emoji);
              close();
            }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </ActionPopover>
  );
}
