import { describe, expect, it } from "vitest";
import { selectUploadFiles } from "./hooks";

describe("selectUploadFiles", () => {
  it("rethrows the underlying error when task.run catches and returns undefined", async () => {
    const swallowedRun = async (work: () => Promise<boolean>) => {
      try {
        return await work();
      } catch {
        return undefined;
      }
    };
    await expect(
      selectUploadFiles(swallowedRun, async () => {
        throw new Error("This product already has that version.");
      })
    ).rejects.toThrow("This product already has that version.");
  });

  it("falls back to the queue message when run skips execution without throwing", async () => {
    const skippedRun = async () => undefined;
    await expect(selectUploadFiles(skippedRun, async () => {})).rejects.toThrow(
      "The upload didn't finish. Check the upload queue, or choose the file again if it isn't listed."
    );
  });

  it("resolves when the upload work completes", async () => {
    const passRun = async (work: () => Promise<boolean>) => work();
    await expect(selectUploadFiles(passRun, async () => {})).resolves.toBeUndefined();
  });
});
