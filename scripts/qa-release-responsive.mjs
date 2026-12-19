import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.ARTPRAXIS_BASE_URL || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, headless: true });
const sizes = [320, 375, 390, 768, 1024, 1440];
try {
  for(const width of sizes){
    const page = await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce",isMobile:width<500,hasTouch:width<500});
    let errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base+"/stability-preview",{waitUntil:"domcontentloaded",timeout:90000});
    await page.locator("[data-qa-ready=true]").waitFor({timeout:45000});
    await page.getByRole("tab",{name:"Overview",exact:true}).waitFor({timeout:45000});
    await page.getByRole("tab",{name:"Overview",exact:true}).focus();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("tab",{name:"Lesson",exact:true}).waitFor();
    await page.getByRole("tab",{name:"Lesson",exact:true,selected:true}).waitFor({timeout:10000});
    const result = await page.evaluate(()=>({
      width:document.documentElement.clientWidth,
      scrollWidth:document.documentElement.scrollWidth,
      visibleStageNav:[...document.querySelectorAll(".stage-scroll-nav")].filter(x=>x.getBoundingClientRect().height>0).length,
      active:document.activeElement?.textContent,
      focus: getComputedStyle(document.activeElement).outlineStyle,
      allImagesLabelled:[...document.images].every(img=>img.hasAttribute("alt")),
      bodyFont:getComputedStyle(document.body).fontFamily,
    }));
    console.log(JSON.stringify({width,...result,errors}));
    assert.ok(result.scrollWidth <= result.width+2, "horizontal page overflow");
    assert.equal(result.visibleStageNav,1);
    assert.equal(result.active,"Lesson");
    assert.equal(result.allImagesLabelled,true);
    assert.equal(errors.length,0);
    await page.close();
  }
  for (const width of [390,1440]){
    const page=await browser.newPage({viewport:{width,height:900},reducedMotion:"reduce"});
    await page.goto(base,{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{level:1}).waitFor();
    const measure=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(measure.scroll<=measure.width+2);
    console.log("home",width,measure);
    await page.goto(base+"/studio/new",{waitUntil:"domcontentloaded"});
    await page.getByRole("heading",{name:"Sign in",exact:true}).waitFor({timeout:30000});
    console.log("sign in",width,"visible");
    await page.close();
  }
} finally {await browser.close();}
