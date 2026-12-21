const { chromium, devices } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const base = 'http://127.0.0.1:3917/';
const screens = [[1920,1080],[1440,900],[1366,768],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,740]];
const topics = [
  ['[data-object-id="cold-glazing"]','[data-object-id="warm-glazing"]'],
  ['.service-line > div:first-child','#insulation','#finish'],
  ['.gallery-main','[data-object-id="gallery-rest"]','[data-object-id="gallery-storage"]'],
];

async function test(page, width, height) {
  const waitFrames=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.dataset.opening==='ready'&&document.documentElement.hasAttribute('data-scroll-chapters'));
  const dimensions=await page.locator('.scroll-story').evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return {start:rect.top+scrollY,travel:rect.height-el.firstElementChild.offsetHeight,stageHeight:el.firstElementChild.offsetHeight};
  });
  assert.equal(dimensions.stageHeight,height);
  const position=(index,phase)=>Math.round(dimensions.start+dimensions.travel*(index+phase)/3);
  const seek=async value=>{await page.evaluate(y=>scrollTo(0,y),value);await waitFrames();};
  const inspect=selectors=>page.evaluate(selectors=>{
    const panels=[...document.querySelectorAll('[data-story-scene]')];
    const active=panels.findIndex(e=>e.hasAttribute('data-story-current'));
    return {
      y:scrollY,active,
      top:Math.round(document.querySelector('.scroll-story-stage').getBoundingClientRect().top),
      overflow:document.documentElement.scrollWidth-innerWidth,
      panels:panels.map(e=>[getComputedStyle(e).visibility,e.inert]),
      items:selectors.map(selector=>{
        const el=document.querySelector(selector);
        const style=getComputedStyle(el);
        const bounds=el.getBoundingClientRect();
        return [Number(style.opacity),style.translate,Math.round(bounds.top),Math.round(bounds.bottom)];
      }),
      lights:[...document.querySelectorAll('.gallery-main [data-motion-track^="glass"]')].map(e=>Number(getComputedStyle(e).opacity)),
      parallax:getComputedStyle(document.querySelector('.gallery-item:not(.gallery-main) .gallery-photo img')).transform,
    };
  },selectors);

  const phases=[.008,.19,.4,.58,.82,.989];
  const down=[];
  for(const [index,selectors] of topics.entries()){
    const snapshots=[];
    for(const [i,phase] of phases.entries()){
      await seek(position(index,phase));
      const state=await inspect(selectors);
      snapshots.push(state);
      if([1440,390].includes(width) && (i===1||i===2||i===4)) {
        await page.screenshot({path:'.qa/chapter-story-'+width+'-'+index+'-'+i+'.png'});
      }
      assert.equal(state.active,index);
      assert(Math.abs(state.top)<=1);
      assert.equal(state.overflow,0);
      assert(state.panels.every(([visibility,inert],panel)=>panel===index?visibility==='visible'&&!inert:visibility==='hidden'&&inert));
    }
    assert(snapshots[0].items.every(item=>item[0]===0),JSON.stringify(snapshots[0]));
    assert(snapshots[1].items.every(item=>item[0]>0&&item[0]<1));
    assert(snapshots[2].items.every(item=>item[0]===1&&item[2]>=0&&item[3]<=height),JSON.stringify(snapshots[2]));
    assert.deepEqual(snapshots[3].items,snapshots[2].items);
    assert(snapshots[4].items.every(item=>item[0]>0&&item[0]<1));
    assert(snapshots[5].items.every(item=>item[0]===0));
    if(index===1)assert.notEqual(snapshots[1].items[1][1].split(' ')[1],'0px');
    if(index===2){
      const size=width<=720?2:3;
      assert(snapshots[2].lights.filter(x=>x>.04).length>=size,JSON.stringify(snapshots[2].lights));
      assert.equal(snapshots[2].parallax!=='none',width>900);
    }
    down.push(snapshots);
  }

  for(let index=topics.length-1;index>=0;index--){
    for(let i=phases.length-1;i>=0;i--){
      await seek(position(index,phases[i]));
      const state=await inspect(topics[index]);
      assert.deepEqual(state.items, down[index][i].items);
      assert.equal(state.top,down[index][i].top);
    }
  }

  if(width>900){
    const was=await inspect(topics[0]);
    await page.mouse.wheel(0,100);
    await page.waitForFunction(y=>scrollY>y,was.y);
    await waitFrames();
    const next=await inspect(topics[0]);
    assert.equal(next.top,was.top);
    assert(next.items[0][0]>was.items[0][0]);
  }

  const pricesTop=await page.locator('#prices').evaluate(e=>e.getBoundingClientRect().top+scrollY);
  await seek(pricesTop-height*.55);
  const enter=await page.locator('#prices').evaluate(e=>e.getBoundingClientRect().top);
  await seek(pricesTop-height*.55+100);
  const next=await page.locator('#prices').evaluate(e=>e.getBoundingClientRect().top);
  assert(Math.abs(enter-next-100)<=2);

  await page.evaluate(()=>location.hash='insulation');
  await page.waitForFunction(()=>document.querySelector('.story-services').hasAttribute('data-story-current'));
  const middle=await inspect(topics[1]);
  assert(middle.items.every(x=>x[0]===1));
  await page.evaluate(()=>location.hash='works');
  await page.waitForFunction(()=>document.querySelector('#works').hasAttribute('data-story-current'));
  await page.evaluate(()=>location.hash='services');
  await page.waitForFunction(()=>document.querySelector('#services').hasAttribute('data-story-current'));
  await page.getByRole('link',{name:'Подобрать тёплое'}).click();
  assert.equal(await page.getByLabel('Планируемые работы').inputValue(),'Тёплое остекление');
  assert(await page.getByLabel('Цель обращения').isVisible());

  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('.scroll-story-stage')).position!=='sticky'&&
    [...document.querySelectorAll('[data-story-scene]')].every(e=>!e.inert&&getComputedStyle(e).visibility==='visible'));
  assert.equal(errors.length,0);
  return {width,height,dimensions,down,pricesMovement:Math.round(enter-next)};
}

(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Users/alank/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--no-sandbox']});
  try {
    const report=[];
    for(const [width,height] of screens){
      const viewport={width,height};
      const page=await browser.newPage(width<=900?{...devices['iPhone 13'],viewport,deviceScaleFactor:1}:{viewport});
      try{
        report.push(await test(page,width,height));
        console.log('passed',width,height);
      }finally{await page.close()}
    }
    await fs.writeFile('.qa/section-motion-results.json',JSON.stringify(report,null,2));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
