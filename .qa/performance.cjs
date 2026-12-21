const { chromium }=require('playwright-core');
const fs=require('node:fs/promises');

(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Users/alank/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',args:['--no-sandbox']});
 const result=[];
 for(const device of [{label:'Desktop',width:1440,height:900,cpu:1,bandwidth:1250000,latency:25},{label:'Mobile',width:390,height:844,cpu:4,bandwidth:200000,latency:100}]){
  const page=await browser.newPage({viewport:{width:device.width,height:device.height}});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:device.latency,downloadThroughput:device.bandwidth,uploadThroughput:device.bandwidth});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:device.cpu});
  await page.addInitScript(()=>{
   window.measurement={lcp:0,cls:0,longTasks:[],events:[]};
   const observe=(type,record,options={})=>new PerformanceObserver(list=>list.getEntries().forEach(record)).observe({type,buffered:true,...options});
   observe('largest-contentful-paint',e=>{window.measurement.lcp=e.startTime;});
   observe('layout-shift',e=>{if(!e.hadRecentInput)window.measurement.cls+=e.value;});
   observe('longtask',e=>window.measurement.longTasks.push(Math.round(e.duration)));
   observe('event',e=>{if(e.interactionId)window.measurement.events.push(e.duration);},{durationThreshold:16});
  });
  for(const mode of ['cold','warm']){
   if(mode==='cold')await cdp.send('Network.clearBrowserCache');
   await page.goto('http://127.0.0.1:3848/',{waitUntil:'networkidle'});
   await page.evaluate(()=>document.fonts.ready);
   await page.getByRole('button',{name:'Меню'}).click();
   await page.keyboard.press('Escape');
   const metrics=await page.evaluate(()=>{
    const resources=performance.getEntriesByType('resource');
    const js=resources.filter(e=>e.name.endsWith('.js')).map(e=>({path:new URL(e.name).pathname,transfer:e.transferSize,body:e.encodedBodySize}));
    const hero=resources.filter(e=>e.name.includes('hero-')).map(e=>({path:new URL(e.name).searchParams.get('url')??new URL(e.name).pathname,bytes:e.transferSize}));
    return {...window.measurement,js,hero};
   });
   result.push({device,mode,...metrics});
   console.log(device.label,mode,JSON.stringify(metrics));
  }
  await page.close();
 }
 await fs.writeFile('.qa/performance.json',JSON.stringify(result,null,2));
 await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
