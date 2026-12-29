// Locally generated samples only. No registration, campus network or tokens.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {ids,synthetic,hourNow} from '../src/telemetry.js';

export function sample(now=Date.now()){
  const hour=hourNow(),output=[];
  for(const [j,id] of ids.entries()){
    for(let h=0;h<=hour;h++){
      const r=synthetic(id,h);
      const wave=h===hour?Math.sin(now/19300+j*.92):0;
      output.push({id,hour:h,power_kw:+(r.power*(1+wave*.047)).toFixed(1),
        people:Math.round(r.people*(1+wave*.025)),temp_c:+(r.temp+.38*wave).toFixed(1)});
    }
  }
  return output;
}
export function demoServer(){
  return createServer(async(req,res)=>{
    const path=(req.url||'').split('?')[0];
    res.setHeader('Cache-Control','no-store');
    if(path==='/readings'){
      res.setHeader('Access-Control-Allow-Origin','*');
      res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
      res.setHeader('Access-Control-Expose-Headers','X-HBUT-Demo');
      res.setHeader('X-HBUT-Demo','1');
      if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
      if(req.method!=='GET'){res.writeHead(405);res.end();return}
      res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(sample()));return
    }
    if((path==='/'||path==='/index.html')&&req.method==='GET'){
      try{
        const body=await readFile(new URL('../dist/index.html',import.meta.url));
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(body)
      }catch{res.writeHead(404);res.end('Please build dist/index.html with npm run build.')}
      return
    }
    res.writeHead(404);res.end('Not found')
  })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.PORT||8787);
  const server=demoServer();
  server.on('error',err=>{console.error('本地演示服务启动失败',err.message);process.exitCode=1});
  server.listen(port,'127.0.0.1',()=>{
    const host='http://127.0.0.1:'+server.address().port;
    console.log('湖北工业大学数字孪生校园　|　仅模拟，按 Ctrl+C 退出');
    console.log('打开网页',host);
    console.log('只读接口',host+'/readings');
  });
}
