import {deployment} from '../public/deployment.js';
import {createHash} from 'node:crypto';
import {configured,readState,updateState} from '../lib/control-store.js';
import {publicState,ControlError} from '../lib/control-state.js';
export function releaseId(){return process.env.VERCEL_GIT_COMMIT_SHA||deployment.release;}
export function isPreview(){return (process.env.VERCEL_ENV||deployment.environment)==='preview';}
export function identityFor(req){
 const clientId=String(req.headers['x-overhead-client']||'');
 const token=String(req.headers['x-overhead-lease']||'');
 if(!/^[a-f0-9-]{36}$/i.test(clientId))throw new ControlError('A valid device ID is required',400);
 if(token&&!/^[a-f0-9-]{72}$/i.test(token))throw new ControlError('Invalid control session',400);
 return {clientId,leaseHash:token?createHash('sha256').update(token).digest('hex'):null};
}
export function requireSameOrigin(req){
 const origin=req.headers.origin;
 const host=req.headers['x-forwarded-host']||req.headers.host;
 let originHost;try{originHost=new URL(origin).host;}catch{}
 if(!origin||originHost!==host||!['same-origin','none',undefined].includes(req.headers['sec-fetch-site']))throw new ControlError('Same-origin control requests only',403);
 if(!String(req.headers['content-type']||'').startsWith('application/json'))throw new ControlError('JSON required',415);
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  if(isPreview())return res.status(503).json({error:'Preview deployments use isolated test mode',release:releaseId()});
  if(!configured())return res.status(503).json({error:'Shared control is not configured',release:releaseId()});
  if(req.method==='GET'){
   const record=await readState();
   const state={...publicState(record.value),storeVersion:record.generation};
   if(state.settings&&String(state.revision)===String(req.query?.revision)){
    delete state.settings;delete state.metro;state.unchanged=true;
   }
   return res.status(200).json({...state,release:releaseId()});
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'GET or POST only'});}
  requireSameOrigin(req);
  const body=req.body;
  if(!body||typeof body!=='object'||JSON.stringify(body).length>150000)throw new ControlError('Invalid or oversized control request',400);
  const record=await updateState(body.action,body,identityFor(req));
  return res.status(200).json({...publicState(record.value),storeVersion:record.generation,release:releaseId()});
 }catch(error){
  return res.status(error.status||503).json({error:error instanceof ControlError?error.message:'Shared display is temporarily unavailable',release:releaseId()});
 }
}
