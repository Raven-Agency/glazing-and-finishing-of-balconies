const { chromium, devices } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const sharp = require('sharp');
const base = 'http://127.0.0.1:3917/';
const screens = [[1920,1080],[1440,900],[1366,768],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,740]];
const scenes = [
  ['comparison-photo', '.comparison-photo', ['cold', 'warm']],
  ['gallery', '.gallery-main .gallery-photo', ['glass', 'desk']],
  ['material-grid', '.material-object', ['profile-glass', 'profile-metal']],
];
const browserPath = 'C:/Users/alank/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe';

async function observe(page, names, samples, section) {
  const values = await page.evaluate(({names,section}) => {
    const host = document.querySelector(section);
    return {
      y: Math.round(scrollY), vh: Math.round(visualViewport.height),
      tracks: names.map(name => {
        const e = document.querySelector('[data-motion-track="' + name + '"]');
        const style = getComputedStyle(e);
        const a = e.getAnimations()[0];
        return [name, Number(style.opacity), style.strokeDashoffset, style.transform, a ? Math.round(a.currentTime) : null];
      }),
      labels: section.includes('gallery') ? [...host.querySelectorAll('.image-labels span')].map(e => getComputedStyle(e).borderColor) : [],
    };
  }, {names,section});
  samples.push(values);
  return values;
}

async function artworkPixels(page, name, width, time, coarse) {
  const selector = '[data-motion-track="' + name + '"]';
  await page.locator(selector).evaluate((element,time) => {
    const animation=element.getAnimations()[0];
    if(animation){animation.pause();animation.currentTime=time;}
  },time);
  const active = await page.screenshot({
    path: '.qa/motion-' + width + '-' + name + '-active.png',
    style: '[data-motion-track]:not('+selector+') {visibility:hidden!important}',
  });
  const staticFrame = await page.screenshot({ style: '[data-motion-track] {visibility:hidden!important}' });
  if(coarse)await page.locator(selector).evaluate(element=>element.getAnimations()[0]?.play());
  const [a, b] = await Promise.all([active, staticFrame].map(png => sharp(png).removeAlpha().raw().toBuffer()));
  let visiblePixels = 0;
  for (let i=0; i<a.length; i+=3) {
    if (Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2])) > 8) visiblePixels++;
  }
  return visiblePixels;
}

async function scenesAtSize(browser, width, height) {
  const touch = width <= 900;
  const context = await browser.newContext(touch
    ? {...devices['iPhone 13'], viewport:{width,height}, deviceScaleFactor:1}
    : {viewport:{width,height}});
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) });
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.opening === 'ready');
    const hero = await page.evaluate(() => {
      const root = document.documentElement;
      const cta = document.querySelector('.hero-cta');
      const bounds = cta.getBoundingClientRect();
      const svg = document.querySelector('[data-hero-light="' + (innerWidth > 900 ? 'wide' : 'narrow') + '"]');
      const el = document.elementFromPoint(bounds.left + bounds.width/2,bounds.top + bounds.height/2);
      return {
        hit:cta.contains(el), bottom:bounds.bottom, overflow:root.scrollWidth-innerWidth,
        ready:document.querySelector('.hero-image').dataset.readiness,
        active:svg.getAnimations().length, input: matchMedia('(pointer:coarse)').matches,
      };
    });
    assert.equal(hero.ready,'ready');
    assert(hero.hit && hero.bottom <= height && hero.overflow === 0);
    assert(hero.active > 0);
    await page.waitForTimeout(125);
    await page.screenshot({path:'.qa/motion-'+width+'-hero-active.png'});
    await page.waitForTimeout(560);
    await page.screenshot({path:'.qa/motion-'+width+'-hero-settled.png'});
    const perScene = [];
    for (const [group, host, names] of scenes) {
      const section = page.locator('.'+group);
      const bounds = await page.locator(host).evaluate(e => {
        const r=e.getBoundingClientRect();
        return [r.top+scrollY,r.height];
      });
      const y = Math.max(0, bounds[0]-height-140);
      await page.evaluate(y=>scrollTo(0,y),y);
      await page.waitForFunction(group => document.querySelector('.'+group).dataset.sceneReadiness === 'ready',group);
      const rows = [];
      const pixels = {};
      let labelsVisible = [false,false];
      const coarse = width <= 720;
      const step = Math.round(height * (coarse ? .095 : .063));
      const end = bounds[0] + bounds[1] + 30;
      for (let i=y; i<end; i+=step) {
        if (touch) await page.evaluate(y=>scrollTo(0,y),i);
        else if (i!==y) await page.mouse.wheel(0,step);
        await page.waitForTimeout(coarse ? 78 : 42);
        const v = await observe(page,names,rows,host);
        for (const [name, opacity,,,time] of v.tracks) {
          if (opacity > .21 && !(pixels[name] >= 12)) {
            pixels[name] = await artworkPixels(page,name,width,time,coarse);
          }
        }
        v.labels.forEach((value,index) => {if(value!=='rgba(255, 255, 255, 0.404)')labelsVisible[index]=true});
      }
      for (const name of (coarse && group!=='comparison-photo' ? names.slice(0,1) : names)) {
        assert(pixels[name]>=12, width+' sampled no visible '+name+' from '+bounds+' pixels '+JSON.stringify(pixels)+' samples '+JSON.stringify(rows.flatMap(r=>r.tracks.filter(t=>t[0]===name&&t[1]>.05).map(t=>[r.y,...t.slice(1)]))));
      }
      if (!coarse && group==='gallery') assert(labelsVisible.every(Boolean),width+' gallery labels did not respond');
      await page.evaluate(y=>scrollTo(0,y),end);
      await page.waitForTimeout(60);
      await observe(page,names,rows,host);
      const reverse = [];
      for(let i=end; i>=y; i-=step) {
        if (touch) await page.evaluate(y=>scrollTo(0,y),i);
        else if (i!==end) await page.mouse.wheel(0,-step);
        await page.waitForTimeout(56);
        await observe(page,names,reverse,host);
      }
      assert(reverse.some(r => r.tracks[0][1] > .1), width+' no reverse or re-entry '+group);
      perScene.push({group,bounds,rows,reverse,pixels,labelsVisible});
    }
    assert.equal(errors.length,0,JSON.stringify(errors));
    return {width,height,hero,perScene};
  } finally { await context.close(); }
}

async function readiness(browser) {
  const cases = [];
  async function run(name, width, intercept, check, path='') {
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:name==='reduced'?'reduce':'no-preference',javaScriptEnabled:name!=='no-script'});
    try {
      const page=await context.newPage();
      if (intercept) await intercept(page);
      await page.goto(base+path,{waitUntil:'domcontentloaded'});
      const result=await check(page);
      cases.push({name,result});
      console.log(name,JSON.stringify(result));
    } finally { await context.close(); }
  }
  const state = page=>page.evaluate(()=>({
    opening:document.documentElement.dataset.opening,
    architecture:document.querySelector('.hero-image').dataset.readiness,
    controls:document.querySelector('.hero').dataset.controlsReadiness,
    font:document.querySelector('.hero').dataset.fontReadiness,
    scene:document.querySelector('.comparison-photo').dataset.sceneReadiness,
    poster:document.querySelector('[data-object-id="cold-glazing"]').dataset.poster,
    active:document.querySelector('.hero-light path').getAnimations().length,
  }));
  const ready = p=>p.waitForFunction(()=>document.documentElement.dataset.opening==='ready');
  let releaseFonts;
  const holdFonts=new Promise(resolve=>{releaseFonts=resolve});
  await run('delayed-font',1440,p=>p.route('**/*.woff2',async r=>{await holdFonts; await r.continue()}),async p=>{
    const before=await state(p);assert.equal(before.opening,'pending');
    const cdp=await p.context().newCDPSession(p);
    const image=await cdp.send('Page.captureScreenshot',{format:'png'});
    await fs.writeFile('.qa/motion-opening-pending.png',Buffer.from(image.data,'base64'));
    await p.mouse.wheel(0,600);
    assert.equal(await p.evaluate(()=>scrollY),0);
    assert.equal((await state(p)).opening,'pending');
    releaseFonts();
    await ready(p); const after=await state(p);assert.equal(after.font,'ready');return {before,after};
  });
  await run('optimized-image-error',390,p=>p.route('**/_next/image?**',r=>r.request().url().includes('hero-mobile.webp')?r.abort():r.continue()),async p=>{
    await ready(p); const after=await state(p);assert.equal(after.architecture,'fallbackReady');return after;
  });
  await run('both-image-sources-error',390,p=>p.route('**/*hero-mobile.webp*',r=>r.abort()),async p=>{
    await p.waitForFunction(()=>document.documentElement.dataset.opening==='error');
    const before=await state(p);assert.equal(before.architecture,'failed');
    await p.screenshot({path:'.qa/motion-opening-error.png'});
    await p.getByRole('button',{name:'Перейти на сайт'}).click();
    assert(await p.locator('.hero-cta').isVisible());return {before,after:await state(p)};
  });
  await run('font-error',390,p=>p.route('**/*.woff2',r=>r.abort()),async p=>{
    await ready(p);const after=await state(p);assert.equal(after.font,'fallbackReady');return after;
  });
  await run('delayed-lower',390,p=>p.route('**/_next/image?**',async r=>{
    if(r.request().url().includes('cold.webp')) await new Promise(resolve=>setTimeout(resolve,1500));
    await r.continue();
  }),async p=>{
    await ready(p);
    await p.evaluate(()=>location.hash='services');
    await p.waitForFunction(()=>document.querySelector('#services').hasAttribute('data-story-current'));
    const initial=await state(p);assert.equal(initial.poster,'pending');
    assert.notEqual(await p.locator('[data-object-id="cold-glazing"]').evaluate(e=>getComputedStyle(e).backgroundImage),'none');
    await p.screenshot({path:'.qa/motion-lower-poster.png'});
    await p.waitForFunction(()=>document.querySelector('.comparison-photo').dataset.sceneReadiness==='ready');
    return {initial,after:await state(p)};
  });
  await run('lower-image-error',390,p=>p.route('**/_next/image?**',r=>r.request().url().includes('cold.webp')?r.abort():r.continue()),async p=>{
    await ready(p);
    await p.evaluate(()=>location.hash='services');
    await p.waitForFunction(()=>document.querySelector('.comparison-photo').dataset.sceneReadiness==='fallbackReady');
    const after=await state(p);assert.equal(after.poster,'fallback');return after;
  });
  await run('resize-during-boot',1440,p=>p.route('**/_next/image?**',async r=>{
    if(r.request().url().includes('hero-')) await new Promise(resolve=>setTimeout(resolve,600));
    await r.continue();
  }),async p=>{
    const before=await state(p);assert.equal(before.opening,'pending');
    await p.setViewportSize({width:390,height:844});
    await ready(p);
    assert((await p.locator('.hero-image img').evaluate(i=>i.currentSrc)).includes('hero-mobile'));
    return {before,after:await state(p)};
  });
  await run('anchor',390,null,async p=>{
    assert(await p.locator('#opening-screen').isHidden());
    assert(await p.getByLabel('Цель обращения').isVisible());
    await p.waitForFunction(()=>{
      if(!document.documentElement.hasAttribute('data-scroll-chapters'))return false;
      const bounds=document.querySelector('#estimate').getBoundingClientRect();
      return scrollY>0&&bounds.top>=-3&&bounds.top<innerHeight*.9;
    });return state(p);
  },'#estimate');
  await run('no-script',390,null,async p=>{
    assert(await p.locator('#opening-screen').isHidden());
    assert(await p.locator('.hero-cta').isVisible());return state(p);
  });
  await run('chunk-error',390,p=>p.route('**/_next/static/chunks/*.js',r=>r.abort()),async p=>{
    const before=await state(p);assert.equal(before.opening,'pending');
    await p.waitForFunction(()=>document.documentElement.dataset.opening==='unavailable');
    assert(await p.locator('.hero-cta').isVisible());
    return {before,after:await state(p)};
  });
  await run('back-forward',1440,null,async p=>{
    await ready(p);
    await p.evaluate(()=>location.hash='estimate');
    await p.waitForFunction(()=>scrollY>0);
    await p.goBack();
    assert(await p.locator('#opening-screen').isHidden());
    await p.goForward();
    assert(await p.locator('#opening-screen').isHidden());
    await p.reload({waitUntil:'domcontentloaded'});
    assert(await p.locator('#opening-screen').isHidden());
    return state(p);
  });
  await run('reduced',390,null,async p=>{
    await ready(p);const after=await state(p);assert.equal(after.active,0);
    await p.locator('.material-object').scrollIntoViewIfNeeded();
    assert.equal(await p.locator('[data-motion-track="profile-glass"]').evaluate(e=>e.getAnimations().length),0);
    return after;
  });
  await run('older-abort-api',390,p=>p.addInitScript(()=>{
    AbortSignal.any=undefined;
    AbortSignal.timeout=undefined;
  }),async p=>{
    await ready(p);
    await p.locator('.material-object').scrollIntoViewIfNeeded();
    await p.waitForFunction(()=>document.querySelector('.material-grid').dataset.sceneReadiness==='ready');
    return state(p);
  });
  return cases;
}

async function nativeTouch(browser) {
  const context=await browser.newContext({...devices['iPhone 13'],deviceScaleFactor:1});
  try {
    const page=await context.newPage();
    const cdp=await context.newCDPSession(page);
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.dataset.opening==='ready');
    await page.getByRole('button',{name:'Меню'}).tap();
    assert(await page.getByRole('dialog',{name:'Навигация'}).isVisible());
    await page.getByRole('button',{name:'Закрыть меню'}).tap();
    assert(await page.getByRole('dialog',{name:'Навигация'}).isHidden());
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.pointer),undefined);
    const samples=[];
    for(let i=0;i<5;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:610}]});
      for(let y=570;y>=330;y-=40){
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:160,y}]});
        await page.waitForTimeout(22);
      }
      await page.waitForTimeout(100);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      const sample=await page.evaluate(()=>({
        y:scrollY, coarse:matchMedia('(pointer:coarse)').matches,
        opacity:+getComputedStyle(document.querySelector('[data-motion-track="cold"]')).opacity,
      }));
      samples.push(sample);
    }
    assert(samples.at(-1).y>samples[0].y+500,JSON.stringify(samples));
    await page.setViewportSize({width:844,height:390});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>!document.querySelector('[data-motion-track="cold"]').getAnimations().length);
    return samples;
  } finally {await context.close();}
}

async function desktopControls(browser) {
  const context=await browser.newContext({viewport:{width:1440,height:900}});
  try {
    const page=await context.newPage();
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.dataset.opening==='ready');
    const cta=page.locator('.hero-cta');
    await cta.hover();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.hero-cta svg')).transform!=='none');
    await page.mouse.move(7,7);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.hero-cta svg')).transform==='none');
    const menu=page.getByRole('button',{name:'Меню'});
    await menu.click();
    await menu.click();
    assert(await page.locator('#desktop-navigation').evaluate(e=>e.getAnimations().length>0));
    await page.keyboard.press('Escape');
    assert(await page.locator('#desktop-navigation').isHidden());
    await page.evaluate(()=>location.hash='estimate');
    await page.getByRole('button',{name:'Подготовить заявку'}).click();
    assert(await page.locator('.contact-panel').evaluate(e=>e.getAnimations().length>0));
    await page.keyboard.press('Escape');
    assert(await page.getByRole('button',{name:'Подготовить заявку'}).evaluate(e=>e===document.activeElement));
    return 'hover/leave, desktop reveal, dialog opening and focus restoration';
  } finally {await context.close();}
}

async function stablePages(browser) {
  const results=[];
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport,reducedMotion:'reduce'});
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.documentElement.dataset.opening==='ready');
    for(const [section,host] of scenes){
      await page.locator(host).scrollIntoViewIfNeeded();
      await page.waitForFunction(section=>document.querySelector('.'+section).dataset.sceneReadiness==='ready',section);
    }
    await page.evaluate(async()=>{
      await Promise.all([...document.images].map(image=>image.decode()));
      scrollTo(0,0);
    });
    const screenshot=await page.screenshot({path:'.qa/motion-final-stable-page-'+viewport.width+'.png',fullPage:true});
    const [before,after]=await Promise.all([
      '.qa/motion-baseline-page-'+viewport.width+'.png',screenshot,
    ].map(image=>sharp(image).removeAlpha().raw().toBuffer({resolveWithObject:true})));
    assert.equal(before.info.height,after.info.height);
    const geometry=await page.evaluate(()=>[...document.querySelectorAll('[data-section-id]')].map(e=>{
      const box=e.getBoundingClientRect();
      return [e.dataset.sectionId,Math.round(box.top+scrollY),Math.round(box.bottom+scrollY)];
    }));
    let changes=0;
    for(let i=0;i<before.data.length;i+=3){
      if(Math.max(Math.abs(before.data[i]-after.data[i]),Math.abs(before.data[i+1]-after.data[i+1]),Math.abs(before.data[i+2]-after.data[i+2]))>8)changes++;
    }
    results.push({viewport,geometry,changedPixels:changes,totalPixels:before.info.width*before.info.height});
    await page.close();
  }
  return results;
}

(async()=>{
  const browser=await chromium.launch({executablePath:browserPath,args:['--no-sandbox']});
  try {
    if (process.argv[2]==='stable') {
      const result=await stablePages(browser);
      console.log(JSON.stringify(result));
      await fs.writeFile('.qa/motion-stable-pages.json',JSON.stringify(result,null,2));
    }else if (process.argv[2]==='readiness') {
      const cases=await readiness(browser);
      cases.push({name:'native-touch',result:await nativeTouch(browser)});
      cases.push({name:'desktop-controls',result:await desktopControls(browser)});
      await fs.writeFile('.qa/motion-readiness.json',JSON.stringify(cases,null,2));
    } else {
      const results=[];
      for(const [w,h] of screens.filter(([width])=>!process.argv[2]||process.argv[2]==='all'||process.argv[2].split(',').map(Number).includes(width))){
        results.push(await scenesAtSize(browser,w,h));
        console.log('passed',w,h);
      }
      await fs.writeFile('.qa/motion-scenes'+(process.argv[2]||'')+'.json',JSON.stringify(results,null,2));
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
