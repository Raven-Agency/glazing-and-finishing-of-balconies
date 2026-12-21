const {chromium,devices}=require('playwright-core');
const fs=require('node:fs/promises');

(async()=>{
  const browser=await chromium.launch({executablePath:'C:/Users/alank/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--no-sandbox']});
  const result=[];
  try {
    for(const device of [
      {name:'desktop',viewport:{width:1440,height:900},cpu:1},
      {name:'mobile',viewport:{width:390,height:844},cpu:4,...devices['iPhone 13'],deviceScaleFactor:1}
    ]){
      const { name, cpu, ...settings }=device;
      const context=await browser.newContext(settings);
      const page=await context.newPage();
      const session=await context.newCDPSession(page);
      await session.send('Performance.enable');
      await session.send('Emulation.setCPUThrottlingRate',{rate:cpu});
      await page.goto('http://127.0.0.1:3917/',{waitUntil:'networkidle'});
      await page.waitForFunction(()=>document.documentElement.dataset.opening==='ready');
      const baseline=Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
      const frames=await page.evaluate(async ()=>{
        const elapsed=[];
        const tasks=[];
        const observer=new PerformanceObserver(entries=>tasks.push(...entries.getEntries().map(e=>Math.round(e.duration))));
        observer.observe({type:'longtask'});
        const regions=[...document.querySelectorAll('.comparison-photo,.gallery-main .gallery-photo,.material-object')];
        for(const target of regions){
          const rect=target.getBoundingClientRect();
          const start=scrollY+rect.top-innerHeight*.92;
          scrollTo(0,start);
          await new Promise(resolve=>setTimeout(resolve,200));
          await new Promise(resolve=>{
            let previous=0;
            let first=0;
            function scroll(now){
              if(!first)first=now;
              if(previous)elapsed.push(now-previous);
              previous=now;
              scrollTo(0,start+(now-first)*.67);
              if(now-first<960)requestAnimationFrame(scroll);
              else resolve();
            }
            requestAnimationFrame(scroll);
          });
        }
        observer.disconnect();
        const sorted=elapsed.sort((a,b)=>a-b);
        return {count:sorted.length,p50:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],max:sorted.at(-1),longTasks:tasks};
      });
      const last=Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
      const delta=Object.fromEntries(['LayoutCount','RecalcStyleCount','LayoutDuration','RecalcStyleDuration','ScriptDuration','TaskDuration','JSHeapUsedSize'].map(key=>[key,last[key]-baseline[key]]));
      result.push({name,cpu,viewport:settings.viewport,frames,delta});
      console.log(name,JSON.stringify({frames,delta}));
      await context.close();
    }
    await fs.writeFile('.qa/motion-frame-profile.json',JSON.stringify(result,null,2))
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
