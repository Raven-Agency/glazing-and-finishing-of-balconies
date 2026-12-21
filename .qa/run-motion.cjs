const {spawn}=require('node:child_process');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3917'],{stdio:['ignore','pipe','inherit']});
let launched=false;
server.stdout.on('data',d=>{
  process.stdout.write(d);
  if(launched||!String(d).includes('Ready'))return;
  launched=true;
  const commands=process.argv.slice(2).map(mode=>{
    if(mode==='menu')return ['.qa/menu-scroll.cjs'];
    if(mode==='sections')return ['.qa/section-motion.cjs'];
    if(mode==='profile')return ['.qa/motion-frame-profile.cjs'];
    if(mode==='lighthouse')return ['.qa/motion-lighthouse.cjs'];
    if(mode==='legacy'||mode==='performance'){
      const name=mode==='legacy'?'browser':'performance';
      const code="let p='.qa/"+name+".cjs';let s=require('fs').readFileSync(p,'utf8').replaceAll(':3848',':3917').replaceAll('.qa/hero-','.qa/motion-final-hero-').replaceAll('.qa/page-','.qa/motion-final-page-').replace('.qa/"+name+".json','.qa/motion-final-"+name+".json');if(p.includes('performance'))s=s.replace('return {...window.measurement,js,hero};','return {...window.measurement,disclosure:performance.getEntriesByName(\"hero-disclosed\")[0]?.startTime,documentBytes:performance.getEntriesByType(\"navigation\")[0].encodedBodySize,js,hero,waterfall:resources.map(e=>({path:new URL(e.name).searchParams.get(\"url\")??new URL(e.name).pathname,start:Math.round(e.startTime),end:Math.round(e.responseEnd),bytes:e.transferSize}))};');new Function('require',s)(require)";
      return ['-e',code];
    }
    return ['.qa/motion-browser.cjs',mode];
  });
  Promise.all(commands.map(args=>new Promise(resolve=>{
    spawn(process.execPath,args,{stdio:'inherit'}).on('exit',resolve);
  }))).then(codes=>{process.exitCode=codes.some(code=>code!==0)?1:0;server.kill()});
});
server.on('exit',code=>{if(!launched)process.exitCode=code??1});
