const {spawn}=require('node:child_process');
const os=require('node:os');
const fs=require('node:fs/promises');
const path=require('node:path');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'balkon-chrome-'));
 const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',[
   '--headless=new','--no-sandbox','--auto-open-devtools-for-tabs','--remote-debugging-port=3921',
   '--no-first-run','--disable-default-apps','--disable-background-networking','--user-data-dir='+dir,
   'http://127.0.0.1:3917/',
 ],{stdio:'ignore',windowsHide:true});
 let socket;
 try{
  const until=Date.now()+10000;
  let metadata;
  while(!metadata&&Date.now()<until){try{metadata=await (await fetch('http://127.0.0.1:3921/json/version')).json()}catch{await pause(150)}}
  if(!metadata) throw new Error('Chrome debug port unavailable');
  socket=new WebSocket(metadata.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
  let id=0;
  const waiting=new Map();
  socket.onmessage=event=>{const message=JSON.parse(event.data);const reply=waiting.get(message.id);if(!reply)return;waiting.delete(message.id);if(message.error)reply.reject(Error(JSON.stringify(message.error)));else reply.resolve(message.result)};
  const command=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
    const ticket=++id;
    const deadline=setTimeout(()=>{waiting.delete(ticket);reject(Error('CDP timeout: '+method))},90000);
    waiting.set(ticket,{resolve:value=>{clearTimeout(deadline);resolve(value)},reject:error=>{clearTimeout(deadline);reject(error)}});
    socket.send(JSON.stringify({id:ticket,method,params,sessionId}));
  });
  let devtools;
  for(let i=0;i<20&&!devtools;i++){devtools=(await command('Target.getTargets')).targetInfos.find(t=>t.url.startsWith('devtools://'));if(!devtools)await pause(200)}
  if(!devtools)throw new Error('DevTools missing');
  const {sessionId}=await command('Target.attachToTarget',{targetId:devtools.targetId,flatten:true});
  async function evaluate(expression){
    const value=await command('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},sessionId);
    if(value.exceptionDetails)throw new Error(value.exceptionDetails.exception?.description??value.exceptionDetails.text);
    return value.result.value;
  }
  await pause(2200);
  await evaluate("(async()=>{const ui=await import('./ui/legacy/legacy.js'); await ui.ViewManager.ViewManager.instance().showView('lighthouse')})()");
  for(const mode of ['desktop','mobile']){
    const result=await evaluate("(async()=>{const lh=await import('./panels/lighthouse/lighthouse.js');const settings=lh.LighthouseController.getRuntimeSettings();settings.find(x=>x.setting.name==='lighthouse.device-type').setting.set("+JSON.stringify(mode)+");const panel=lh.LighthousePanel.LighthousePanel.instance();return panel.handleCompleteRun({mode:'navigation',categoryIds:['performance','accessibility']})})()");
    if(result.status!=='completed')throw new Error('Lighthouse failed: '+mode+' '+JSON.stringify(result));
    const report=result.report;
    await fs.writeFile('.qa/motion-lighthouse-'+mode+'.json',JSON.stringify(report,null,2));
    console.log(mode,JSON.stringify({error:report.runtimeError,formFactor:report.configSettings.formFactor,categories:Object.fromEntries(Object.entries(report.categories).map(([k,v])=>[k,v.score])),metrics:Object.fromEntries(['largest-contentful-paint','cumulative-layout-shift','total-blocking-time'].map(k=>[k,report.audits[k].numericValue])),accessibilityFailures:report.categories.accessibility.auditRefs.filter(x=>report.audits[x.id].score===0).map(x=>x.id)}));
  }
 }finally{socket?.close();chrome.kill()}
})().catch(error=>{console.error(error);process.exit(1)});
