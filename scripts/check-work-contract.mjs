import { readFile, writeFile } from "node:fs/promises";
const source = new URL("../../Backend/src/work/models.ts", import.meta.url);
const target = new URL("../src/work/models.ts", import.meta.url);
const contract = `// Generated from Backend/src/work/models.ts. Run node scripts/check-work-contract.mjs --write.\n${await readFile(source, "utf8")}`;
if (process.argv.includes("--write")) await writeFile(target, contract);
else if (await readFile(target, "utf8") !== contract) throw new Error("Work wire contract differs from Backend. Regenerate and review the change.");
// Labels remain repository-owned. Catch drift in the category values accepted by public sharing.
const categories = text => text.match(/export const PROJECT_CATEGORIES = \[([\s\S]*?)\] as const;/)?.[1];
const frontendCategories = categories(await readFile(new URL("../src/domain/labels.ts", import.meta.url), "utf8"));
const backendCategories = categories(await readFile(new URL("../../Backend/src/domain/labels.ts", import.meta.url), "utf8"));
if (!frontendCategories || frontendCategories !== backendCategories) throw new Error("Public work categories differ between repositories. Review both lists.");
