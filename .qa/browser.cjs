const { chromium } = require('playwright-core');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');

(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Users/alank/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--no-sandbox']});
 const results=[];
 for(const [w,h] of [[1920,1080],[1440,900],[1366,768],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,740]]){
  const page=await browser.newPage({viewport:{width:w,height:h}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url());});
  await page.addInitScript(()=>{window.webVitals={lcp:0,cls:0,long:0};new PerformanceObserver(list=>{for(const entry of list.getEntries())window.webVitals.lcp=entry.startTime;}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const entry of list.getEntries())if(!entry.hadRecentInput)window.webVitals.cls+=entry.value;}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(list=>{window.webVitals.long+=list.getEntries().length;}).observe({type:'longtask',buffered:true});});
  await page.goto('http://127.0.0.1:3848/',{waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:'.qa/hero-'+w+'.png'});
  const metrics=await page.evaluate(()=>{
   const bounds=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
   const cta=document.querySelector('.hero-cta');
   const [x,y,w,h]=bounds('.hero-cta');
   return {scrollX:document.documentElement.scrollWidth-innerWidth,scrollY:scrollY,hero:bounds('.hero'),cta:bounds('.hero-cta'),header:bounds('.header'),quick:bounds('.quick'),hit:cta.contains(document.elementFromPoint(x+w/2,y+h/2)),vitals:window.webVitals,js:performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.js')).reduce((t,e)=>t+e.transferSize,0),font:document.fonts.check('16px "Onest Variable"')};
  });
  assert.equal(metrics.scrollX,0);
  assert(metrics.hero[3]<=h && metrics.cta[1]+metrics.cta[3]<=h && metrics.hit);
  for(const section of await page.locator('[data-section-id]').all())await section.scrollIntoViewIfNeeded();
  await page.evaluate(async()=>{for(const img of document.images){img.loading='eager';}await Promise.all([...document.images].map(img=>img.decode()));});
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:'.qa/page-'+w+'.png',fullPage:true});
  const menu = page.getByRole('button',{name:'Меню', exact:true});
  if (w > 900) {
   const nav = page.locator('#desktop-navigation');
   const menuPath = menu.locator('path');
   assert.equal(await menu.getAttribute('aria-expanded'), 'true');
   assert.match(await menuPath.getAttribute('d'), /^M5 /);
   assert(await nav.isVisible());
   const position = await Promise.all([nav.boundingBox(), menu.boundingBox()]);
   assert(position[0].x > 0 && position[0].x + position[0].width <= position[1].x + 2);
   assert.equal(await page.locator('dialog[open]').count(),0);
   await menu.click();
   assert.equal(await menu.getAttribute('aria-expanded'), 'false');
   assert.match(await menuPath.getAttribute('d'), /^M19 /);
   assert.equal(await nav.isVisible(),false);
   await menu.click();
   assert(await nav.isVisible());
   await page.keyboard.press('Escape');
   assert.equal(await nav.isVisible(),false);
   await menu.click();
   await nav.getByRole('link',{name:'Цены'}).click();
   assert(page.url().endsWith('#prices'));
   assert.equal(await nav.isVisible(),false);
   await page.evaluate(()=>scrollTo(0,0));
  } else {
   assert.equal(await menu.getAttribute('aria-expanded'),'false');
   await menu.click();
   assert(await page.getByRole('dialog',{name:'Навигация'}).isVisible());
   await page.keyboard.press('Escape');
  }
  await page.locator('.hero-cta').click();
  assert.equal(await page.locator('[name=intent]').inputValue(),'Рассчитать стоимость');
  await page.getByRole('link',{name:'Подобрать тёплое'}).click();
  assert.equal(await page.locator('[name=service]').inputValue(),'Тёплое остекление');
  assert.equal(await page.locator('[name=intent]').inputValue(),'Подобрать остекление');
  const width=page.locator('[name=width]');
  await width.fill('0');
  await page.getByRole('button',{name:'Подготовить заявку'}).click();
  assert.equal(await width.evaluate(el=>el.validity.rangeUnderflow),true);
  assert.equal(await page.locator('.contact-panel').isVisible(),false);
  await width.fill('3.2');
  await page.locator('[name=details]').fill('Проверка');
  await page.getByRole('button',{name:'Подготовить заявку'}).click();
  const panel=page.getByRole('dialog',{name:'Как вам удобнее связаться?'});
  assert(await panel.isVisible());
  assert((await panel.getByRole('textbox').inputValue()).includes('Ширина: 3.2 м'));
  assert.equal(await panel.getByRole('link',{name:'MAX'}).getAttribute('href'),'https://max.ru/');
  await panel.getByRole('button',{name:'Скопировать заявку'}).click();
  await page.waitForFunction(()=>Boolean(document.querySelector('.status').textContent));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.activeElement?.textContent.trim()==='Подготовить заявку');
  assert.equal(await width.inputValue(),'3.2');
  assert.deepEqual(errors,[]);
  results.push({w,h,...metrics,errors});
  console.log(w,h,Math.round(metrics.vitals.lcp),metrics.vitals.cls,metrics.js);
  await page.close();
 }
 await fs.writeFile('.qa/browser.json',JSON.stringify(results,null,2));
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});


