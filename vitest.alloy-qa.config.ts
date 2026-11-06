import {defineConfig} from 'vitest/config';
import {readFileSync} from 'node:fs';
const out=readFileSync('../QA/Alloy/CURRENT_RUN.txt','utf8').trim().replaceAll('\\','/');
export default defineConfig({test:{include:['src/alloy/**/*.test.{ts,tsx}','tests/unit/alloy*.test.ts'],environment:'node',coverage:{enabled:true,provider:'custom',customProviderModule:`${out}/analysis-tools/node_modules/@vitest/coverage-v8/dist/index.js`,include:['src/alloy/**/*.{ts,tsx}'],exclude:['src/alloy/**/*.test.*'],reporter:['json','json-summary','html','text'],reportsDirectory:`${out}/coverage/frontend`}}});
