// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { marketLabel } from "../../components/MarketplaceUI";
import {
  MARKET_CATEGORIES,
  marketCategoryCode,
  marketCategoryLabel
} from "../../domain/marketplace";
import { blankProduct } from "./helpers";
import { ProductEditorRail } from "./ProductEditorRail";

let root: Root;
let host: HTMLDivElement;

beforeEach(() => {
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("Marketplace category label consistency & editor access", () => {
  it("uses the exact MARKET_CATEGORIES canonical label across marketCategoryLabel and marketLabel", () => {
    for (const category of MARKET_CATEGORIES) {
      expect(marketCategoryLabel(category.value)).toBe(category.label);
      expect(marketLabel(category.value)).toBe(category.label);
    }
    expect(marketCategoryLabel("coding-assistant-tools")).toBe("Coding Assistant Tools");
    expect(marketCategoryLabel("templates-starters")).toBe("Templates & Starter Projects");
    expect(marketCategoryCode("coding-assistant-tools")).toBe("AGENT");
  });

  it("shows the canonical category in ProductEditorRail with a Change button that invokes onEditCategory", async () => {
    const onEditCategory = vi.fn();
    const form = {
      ...blankProduct(),
      category: "coding-assistant-tools" as const
    };

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          {},
          createElement(ProductEditorRail, {
            id: "prod-1",
            form,
            published: true,
            paid: false,
            dirty: false,
            publishChecks: [],
            missing: [],
            taskPending: false,
            publishingProduct: false,
            releasePending: false,
            onPublishClick: vi.fn(),
            onSaveDraftClick: vi.fn(),
            onDiscardClick: vi.fn(),
            onDelistClick: vi.fn(),
            onAbandonClick: vi.fn(),
            onDeleteClick: vi.fn(),
            onEditCategory
          })
        )
      );
    });

    expect(host.textContent).toContain("Coding Assistant Tools");
    const changeBtn = Array.from(host.querySelectorAll("button")).find(
      button => button.textContent?.trim() === "Change"
    );
    expect(changeBtn).toBeTruthy();

    await act(async () => {
      changeBtn!.click();
    });
    expect(onEditCategory).toHaveBeenCalledTimes(1);
  });
});
