import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject
} from "react";
import { createPortal } from "react-dom";
import { Bell, BellSlash, MagnifyingGlass } from "@phosphor-icons/react";
import type { Conversation } from "./api";
import { AMITY_PROFILE, Avatar } from "./ui";
import { hasCommandModifier } from "../app/keyboardShortcuts";

type CommandActions = {
  search: (text: string) => Promise<void>;
  mute: (muted: boolean) => Promise<void>;
};
type CommandDefinition = {
  name: string;
  description: string;
  argument: "search" | "prompt" | "none";
  available: (conversation: Conversation) => boolean;
  unavailable: string;
  execute?: (argument: string, actions: CommandActions) => Promise<void>;
};
export const slashCommands: readonly CommandDefinition[] = [
  {
    name: "/search",
    description: "Search Messages Here",
    argument: "search",
    available: () => true,
    unavailable: "This conversation is unavailable.",
    execute: (text, actions) => actions.search(text)
  },
  {
    name: "/mute",
    description: "Mute This Conversation",
    argument: "none",
    available: c => !c.muted,
    unavailable: "Already muted. Use /unmute to turn notifications on.",
    execute: (_text, actions) => actions.mute(true)
  },
  {
    name: "/unmute",
    description: "Unmute This Conversation",
    argument: "none",
    available: c => !!c.muted,
    unavailable: "This conversation is already unmuted.",
    execute: (_text, actions) => actions.mute(false)
  },
  {
    name: "/amity",
    description: "Ask Amity AI",
    argument: "prompt",
    available: c =>
      c.permissions.send !== false &&
      (c.service === "flux" || (c.kind === "room" && c.fluxEnabled === true)),
    unavailable: "Amity AI is not enabled here. Use an enabled Room or your Amity AI DM."
  }
];

export function parseSlashCommand(body: string) {
  const match = body.match(/^(\/[a-z]+)(?:\s|$)/);
  if (!match) return undefined;
  const name = match[1] === "/flux" ? "/amity" : match[1];
  const definition = slashCommands.find(command => command.name === name);
  return definition
    ? { definition, argument: body.slice(match[1].length).trim() }
    : undefined;
}

export function isIncompleteSlashCommand(body: string) {
  const token = body.match(/^(\/[a-z]*)(?=\s|$)/)?.[1];
  return (
    !!token &&
    slashCommands.some(command => command.name !== token && command.name.startsWith(token))
  );
}

export function validateSlashCommand(
  command: NonNullable<ReturnType<typeof parseSlashCommand>>,
  conversation: Conversation
) {
  const { definition, argument } = command;
  if (!definition.available(conversation)) throw new Error(definition.unavailable);
  if (definition.argument === "none" && argument)
    throw new Error(`Use ${definition.name} without additional text.`);
  if (definition.argument === "search" && (argument.length < 2 || argument.length > 200))
    throw new Error("Add 2–200 characters after /search.");
  if (definition.argument === "prompt" && !argument) throw new Error("Add a question after /amity.");
}

/** Focus stays in the message input; the portal only supplies command choices. */
export function useSlashCommands(
  input: RefObject<HTMLTextAreaElement | null>,
  body: string,
  conversation: Conversation | undefined,
  change: (body: string) => void,
  enabled = true
) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  const [completedToken, setCompletedToken] = useState<string>();
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState(0);
  const [composing, setComposing] = useState(false);
  const [selected, setSelected] = useState(0);
  const surface = useRef<HTMLDivElement>(null);
  const token = body.match(/^\/[a-z]*/)?.[0];
  const matching = !!token && (body.length === token.length || /\s/.test(body[token.length]));
  const choices = conversation
    ? slashCommands.filter(
        command => command.available(conversation) && command.name.startsWith(token || "")
      )
    : [];
  const selection = Math.min(selected, Math.max(0, choices.length - 1));
  const choiceKey = choices.map(command => command.name).join(" ");
  useEffect(() => {
    setSelected(0);
  }, [token, choiceKey]);
  const open =
    enabled &&
    focused &&
    matching &&
    !!token &&
    caret <= token.length &&
    !dismissed &&
    token !== completedToken &&
    !composing;
  useEffect(() => {
    if (!enabled || !token) setDismissed(false);
    if (completedToken && (!enabled || token !== completedToken)) setCompletedToken(undefined);
  }, [completedToken, enabled, token]);
  const host = input.current?.closest(".alloy-app");
  function choose(index = selection) {
    const command = choices[index];
    if (!open || !token || !command) return;
    const rest = body.slice(token.length);
    const completed = command.name + (rest || (command.argument === "none" ? "" : " "));
    change(completed);
    setCompletedToken(command.name);
    requestAnimationFrame(() => {
      input.current?.focus({ preventScroll: true });
      const caret = command.name.length + (completed[command.name.length] === " " ? 1 : 0);
      input.current?.setSelectionRange(caret, caret);
    });
  }
  useLayoutEffect(() => {
    if (!open || !surface.current || !input.current) return;
    const node = surface.current,
      anchor = input.current.closest(".alloy-composer") || input.current;
    function place() {
      const box = anchor.getBoundingClientRect(),
        viewport = window.visualViewport;
      const x = (viewport?.offsetLeft || 0) + 16,
        y = (viewport?.offsetTop || 0) + 16;
      const right = x + (viewport?.width || innerWidth) - 32,
        bottom = y + (viewport?.height || innerHeight) - 32;
      const width = Math.max(0, Math.min(360, right - x));
      node.style.width = `${width}px`;
      const above = Math.max(0, box.top - y - 8),
        below = Math.max(0, bottom - box.bottom - 8);
      const useAbove = above >= 64 || above >= below;
      node.style.maxHeight = `${useAbove ? above : below}px`;
      const height = node.getBoundingClientRect().height;
      node.style.left = `${Math.max(x, Math.min(box.left, right - width))}px`;
      node.style.top = `${Math.max(y, useAbove ? box.top - 8 - height : box.bottom + 8)}px`;
    }
    function outside(event: PointerEvent) {
      if (!node.contains(event.target as Node) && event.target !== input.current)
        setDismissed(true);
    }
    place();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(place);
    observer?.observe(anchor);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    window.visualViewport?.addEventListener("resize", place);
    window.visualViewport?.addEventListener("scroll", place);
    return () => {
      observer?.disconnect();
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("resize", place);
      window.visualViewport?.removeEventListener("scroll", place);
    };
  }, [open, host, input, choiceKey]);
  useLayoutEffect(() => {
    if (open)
      surface.current
        ?.querySelector('[aria-selected="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [open, selection, choiceKey]);
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (composing || event.nativeEvent.isComposing || event.keyCode === 229) return true;
    if (
      event.defaultPrevented ||
      !open ||
      !token ||
      (input.current?.selectionStart || 0) > token.length ||
      hasCommandModifier(event) ||
      event.shiftKey
    )
      return false;
    if (["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(event.key)) {
      event.preventDefault();
      if (event.key === "Escape") setDismissed(true);
      else if (event.key === "ArrowDown")
        setSelected((selection + 1) % Math.max(1, choices.length));
      else if (event.key === "ArrowUp")
        setSelected((selection + choices.length - 1) % Math.max(1, choices.length));
      else if (event.key === "Enter" || event.key === "Tab") {
        if (choices.length) choose();
        else setDismissed(true);
      }
      return true;
    }
    return false;
  }
  return {
    onKeyDown,
    inputProps: {
      ref: input,
      "aria-autocomplete": "list" as const,
      "aria-controls": open ? id : undefined,
      "aria-activedescendant": open && choices.length ? `${id}-${selection}` : undefined,
      onFocus: () => setFocused(true),
      onBlur: () => setFocused(false),
      onSelect: () => setCaret(input.current?.selectionStart || 0),
      onInput: () => setCaret(input.current?.selectionStart || 0),
      onCompositionStart: () => setComposing(true),
      onCompositionEnd: () => setComposing(false)
    },
    popup:
      open && host
        ? createPortal(
            <div
              ref={surface}
              id={id}
              role={choices.length ? "listbox" : "status"}
              aria-label="Commands"
              className="alloy-slash-commands"
            >
              {choices.map((command, index) => (
                <div
                  key={command.name}
                  role="option"
                  id={`${id}-${index}`}
                  aria-selected={index === selection}
                  onPointerDown={event => event.preventDefault()}
                  onPointerMove={() => setSelected(index)}
                  onClick={() => choose(index)}
                >
                  {command.argument === "prompt" ? (
                    <Avatar person={AMITY_PROFILE} small />
                  ) : command.name === "/search" ? (
                    <MagnifyingGlass size={20} aria-hidden="true" />
                  ) : command.name === "/mute" ? (
                    <BellSlash size={20} aria-hidden="true" />
                  ) : (
                    <Bell size={20} aria-hidden="true" />
                  )}
                  <span>
                    <strong>{command.name}</strong> <small>{command.description}</small>
                  </span>
                </div>
              ))}
              {!choices.length && <p className="alloy-muted">No Matching Commands</p>}
            </div>,
            host
          )
        : null
  };
}
