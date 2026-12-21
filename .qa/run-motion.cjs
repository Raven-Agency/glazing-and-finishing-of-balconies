const {spawn}=require('node:child_process');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3917'],{stdio:['ignore','pipe','inherit']});
let launched=false;
server.stdout.on('data',d=>{
  process.stdout.write(d);
  if(launched||!String(d).includes('Ready'))return;
  launched=true;
  const requested=process.argv.slice(2);
  const oldMode=mode=>['profile','lighthouse','legacy','performance'].includes(mode);
  const shellModes=requested.filter(oldMode);
  const jobs=[];
  if(!requested.length||requested.some(mode=>!oldMode(mode))){
    jobs.push([process.env.PYTHON || (process.platform==='win32'?'python':'python3'),['checks/motion.py']]);
  }
  const commands=shellModes.map(mode=>{
    if(mode==='profile')return ['.qa/motion-frame-profile.cjs'];
    if(mode==='lighthouse')return ['.qa/motion-lighthouse.cjs'];
    if(mode==='legacy'||mode==='performance'){
      const name=mode==='legacy'?'browser':'performance';
      const code="let p='.qa/"+name+".cjs';let s=require('fs').readFileSync(p,'utf8').replaceAll(':3848',':3917').replaceAll('.qa/hero-','.qa/motion-final-hero-').replaceAll('.qa/page-','.qa/motion-final-page-').replace('.qa/"+name+".json','.qa/motion-final-"+name+".json');if(p.includes('performance'))s=s.replace('return {...window.measurement,js,hero};','return {...window.measurement,disclosure:performance.getEntriesByName(\"hero-disclosed\")[0]?.startTime,documentBytes:performance.getEntriesByType(\"navigation\")[0].encodedBodySize,js,hero,waterfall:resources.map(e=>({path:new URL(e.name).searchParams.get(\"url\")??new URL(e.name).pathname,start:Math.round(e.startTime),end:Math.round(e.responseEnd),bytes:e.transferSize}))};');new Function('require',s)(require)";
      return ['-e',code];
    }
    return ['.qa/motion-browser.cjs',mode];
  });
  jobs.push(...commands.map(args=>[process.execPath,args]));
  (async()=>{try{
    for(const [bin,args] of jobs){
      const code=await new Promise(resolve=>{const job=spawn(bin,args,{stdio:'inherit',env:{...process.env,QA_BASE_URL:'http://127.0.0.1:3917/'}});
        job.on('error',()=>resolve(1));job.on('exit',code=>resolve(code??1));});
      if(code)process.exitCode=code;
    }
  }finally{server.kill()}})();
});
server.on('exit',code=>{if(!launched)process.exitCode=code??1});
