const { chromium, devices } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base=process.env.QA_BASE_URL || 'http://127.0.0.1:3917/';

async function run(browser,width,reduced){
  const options={viewport:{width,height:width>900?900:844},reducedMotion:reduced?'reduce':'no-preference'};
  const page=await browser.newPage(width>900?options:{...devices['iPhone 13'],...options,deviceScaleFactor:1});
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.dataset.opening==='ready'&&document.documentElement.hasAttribute('data-scroll-chapters'));
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    const observations=[];
    const links=[['Услуги','services'],['Портфолио','works'],['Цены','prices'],['Контакты','contacts']];
    for(const [name,id] of links){
      const desktop=width>900;
      const menu=page.getByRole('button',{name:'Меню',exact:true});
      if(desktop) assert.equal(await menu.count(),0);
      else await menu.click();
      const nav=desktop?page.locator('#desktop-navigation'):page.getByRole('dialog',{name:'Навигация'});
      const link=nav.getByRole('link',{name,exact:true});
      await link.focus();
      const start=await page.evaluate(()=>scrollY);
      await page.evaluate(()=>{
        window.menuScrollSamples=[];
        const end=performance.now()+1650;
        function collect(now){
          window.menuScrollSamples.push(scrollY);
          if(now<end)requestAnimationFrame(collect);
        }
        requestAnimationFrame(collect);
      });
      if(desktop)await link.press('Enter');
      else await link.tap();
      try{
        await page.waitForFunction(id=>location.hash==='#'+id&&document.activeElement?.id===id&&!document.querySelector('.menu-panel[open]'),id,{timeout:3500});
        await page.waitForFunction(()=>[...document.querySelectorAll('.menu-toggle')].filter(e=>e.getClientRects().length).every(e=>e.getAttribute('aria-expanded')==='false'));
      }catch(error){
        console.log(width,reduced,id,await page.evaluate(()=>({hash:location.hash,y:scrollY,focus:document.activeElement?.id,inert:[...document.querySelectorAll('[data-story-scene]')].map(e=>[e.id,e.inert]),frames:window.menuScrollSamples?.filter((x,i,a)=>i===0||x!==a[i-1])})));
        throw error;
      }
      const result=await page.evaluate(id=>({
        y:scrollY,
        samples:window.menuScrollSamples,
        hash:location.hash,
        top:Math.round(document.getElementById(id).getBoundingClientRect().top),
        headerBottom:document.querySelector('.header').getBoundingClientRect().bottom,
        story:document.querySelector('[data-story-current]')?.id||null,
      }),id);
      const intermediate=new Set(result.samples.filter(y=>y>start+8&&y<result.y-8)).size;
      if(reduced)assert.equal(intermediate,0,JSON.stringify(result));
      else assert(intermediate>=5,name+' skipped: '+JSON.stringify(result));
      if(!reduced&&(id==='services'||id==='works'))assert.equal(result.story,id);
      if(id==='prices')assert(Math.abs(result.top-result.headerBottom)<=2);
      if(desktop) assert(await nav.isVisible());
      else assert.equal(await menu.getAttribute('aria-expanded'),'false');
      observations.push({id,start,end:result.y,intermediate});
    }
    await page.goBack();
    await page.waitForFunction(()=>location.hash==='#prices');
    await page.goForward();
    await page.waitForFunction(()=>location.hash==='#contacts');
    assert.equal(errors.length,0);
    return {width,reduced,observations};
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || 'C:/Users/alank/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--no-sandbox']});
  try{
    const results=[];
    for(const [width,reduced] of [[1440,false],[390,false],[390,true]]){
      const value=await run(browser,width,reduced);
      results.push(value);
      console.log(JSON.stringify(value));
    }
    await fs.writeFile('.qa/menu-scroll-results.json',JSON.stringify(results,null,2));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
