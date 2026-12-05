import { test,expect } from "@playwright/test";
import { resolve } from "node:path";
import { evidence,fixture,login } from "./helpers";

test("Foundry retains its own frame, branding and controls after leaving Alloy",async({page,context})=>{
  await fixture(context);await login(context);await page.goto("/alloy");await expect(page.locator(".alloy-layout")).toBeVisible();
  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:992});let origin:number|undefined,frameWidth:number|undefined;
    for(const path of ["/projects","/pricing","/how-it-works"]) {
      await page.goto(path);const frame=page.locator(".page-frame");await expect(frame).toBeVisible();await expect(frame.locator("h1")).toBeVisible();await page.evaluate(()=>document.fonts.ready);
      await expect(page.locator(".alloy-layout")).toHaveCount(0);await expect(page.locator('.site-header .family-bar .family-app-is-foundry img')).toHaveAttribute("src",/foundry-wordmark/);
      const bounds=await frame.boundingBox();expect(bounds).not.toBeNull();origin??=bounds!.x;frameWidth??=bounds!.width;expect(bounds!.x).toBe(origin);expect(bounds!.width).toBe(frameWidth);
      expect(await frame.evaluate(node=>getComputedStyle(node).backgroundColor)).toBe("rgba(0, 0, 0, 0)");expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.screenshot({path:resolve(evidence,`foundry-${path.slice(1)}-${width}.png`)});
      if(path==="/how-it-works")expect(await frame.locator("ol > li").count()).toBeGreaterThanOrEqual(4);
    }
  }
});
