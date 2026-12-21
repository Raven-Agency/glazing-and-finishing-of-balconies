const {spawn}=require('node:child_process');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3848'],{stdio:['ignore','pipe','inherit']});
let launched=false;
server.stdout.on('data',data=>{process.stdout.write(data);if(launched||!String(data).includes('Ready'))return;launched=true;const check=spawn(process.execPath,[process.argv[2] || '.qa/browser.cjs'],{stdio:'inherit'});check.on('exit',code=>{server.kill();process.exitCode=code??1;});});
server.on('exit',code=>{if(!launched)process.exitCode=code??1;});


