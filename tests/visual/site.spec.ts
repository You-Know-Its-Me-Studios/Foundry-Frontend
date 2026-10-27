import {test,expect,chromium,type Page} from "@playwright/test";
import {mkdir,writeFile,readFile} from "node:fs/promises";
import path from "node:path";
type Entry={id:string;url:string;actor?:string;state?:string};
const phase=process.env.VISUAL_PASS || "before",root=`artifacts/visual/${phase}`;
test("complete route and state rendering inventory",async()=>{
  const extension=path.resolve("tests/visual/zoom-extension");
  const context=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,viewport:{width:1440,height:1000},args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]});
  const worker=context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const page=context.pages()[0] || await context.newPage();
  const manifest=await(await context.request.get("http://localhost:3022")).json();
  const rows:any[]=process.env.VISUAL_RESUME ? JSON.parse(await readFile(`${root}/coverage.json`,"utf8")) : [], errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  const entries:Entry[]=[];
  const add=(id:string,url:string,actor?:string,state="normal")=>entries.push({id,url,actor,state});
  for(const route of ["","projects","people","learning","learning/sessions","learning/reviews","marketplace","marketplace/sell","marketplace/seller-agreement","crews","pricing","about","how-it-works","help","guidelines","terms","privacy","commercial-access-agreement","sign-in","register","forgot-password","reset-password","verify-email","unknown-page"])
    add(route.replaceAll("/","-") || "home","/"+route);
  for(const route of ["projects","people","learning","learning/sessions","learning/reviews","marketplace","crews"])add(route.replaceAll("/","-")+"-empty","/"+route+"?q=unmatched-visual-query","", "no-matches");
  for(const route of ["workspace","workspace/storefront","administration","moderation","projects/new","marketplace/cart"])add("signed-out-"+route.replaceAll("/","-"),"/"+route,undefined,"signed-out");
  const c=manifest.collections;
  for(const p of c.projects)add("project-"+p.id,`/projects/${p.id}`);
  for(const p of c.profiles)add("person-"+p.id,`/people/${p.id}`);
  for(const r of c.roles.slice(0,3))add("role-"+r.id,`/projects/${r.projectId}/roles/${r.id}`);
  for(const p of c.marketProducts)add("product-"+p.id,`/marketplace/products/${p.id}`);
  for(const s of c.marketStores)add("store-"+s.id,`/stores/${s.id}`);
  for(const [kind,records] of Object.entries(c) as [string,any[]][]){
    if(!["resources","memberSessions","reviews","crews","contributions","references","submissions","rolePlans","wrapUps","portfolios","campaigns","sponsorships","support","engagements","alerts"].includes(kind))continue;
    for(const r of records.slice(0,2))add(`${kind}-${r.id}`,kind==="resources"?`/learning/${r.id}`:kind==="memberSessions"?`/learning/sessions/${r.id}`:`/community/${kind}/${r.id}`,r.ownerId || "morgan");
  }
  for(const route of ["workspace","onboarding","workspace/messages","workspace/notifications","workspace/saved","workspace/projects","workspace/recruitment","workspace/learning","workspace/creator","workspace/teams","workspace/publishing","workspace/compare","workspace/analytics","workspace/library","workspace/marketplace-support","marketplace/cart","projects/new"])
    add("member-"+route.replaceAll("/","-"),"/"+route,"alex");
  for(const route of ["workspace/settings","workspace/account","workspace/notifications/preferences","workspace/billing","workspace/publishing"])
    add("account-"+route.split("/").at(-1),"/"+route,"alex");
  for(const tab of ["profile","portfolio","experience","availability","privacy"])add("profile-tab-"+tab,"/workspace/settings?tab="+tab,"alex");
  for(const tab of ["projects","people","resources","products","searches","following"])add("saved-tab-"+tab,"/workspace/saved?tab="+tab,"alex");
  for(const tab of ["applications","invitations","offers","interest"])add("recruitment-"+tab,"/workspace/recruitment?tab="+tab,"morgan");
  for(const tab of ["sessions","reviews","submissions"])add("learning-work-"+tab,"/workspace/learning?tab="+tab,"morgan");
  for(const tab of ["resources","campaigns","sponsorships"])add("creator-"+tab,"/workspace/creator?tab="+tab,"morgan");
  const project=c.projects.find((p:any)=>p.ownerId==="morgan" && p.status==="published");
  for(const tab of ["overview","recruitment","team","updates","milestones","terms","settings","work"])add("manage-"+tab,`/manage/${project.id}/${tab}`,"morgan");
  for(const tab of ["contributions","references","engagements","rolePlans","support","wrapUps"])add("project-work-"+tab,`/manage/${project.id}/work?tab=${tab}`,"morgan");
  add("project-edit",`/projects/${project.id}/edit`,"morgan");
  for(const [kind,field] of [["applications","applicantId"],["invitations","recipientId"],["offers","recipientId"],["conversations","participantIds"]])
    for(const r of c[kind].slice(0,2))add("detail-"+r.id,`/workspace/${kind==="conversations"?"messages":kind}/${r.id}`,Array.isArray(r[field])?r[field][0]:r[field] || "morgan");
  for(const kind of ["resources","sessions","reviews","submissions","crews","contributions","references","rolePlans","wrapUps","portfolios","campaigns","sponsorships","support","engagements","alerts"])
    add("editor-"+kind,`/workspace/editor/${kind}/new?projectId=${project.id}`,"morgan");
  add("challenge-editor","/workspace/editor/sessions/new?type=challenge","morgan");
  for(const tab of ["setup","products","team","billing","discounts","transactions"])add("storefront-"+tab,"/workspace/storefront?tab="+tab,"morgan");
  add("product-editor","/workspace/marketplace/products/new","morgan");
  for(const p of c.marketProducts.slice(0,1)){add("product-edit",`/workspace/marketplace/products/${p.id}`,"morgan");add("product-preview",`/workspace/marketplace/products/${p.id}/preview`,"morgan");}
  for(const tab of ["overview","pricing","resources","orders","credits","inventory","campaigns","sponsorships","reports"])add("admin-"+tab,"/administration?tab="+tab,"morgan");
  for(const route of ["administration/marketplace","moderation","moderation/discord"])add(route.replaceAll("/","-"),"/"+route,"morgan");
  for(const route of ["administration","administration/marketplace","moderation","moderation/discord"])add("permission-"+route.replaceAll("/","-"),"/"+route,"alex","permission-denied");
  for(const route of ["projects/missing","people/missing","projects/missing/roles/missing","learning/missing","learning/sessions/missing","community/reviews/missing","marketplace/products/missing","stores/missing","portfolio/missing","workspace/applications/missing","workspace/invitations/missing","workspace/offers/missing","workspace/messages/missing","manage/missing"])add("missing-"+route.replaceAll("/","-"),"/"+route,"alex","unavailable");
  for(const route of ["learning/start/join","learning/start/project","learning/start/work","learning/tools","products/missing","workspace/updates","workspace/creator?tab=products","workspace/creator?tab=portfolios","community/partners/missing","workspace/editor/partners/new"])add("route-"+route.replace(/[^a-zA-Z0-9]/g,"-"),"/"+route,"alex","navigation");
  for(const entry of entries)if(entry.actor && !manifest.accounts.some((a:any)=>a.profileId===entry.actor))entry.actor=undefined;
  entries.sort((a,b)=>(a.actor || "").localeCompare(b.actor || ""));
  await mkdir(root,{recursive:true});await writeFile(`${root}/inventory.json`,JSON.stringify(entries,null,2));
  let actor:string|undefined;
  try{
    for(const entry of entries){
      if(process.env.VISUAL_RESUME && rows.filter(r=>r.id===entry.id).length===4)continue;
      if(actor!==entry.actor){
        let session=await(await context.request.get("http://localhost:3021/api/auth/session")).json();
        if(actor)await context.request.post("http://localhost:3021/api/auth/logout",{headers:{"X-CSRF-Token":session.csrfToken}});
        if(entry.actor){const a=manifest.accounts.find((a:any)=>a.profileId===entry.actor);if(!a)throw Error("Missing isolated persona "+entry.actor);session=await(await context.request.get("http://localhost:3021/api/auth/session")).json();const login=await context.request.post("http://localhost:3021/api/auth/login",{headers:{"X-CSRF-Token":session.csrfToken},data:{email:a.email,password:manifest.password}});if(!login.ok())throw Error("Isolated sign-in failed: "+login.status());}
        actor=entry.actor;
      }
      await page.goto("http://localhost:5191"+entry.url);await page.locator("main").waitFor();
      await page.waitForLoadState("networkidle");await page.evaluate(()=>document.fonts.ready);
      const pageErrors=errors.splice(0);
      for(const [width,zoom] of [[1440,1],[768,1],[375,1],[1280,2]]){
        await page.setViewportSize({width,height:1000});
        const actualZoom=await worker.evaluate(async({factor})=>(globalThis as any).setFoundryZoom(factor),{factor:zoom});
        expect(actualZoom).toBe(zoom);
        await page.evaluate(()=>document.fonts.ready);
        // Reach the entire page, including content below the first viewport.
        await page.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=innerHeight){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(r));}scrollTo(0,0);});
        const layout=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,title:document.title,heading:document.querySelector("main h1")?.textContent,overflow:[...document.querySelectorAll("main *")].filter(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&s.position!=="fixed"&&(r.right>innerWidth+2||r.left< -2)&&!e.closest('.tab-bar,.account-nav,.code-block');}).slice(0,12).map(e=>({tag:e.tagName,cls:e.className,text:e.textContent?.slice(0,85)}))}));
        const file=`${root}/${entry.id}-${width}${zoom===2?"-zoom200":""}.png`;
        await page.screenshot({path:file,fullPage:true});
        rows.push({...entry,viewport:width,zoom,actualZoom,...layout,file,pageErrors});
      }
      // Ordinary disclosure controls are inspected expanded; no submit actions.
      const summaries=page.locator("main details > summary");
      if(await summaries.count()){
        for(const summary of await summaries.all()){if(await summary.isVisible() && !await summary.evaluate(e=>(e.parentElement as HTMLDetailsElement).open))await summary.click();}
        await page.screenshot({path:`${root}/${entry.id}-expanded-zoom200.png`,fullPage:true});
      }
      await writeFile(`${root}/coverage.json`,JSON.stringify(rows,null,2));
      console.log(`Rendered ${entry.id} (${rows.length/4}/${entries.length})`);
    }
  }finally{await context.close();}
  expect(rows.filter(r=>r.scrollWidth>r.width+2).map(r=>`${r.id}:${r.viewport}:${r.zoom}`),"Unintended page overflow").toEqual([]);
  expect(rows.filter(r=>r.pageErrors.length),"Runtime errors").toEqual([]);
});
