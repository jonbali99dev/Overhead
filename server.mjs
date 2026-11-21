import http from 'node:http';
import {deployment} from './public/deployment.js';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import handler from './api/aircraft.js';
import controlHandler from './api/control.js';
import sharedMediaHandler from './api/shared-media.js';
import metroHandler from './api/metro.js';
import routeHandler from './api/route.js';
import sampleRevisionHandler from './api/sample-revision.js';
const handlers = new Map([['/api/shared-media',sharedMediaHandler],['/api/control',controlHandler],['/api/metro',metroHandler],['/api/aircraft', handler], ['/api/route', routeHandler], ['/api/sample-revision', sampleRevisionHandler]]);
const root=resolve('public');
const watchers=new Set();
const notify=()=>{for(const stream of watchers)stream.write('event: changed\ndata: {}\n\n');};
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/api/control-events'){
  if(process.env.OVERHEAD_LOCAL_SYNC!=='1'||process.env.VERCEL_ENV||deployment.environment!=='local'){res.writeHead(503);return res.end('Local push is unavailable');}
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive'});res.write(': connected\n\n');watchers.add(res);req.on('close',()=>watchers.delete(res));return;
 }
 const apiHandler=handlers.get(url.pathname);
 if(apiHandler){
 if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(body.length>200000){res.writeHead(413);return res.end();}}try{req.body=JSON.parse(body);}catch{res.writeHead(400);return res.end();}}

 req.query=Object.fromEntries(url.searchParams);res.status=n=>(res.statusCode=n,res);res.json=d=>{if(url.pathname==='/api/control'&&req.method==='POST'&&res.statusCode===200&&['publish','refresh','save','command'].includes(req.body?.action))notify();res.end(JSON.stringify(d));};res.setHeader('Content-Type','application/json');return apiHandler(req,res);
 }
 const pages={'/control':'/index.html','/test':'/index.html','/test/display':'/projector.html','/dev/metro':'/index.html','/dev/metro/display':'/projector.html','/':'/index.html','/sample':'/projector.html','/projector':'/projector.html'};
 const path=resolve(root,'.'+(pages[url.pathname]??decodeURIComponent(url.pathname)));
 if(!path.startsWith(root+'/')){res.writeHead(403);return res.end();}
 try{const bytes=await readFile(path);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(path)]||'application/octet-stream');res.end(bytes);}catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT)||Number(process.argv[process.argv.indexOf('--port')+1])||3000,'0.0.0.0');

