import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import handler from './api/aircraft.js';
import metroHandler from './api/metro.js';
import routeHandler from './api/route.js';
import sampleRevisionHandler from './api/sample-revision.js';
const handlers = new Map([['/api/metro',metroHandler],['/api/aircraft', handler], ['/api/route', routeHandler], ['/api/sample-revision', sampleRevisionHandler]]);
const root=resolve('public');
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 const apiHandler=handlers.get(url.pathname);
 if(apiHandler){
 req.query=Object.fromEntries(url.searchParams);res.status=n=>(res.statusCode=n,res);res.json=d=>res.end(JSON.stringify(d));res.setHeader('Content-Type','application/json');return apiHandler(req,res);
 }
 const pages={'/dev/metro':'/index.html','/dev/metro/display':'/projector.html','/':'/index.html','/sample':'/projector.html','/projector':'/projector.html'};
 const path=resolve(root,'.'+(pages[url.pathname]??decodeURIComponent(url.pathname)));
 if(!path.startsWith(root+'/')){res.writeHead(403);return res.end();}
 try{const bytes=await readFile(path);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(path)]||'application/octet-stream');res.end(bytes);}catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT)||Number(process.argv[process.argv.indexOf('--port')+1])||3000,'0.0.0.0');

