import ts from 'typescript';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

// Read the actual router AST; do not import main.tsx or start application effects.
const source = ts.createSourceFile('main.tsx', fs.readFileSync('src/main.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const declarations = new Map();
function visit(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) declarations.set(node.name.text, node.initializer);
  ts.forEachChild(node, visit);
}
visit(source);
const text = node => node?.getText(source) || '';
const property = (node, name) => node.properties.find(p => ts.isPropertyAssignment(p) && p.name.getText(source) === name)?.initializer;
function array(node, condition = '') {
  if (ts.isParenthesizedExpression(node)) return array(node.expression, condition);
  if (ts.isIdentifier(node)) return array(declarations.get(node.text), condition);
  if (ts.isConditionalExpression(node)) return [...array(node.whenTrue, `${condition} ${text(node.condition)}`.trim()), ...array(node.whenFalse, `${condition} !(${text(node.condition)})`.trim())];
  if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap(item => ts.isSpreadElement(item) ? array(item.expression, condition) : [{ node: item, condition }]);
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'map') {
    const values = node.expression.expression.elements;
    return values.map(item => ({ mappedPath: item.text, condition, element: 'Information' }));
  }
  throw new Error(`Unrecognized router array: ${text(node)}`);
}
function flatten(node, parent = '', shells = [], condition = '') {
  return array(node, condition).flatMap(entry => {
    if (entry.mappedPath) return [{ path: `${parent}/${entry.mappedPath}`, element: entry.element, shells, condition: entry.condition }];
    const own = property(entry.node, 'path');
    const path = `${parent}${own ? `/${own.text}` : ''}`.replace(/\/{2,}/g, '/');
    const element = text(property(entry.node, 'element')).replace(/\s+/g, ' ');
    const children = property(entry.node, 'children');
    return children ? flatten(children, path, [...shells, element].filter(Boolean), entry.condition) : [{ path: path || '/', element, shells, condition: entry.condition }];
  });
}
const host = declarations.get('hostRoutes');
const foundry = flatten(declarations.get('routes'));
const alloyHost = flatten(host.whenTrue);
const adminHost = flatten(host.whenFalse.whenTrue);
const alloySource = ts.createSourceFile('AlloyApp.tsx', fs.readFileSync('src/alloy/AlloyApp.tsx', 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const alloy = [];
function alloyVisit(node) {
  if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText(alloySource) === 'Route') {
    const attributes = node.attributes.properties;
    const path = attributes.find(a => a.name?.text === 'path')?.initializer?.text;
    const element = attributes.find(a => a.name?.text === 'element')?.initializer?.getText(alloySource);
    alloy.push({ path: path ? `/${path}` : '/', element });
  }
  ts.forEachChild(node, alloyVisit);
}
alloyVisit(alloySource);
for (const path of ['/settings/account', '/settings/security', '/settings/agreements']) alloy.push({ path, element: 'AlloyContent accountPage intercept (before membership shell)' });
const familyCode = ts.transpileModule(fs.readFileSync('src/domain/layout-family.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const familyContext = { exports: {}, URLSearchParams }; vm.runInNewContext(familyCode, familyContext);
for (const route of foundry) route.family = familyContext.exports.layoutFamily(route.path);
const identity = { path: '/identity/complete', element: '<IdentityComplete />', shells: [], condition: 'all platform React routers; custom host replaces router' };
const inventory = {
  generatedAt: new Date().toISOString(), revision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  counts: { foundryLeaves: foundry.length, foundryLiveLeaves: foundry.filter(r => !r.condition.includes('isDemoMode')).length, alloyHostOuterLeaves: alloyHost.length, alloyInternalLeavesIncludingIntercepts: alloy.length, adminHostLeaves: adminHost.length, sharedIdentity: 1 },
  caveat: 'Declaration inventory is not browser verification. Counts include wildcard/alias routes, dynamic patterns once, and demo-only preview explicitly. Foundry /alloy/* delegates the internal Alloy routes. Host tables overlap shared auth; do not add counts as unique screens.',
  foundry, alloyHost, alloy, adminHost, identity,
  workerAndCustom: [
    { host: 'status.joinfoundry.xyz', routes: ['/', '/incidents', '/incidents/:id', '/history (redirect)', '*'], source: 'worker/status.ts; worker/status-view.ts', note: 'Independent Worker HTML, not the React router' },
    { host: 'other attached non-platform hosts', routes: ['/', 'destination redirects', '/portfolio-media/:id', '/portfolio-media/:id/attachment'], source: 'src/main.tsx CustomPortfolio; worker/portfolio-media.ts', note: 'Session-free public portfolio with publication-checked media boundary' },
  ],
};
fs.mkdirSync('artifacts/redesign-corrections', { recursive: true });
fs.writeFileSync('artifacts/redesign-corrections/route-inventory.json', JSON.stringify(inventory, null, 2));
console.log(JSON.stringify(inventory.counts));