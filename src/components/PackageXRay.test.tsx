// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ServiceError } from "../domain/models";
import type { PackageXRay as XRay, ProductXRay, PublicFileXRay } from "../services/trust";

const mocks = vi.hoisted(() => ({ getProductXRay: vi.fn() }));
vi.mock("../services/trust", () => ({ trustApi: { getProductXRay: mocks.getProductXRay } }));
vi.mock("../app/expansion", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useExpansion: <T,>(_key: string, load: () => Promise<T>) => {
      const [data, setData] = useState<T>();
      const [error, setError] = useState<unknown>();
      const refresh = useCallback(() => load().then(setData, setError), [load]);
      useEffect(() => {
        void load().then(setData, setError);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error, loading: !data && !error, refreshing: false, refresh };
    }
  };
});
vi.mock("./ui", () => ({
  ErrorBox: ({ error }: { error: Error }) => <p role="alert">{error.message}</p>
}));
vi.mock("./MarketplaceUI", () => ({ marketFileSize: (bytes: number) => `${bytes} B` }));
import { PackageXRay } from "./PackageXRay";

const xray = (change: Partial<XRay> = {}): XRay => ({
  version: "1.0.0",
  totalFiles: 13,
  readableSourceFiles: 9,
  binaryFiles: 2,
  otherFiles: 2,
  extensions: { ts: 5, js: 2, json: 1, md: 1, png: 1, exe: 1, dll: 1, gd: 1 },
  sourceReadability: "mixed",
  obfuscationSuspected: true,
  obfuscationSignals: 2,
  outboundHosts: ["api.github.com", "cdn.jsdelivr.net"],
  outboundHostCount: 5,
  outboundHostsTruncated: true,
  textTruncated: false,
  touchpoints: { shellExec: true, filesystemWrite: false, registryOrSystemConfig: true, credentialOrEnvPaths: false },
  analyzedAt: "2026-11-26T12:00:00.000Z",
  ...change
});
const file = (change: Partial<PublicFileXRay> = {}): PublicFileXRay => ({
  fileId: "f1",
  filename: "kit.zip",
  size: 2048,
  sha256: "a".repeat(64),
  inspectionState: "passed",
  xray: xray(),
  ...change
});
const product = (files: PublicFileXRay[], publisher = { verified: true, shippedCount: 3, prooflineEarned: true }): ProductXRay => ({
  productId: "product",
  releaseVersion: "1.2.0",
  files,
  publisher
});

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const render = () =>
  act(async () =>
    root.render(
      <MemoryRouter>
        <PackageXRay productId="product" creator={{ name: "Maya Rivera", href: "/people/maya" }} />
      </MemoryRouter>
    )
  );
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(item => item.textContent === label);
const items = (label: string) =>
  Array.from(host.querySelectorAll(`[aria-label="${label}"] li`), item => item.textContent);

it("summarizes a release file's readability, hosts and touchpoints, never its code", async () => {
  mocks.getProductXRay.mockResolvedValue(product([file()]));
  await render();
  expect(mocks.getProductXRay).toHaveBeenCalledWith("product");
  expect(host.querySelector("h3")?.textContent).toContain("Package X-Ray");
  expect(host.querySelector("h3 .xray-icon")).not.toBeNull();
  expect(host.querySelector("h3 .xray-hero-meta")?.textContent).toBe(`sha256:${"a".repeat(16)}…`);
  expect(host.querySelector(".xray-sheen")).toBeNull();
  expect(host.textContent).toContain("Version 1.2.0");
  expect(host.textContent).toContain("Mixed source & binaries");
  // The six most common extensions, then how many other types there are.
  expect(host.textContent).toContain("5 .ts, 2 .js, 1 .dll, 1 .exe, 1 .gd, 1 .json, 2 more types");
  expect(host.textContent).toContain("Obfuscated or heavily minified code detected");
  expect(items("Hostnames named in the package")).toEqual(["api.github.com", "cdn.jsdelivr.net", "+3 more"]);
  expect(items("System touchpoints")).toEqual(["Shell execution", "System / Registry config"]);
  expect(host.textContent).toContain("Automated static summary of package files (no code executed).");
  expect(host.querySelector("code")?.textContent).toBe("a".repeat(64));
  expect(host.textContent).toContain("Proofline Approved");
  expect(host.textContent).not.toContain("Verified Creator");
  expect(host.textContent).toContain("3 shipped on Foundry");
  expect(host.querySelector('a[href="/people/maya"]')?.textContent).toBe("Maya Rivera");
  expect(host.querySelector('a[href="/help/foundry/security-and-trust#package-xray"]')?.textContent).toBe("How Package X-Ray works");
});

it("limits a clean result to the scanned text when large files were read only in part", async () => {
  mocks.getProductXRay.mockResolvedValue(
    product(
      [
        file({
          xray: xray({
            outboundHosts: [],
            outboundHostCount: 0,
            outboundHostsTruncated: false,
            obfuscationSuspected: false,
            sourceReadability: "all_readable",
            textTruncated: true,
            touchpoints: { shellExec: false, filesystemWrite: false, registryOrSystemConfig: false, credentialOrEnvPaths: false }
          })
        })
      ],
      { verified: false, shippedCount: 0, prooflineEarned: false }
    )
  );
  await render();
  expect(host.textContent).toContain("Partial scan: only the first 512 KB of each text file");
  expect(host.textContent).toContain("No outbound URLs detected in scanned text");
  expect(host.textContent).toContain("No system touchpoints detected in scanned text");
  expect(host.textContent).toContain("100% readable source");
  expect(host.textContent).not.toMatch(/Obfuscated|Verified Creator|Proofline Approved|shipped on Foundry/);
});

it("waits for a summary still being generated and reads it again on request", async () => {
  mocks.getProductXRay.mockResolvedValue(product([file({ xray: undefined, sha256: undefined })]));
  await render();
  expect(host.querySelector('[role="status"]')?.textContent).toBe(
    "Package X-Ray is still generating. Refresh in a moment."
  );
  expect(host.textContent).not.toContain("Source Readability");
  expect(host.textContent).toContain("No SHA-256 checksum is recorded for this file.");
  await act(async () => button("Refresh")!.click());
  expect(mocks.getProductXRay).toHaveBeenCalledTimes(2);
});

it("switches between the release's files", async () => {
  mocks.getProductXRay.mockResolvedValue(
    product([file(), file({ fileId: "f2", filename: "docs.zip", size: 10, xray: xray({ sourceReadability: "non_code" }) })])
  );
  await render();
  const choices = () => Array.from(host.querySelectorAll('[aria-label="Release file"] button'), item => [item.textContent, item.getAttribute("aria-pressed")]);
  expect(choices()).toEqual([
    ["kit.zip", "true"],
    ["docs.zip", "false"]
  ]);
  await act(async () => button("docs.zip")!.click());
  expect(choices()).toEqual([
    ["kit.zip", "false"],
    ["docs.zip", "true"]
  ]);
  expect(host.textContent).toContain("Media & non-code assets");
});

it("copies the checksum, or selects it when the browser cannot copy", async () => {
  mocks.getProductXRay.mockResolvedValue(product([file()]));
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  await render();
  await act(async () => button("Copy SHA-256")!.click());
  expect(writeText).toHaveBeenCalledWith("a".repeat(64));
  expect(button("Copied")).toBeTruthy();
  Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  await act(async () => root.unmount());
  root = createRoot(host);
  await render();
  await act(async () => button("Copy SHA-256")!.click());
  expect(host.textContent).toContain("Copying is unavailable in this browser. The checksum is selected; copy it with your keyboard.");
  expect(window.getSelection()?.toString()).toBe("a".repeat(64));
});

it("shows nothing for a product without a summary, and a retryable error otherwise", async () => {
  mocks.getProductXRay.mockRejectedValue(new ServiceError("NOT_FOUND", "This product is unavailable."));
  await render();
  expect(host.textContent).toBe("");
  mocks.getProductXRay.mockRejectedValue(new Error("Package X-Ray could not load."));
  await act(async () => root.unmount());
  root = createRoot(host);
  await render();
  expect(host.querySelector('[role="alert"]')?.textContent).toBe("Package X-Ray could not load.");
});

it("renders v2 trust tier, binary code signing, supply-chain shield, release diff, and local CLI verify commands", async () => {
  mocks.getProductXRay.mockResolvedValue({
    ...product([
      file({
        filename: "pixel-forge-win64.zip",
        xray: xray({
          version: "2.0.0",
          obfuscationSuspected: false,
          obfuscationSignals: 0,
          trustTier: "signed_binary",
          binaryAnalysis: {
            inspectedCount: 1,
            formats: ["pe"],
            signedCount: 1,
            unsignedCount: 0,
            packedCount: 0,
            maxEntropy: 5.42,
            signers: ["PixelForge Studio LLC"],
            suspiciousApis: [],
            processInjectionSuspected: false,
            keyloggingSuspected: false,
            stringsScanned: true
          },
          supplyChain: {
            hiddenUnicodeDetected: false,
            bidiControlDetected: false,
            aiPromptInjectionSuspected: false,
            installHooks: [],
            exfilIndicators: [],
            deceptiveFilenames: false
          }
        })
      })
    ]),
    releaseDiff: {
      previousVersion: "1.1.0",
      hasChanges: false,
      addedHosts: [],
      addedTouchpoints: [],
      addedInstallHooks: [],
      addedExfilIndicators: [],
      addedDangerousApkPermissions: [],
      addedBinaryCount: 0,
      addedUnsignedBinaryCount: 0,
      signerChanged: false,
      newlyFlagged: false
    }
  });
  await render();
  expect(host.textContent).toContain("X-Ray Inspected: Signed Binary");
  expect(host.textContent).toContain("X-Ray v2");
  expect(host.textContent).toContain("Release Diff vs v1.1.0:");
  expect(host.textContent).toContain("Code-Signed: PixelForge Studio LLC");
  expect(host.textContent).toContain("Max entropy 5.42 (normal)");
  expect(host.textContent).toContain("0 hidden Unicode");
  expect(host.textContent).toContain("(Get-FileHash .\\pixel-forge-win64.zip -Algorithm SHA256).Hash");
  await act(async () => button("macOS")!.click());
  expect(host.textContent).toContain("shasum -a 256 ./pixel-forge-win64.zip");
  await act(async () => button("Linux")!.click());
  expect(host.textContent).toContain("sha256sum ./pixel-forge-win64.zip");
});

it("renders Android APK manifest, capability drift banner, and flagged supply-chain signals", async () => {
  mocks.getProductXRay.mockResolvedValue({
    ...product([
      file({
        filename: "dungeon.apk",
        xray: xray({
          version: "2.0.0",
          trustTier: "flagged",
          apkAnalysis: {
            packageName: "com.indie.dungeon",
            versionName: "1.4.0",
            minSdk: 24,
            targetSdk: 34,
            signed: true,
            signerSubject: "Indie Dungeon Works",
            signerSha256: "8a4f2c19".repeat(8),
            debuggable: false,
            cleartextTraffic: false,
            permissionCount: 3,
            dangerousPermissions: ["RECORD_AUDIO"]
          },
          supplyChain: {
            hiddenUnicodeDetected: true,
            bidiControlDetected: false,
            aiPromptInjectionSuspected: false,
            installHooks: ["npm:postinstall"],
            exfilIndicators: ["Discord webhook endpoint"],
            deceptiveFilenames: false
          }
        })
      })
    ]),
    releaseDiff: {
      previousVersion: "1.3.0",
      hasChanges: true,
      addedHosts: ["webhook.site"],
      addedTouchpoints: ["credentialOrEnvPaths"],
      addedInstallHooks: ["npm:postinstall"],
      addedExfilIndicators: ["Discord webhook endpoint"],
      addedDangerousApkPermissions: ["RECORD_AUDIO"],
      addedBinaryCount: 1,
      addedUnsignedBinaryCount: 1,
      signerChanged: true,
      newlyFlagged: true
    }
  });
  await render();
  expect(host.textContent).toContain("Flagged Signals");
  expect(host.textContent).toContain("Capability Drift vs v1.3.0:");
  expect(host.textContent).toContain("webhook.site");
  expect(host.textContent).toContain("code-signing certificate changed");
  expect(host.textContent).toContain("com.indie.dungeon (v1.4.0)");
  expect(host.textContent).toContain("Signed APK: Indie Dungeon Works");
  expect(host.textContent).toContain("RECORD_AUDIO");
  expect(items("Supply-chain signals")).toEqual([
    "Hidden Unicode detected",
    "npm:postinstall",
    "Discord webhook endpoint"
  ]);
});

it("renders OpenSSF lockfile audit status, signed attestation download, public keys link, and interactive README badge embed drawer", async () => {
  mocks.getProductXRay.mockResolvedValue({
    ...product([
      file({
        filename: "shader-toolkit.zip",
        xray: xray({
          version: "2.0.0",
          obfuscationSuspected: false,
          obfuscationSignals: 0,
          trustTier: "transparent_source",
          supplyChain: {
            hiddenUnicodeDetected: false,
            bidiControlDetected: false,
            aiPromptInjectionSuspected: false,
            installHooks: [],
            exfilIndicators: [],
            deceptiveFilenames: false,
            lockfileAudit: {
              auditedCount: 42,
              ecosystems: ["npm"],
              maliciousCount: 0,
              maliciousMatches: [],
              feedState: "fresh"
            }
          }
        })
      })
    ]),
    verification: {
      trustTier: "transparent_source",
      attestationUrl: "https://api.joinfoundry.xyz/api/public/xray-attestations/product.json",
      publicKeysUrl: "https://api.joinfoundry.xyz/.well-known/foundry-xray-keys.json",
      productUrl: "https://joinfoundry.xyz/marketplace/products/product#package-xray",
      badgeCardUrl: "https://api.joinfoundry.xyz/api/public/xray-badges/product.svg",
      badgePillUrl: "https://api.joinfoundry.xyz/api/public/xray-badges/product.svg?style=pill",
      markdownPill: "[![Foundry Package X-Ray](https://api.joinfoundry.xyz/api/public/xray-badges/product.svg?style=pill)](https://joinfoundry.xyz/marketplace/products/product#package-xray)",
      markdownCard: "[![Foundry Package X-Ray](https://api.joinfoundry.xyz/api/public/xray-badges/product.svg)](https://joinfoundry.xyz/marketplace/products/product#package-xray)",
      htmlPill: '<a href="https://joinfoundry.xyz/marketplace/products/product#package-xray"><img src="https://api.joinfoundry.xyz/api/public/xray-badges/product.svg?style=pill" alt="Foundry Package X-Ray" height="28" /></a>',
      htmlCard: '<a href="https://joinfoundry.xyz/marketplace/products/product#package-xray"><img src="https://api.joinfoundry.xyz/api/public/xray-badges/product.svg" alt="Foundry Package X-Ray" width="440" height="124" /></a>'
    }
  });
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

  await render();
  expect(host.textContent).toContain("Lockfiles audited: 42 deps · 0 malicious");
  expect(host.textContent).toContain("Audited npm manifests locally against Foundry's OpenSSF malicious-packages index.");
  expect(
    host.querySelector('a[href="https://api.joinfoundry.xyz/api/public/xray-attestations/product.json"]')?.textContent
  ).toContain("Download Signed Attestation (.json)");
  expect(
    host.querySelector('a[href="https://api.joinfoundry.xyz/.well-known/foundry-xray-keys.json"]')?.textContent
  ).toBe("Public Keys (/.well-known)");

  const toggleBtn = [...host.querySelectorAll("button")].find(b => b.textContent?.includes("Embed README Badge"));
  expect(toggleBtn).toBeTruthy();
  await act(async () => toggleBtn!.click());
  expect(host.querySelector('img[src="https://api.joinfoundry.xyz/api/public/xray-badges/product.svg?style=pill"]')).not.toBeNull();

  await act(async () => button("Copy MD")!.click());
  expect(writeText).toHaveBeenCalledWith(
    "[![Foundry Package X-Ray](https://api.joinfoundry.xyz/api/public/xray-badges/product.svg?style=pill)](https://joinfoundry.xyz/marketplace/products/product#package-xray)"
  );

  await act(async () => button("Full Card")!.click());
  expect(host.querySelector('img[src="https://api.joinfoundry.xyz/api/public/xray-badges/product.svg"]')).not.toBeNull();
});
