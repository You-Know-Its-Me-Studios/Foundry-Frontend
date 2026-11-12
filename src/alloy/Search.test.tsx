import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import type { Conversation } from "./api";

const mocked = vi.hoisted(() => ({
  search: vi.fn(),
  read: undefined as undefined | (() => Promise<unknown>),
  key: "",
  data: {} as Record<string, unknown>
}));
vi.mock("./api", () => ({ alloyApi: { search: mocked.search } }));
vi.mock("./state", () => ({
  useResource: (read: () => Promise<unknown>, key: string) => {
    mocked.read = read;
    mocked.key = key;
    return { data: mocked.data, loading: false, refresh: vi.fn(), loadMore: vi.fn() };
  },
  useAction: () => ({ pending: false, run: vi.fn() }),
  humanDate: () => "Today"
}));
vi.mock("./ui", () => ({
  Avatar: () => null,
  ConversationRow: ({ conversation }: { conversation: Conversation }) =>
    createElement("article", {}, conversation.subject),
  Empty: ({ title }: { title: string }) => createElement("h2", {}, title),
  ErrorNotice: () => null,
  Loading: () => null,
  PageTitle: ({ title }: { title: string }) => createElement("h1", {}, title)
}));
import { SearchScreen } from "./Search";

const row = (id: string, context: Partial<Conversation> = {}) => ({
  id,
  subject: id,
  kind: "group",
  participantIds: ["actor", "one", "two", "three"],
  ...context
});
beforeEach(() => {
  mocked.search.mockReset().mockResolvedValue({});
  mocked.data = {
    conversations: [row("Personal group")],
    messages: [],
    artifacts: [],
    people: [{ id: "unrelated", name: "Directory person", handle: "directory" }],
    communities: [{ id: "listed", name: "Listed Hub" }]
  };
});
const render = (path: string) =>
  renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(SearchScreen))
  );

it("labels Direct Messages search, requests the server-authorized scope and excludes directory categories", async () => {
  const html = render("/alloy/search?scope=messages&q=work");
  expect(html).toContain("Search Direct Messages");
  expect(html).toContain("Personal group");
  for (const text of ["Directory person", "Listed Hub"]) expect(html).not.toContain(text);
  await mocked.read!();
  expect(mocked.search).toHaveBeenCalledWith("work", "messages", undefined, undefined);
  expect(mocked.key).toBe("alloy-search:messages:work");
});

it("preserves the broader global search contract and results", async () => {
  mocked.data.conversations = [
    row("Personal group"),
    row("Hub discussion", { communityId: "hub" }),
    row("Project discussion", { projectId: "project" }),
    row("Support discussion", { supportTicketId: "case" })
  ];
  const html = render("/alloy/search?q=work");
  for (const text of [
    "Personal group",
    "Hub discussion",
    "Project discussion",
    "Support discussion",
    "Directory person",
    "Listed Hub"
  ])
    expect(html).toContain(text);
  await mocked.read!();
  expect(mocked.search).toHaveBeenCalledWith("work", "all", undefined, undefined);
});

it("shows a genuine no-match state when only unrelated categories were returned", () => {
  mocked.data.conversations = [];
  expect(render("/alloy/search?scope=messages&q=work")).toContain("No Matches");
});
