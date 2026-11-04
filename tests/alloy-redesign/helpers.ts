import { expect, type BrowserContext, type Page } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

export const api="http://localhost:4319/api", control="http://localhost:4320", headers={"X-Foundry-App":"alloy"};
export const evidence=resolve("artifacts/alloy-redesign");
/** These are interaction checks, so respect the real admission budget rather than load-test it. */
export async function reserveReadBudget(context:BrowserContext,minimum=650) {
  const response=await context.request.get(`${api}/auth/session`,{headers});
  const budget=response.headers()["ratelimit"]?.match(/"1000-in-1min";\s*r=(\d+);\s*t=(\d+)/);
  if(budget&&Number(budget[1])<minimum)await new Promise(resolve=>setTimeout(resolve,Number(budget[2])*1000+100));
}
export async function login(context:BrowserContext,who="alice") {
  const fixture=await (await context.request.get(`${control}/fixture`)).json(); expect(fixture.isolated).toBe(true);
  await reserveReadBudget(context);
  const reset=await context.request.post(`${control}/qa-reset-limits`);expect(reset.ok()).toBe(true);
  const csrf=(await (await context.request.get(`${api}/auth/session`,{headers})).json()).csrfToken;
  const response=await context.request.post(`${api}/auth/login`,{headers:{...headers,"X-CSRF-Token":csrf},data:{email:`${who}@alloy.test`,password:"Alloy browser test password 2026!"}});
  expect(response.ok(),await response.text()).toBe(true);
  const session=await (await context.request.get(`${api}/auth/session`,{headers})).json();
  if(session.account?.onboardingRequired) {
    let state=await (await context.request.get(`${api}/workspace/onboarding`,{headers})).json();
    for(const [step,fields] of [["goals",{goals:["learn"]}],["profile",{profile:{headline:"",bio:"",disciplines:[],visibility:"members"}}],["finish",{}]] as const) {
      const saved=await context.request.put(`${api}/workspace/onboarding`,{headers:{...headers,"X-CSRF-Token":session.csrfToken},data:{revision:state.revision,requestId:crypto.randomUUID(),action:"continue",step,...fields}});
      expect(saved.ok(),await saved.text()).toBe(true);state=await saved.json();
    }
  }
  return fixture;
}
export async function read(context:BrowserContext,path:string) { const response=await context.request.get(`${api}/alloy${path}`,{headers});expect(response.ok(),await response.text()).toBe(true);return response.json(); }
export async function post(context:BrowserContext,path:string,data:object={}) { const {csrfToken}=await (await context.request.get(`${api}/auth/session`,{headers})).json();const response=await context.request.post(`${api}/alloy${path}`,{headers:{...headers,"X-CSRF-Token":csrfToken},data});expect(response.ok(),await response.text()).toBe(true);return response.json(); }
export async function fixture(context:BrowserContext) { const response=await context.request.post(`${control}/qa-redesign-fixture`);expect(response.ok(),await response.text()).toBe(true);const data=await response.json();expect(data.isolated).toBe(true);return data; }
export async function capture(page:Page,file:string) {
  const filename=file.endsWith(".png")?file:`${file}.png`, bytes=readFileSync(resolve("references/redesign/Alloy-Redesign-Mockups",filename));
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);await page.setViewportSize({width,height});
  await page.evaluate(()=>document.fonts.ready);await expect(page.locator(".alloy-layout")).toBeVisible();
  await expect(page.locator(".alloy-loading")).toHaveCount(0);
  await expect(page.locator(".alloy-artwork-loading")).toHaveCount(0);
  await expect.poll(()=>page.locator("img").evaluateAll(images=>images.filter(image=>image.getClientRects().length&&!image.complete).length)).toBe(0);
  mkdirSync(resolve(evidence,"rendered"),{recursive:true});await page.screenshot({path:resolve(evidence,"rendered",filename)});
  const geometry=await page.evaluate(()=>({url:location.pathname+location.search,viewport:{width:innerWidth,height:innerHeight},scrollWidth:document.documentElement.scrollWidth,shell:[".alloy-sidebar",".alloy-context-toolbar",".alloy-main"].map(selector=>{const node=document.querySelector(selector)!;return {selector,rect:node.getBoundingClientRect().toJSON(),font:getComputedStyle(node).font};})}));
  writeFileSync(resolve(evidence,"rendered",filename.replace(".png",".json")),JSON.stringify(geometry,null,2));return geometry;
}
