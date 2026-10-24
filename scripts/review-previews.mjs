import { chromium } from '@playwright/test';
const ids=['threadline','relay','patchwork','fieldnotes','quiet-hours','waypoint'];
const browser=await chromium.launch({channel:'chrome',headless:true});
for(const width of [1440,375]){
 const page=await browser.newPage({viewport:{width,height:1000}});
 for(const id of ids){
  await page.goto(`http://127.0.0.1:4173/projects/${id}`);
  const image=page.locator('.project-cover img');await image.waitFor();await image.evaluate(async el=>{await el.decode();el.scrollIntoView({block:'center'})});
  await image.screenshot({path:`screenshots/${id}-large-${width}.png`});
 }
 await page.close();
}
await browser.close();
