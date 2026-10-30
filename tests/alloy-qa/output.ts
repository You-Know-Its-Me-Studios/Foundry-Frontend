import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

export const outputDirectory = resolve(process.env.ALLOY_QA_OUTPUT_DIR || "test-results/alloy-qa");
for (const directory of ["data", "screenshots", "traces", "coverage"]) {
  mkdirSync(resolve(outputDirectory, directory), { recursive: true });
}
