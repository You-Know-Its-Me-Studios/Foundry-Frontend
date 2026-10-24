import { chromium } from '@playwright/test';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1060}});const errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
for(const route of ['/','/projects/threadline','/projects?disciplines=AI+Evaluation&commitments=41-plus','/people/avery','/how-it-works']){
 await page.goto('http://127.0.0.1:4174'+route);await page.locator('.site-header').waitFor();await page.evaluate(()=>document.fonts.ready);
 if(route.includes('?'))await page.locator('.results-summary').filter({hasText:/\d+ projects/}).waitFor();
 await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(async i=>{i.loading='eager';await i.decode();})));
 if(route==='/')await page.screenshot({path:'screenshots/production-home-1440.png',fullPage:true});
 if(route==='/projects/threadline'){const im=page.locator('.project-cover img');await im.evaluate(el=>el.scrollIntoView({block:'center'}));await im.screenshot({path:'screenshots/production-threadline-large-1440.png'});}
 await page.reload();await page.locator('.site-header').waitFor();
}
console.log(JSON.stringify({routes:5,errors}));await browser.close();if(errors.length)process.exitCode=1;
