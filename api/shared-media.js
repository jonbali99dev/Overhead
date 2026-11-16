import {readState,relay} from '../lib/control-store.js';
import {ownsControl,ControlError} from '../lib/control-state.js';
import {identityFor,requireSameOrigin,isPreview} from './control.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  if(isPreview())throw new ControlError('Preview media stays in isolated test mode',403);
  if(req.method==='GET'){
   const path=String(req.query.path||'');
   if(!/^[a-f0-9-]{36}$/i.test(path))throw new ControlError('Invalid background ID',400);
   return res.status(200).json(await relay('media-read',{path}));
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'GET or POST only'});}
  requireSameOrigin(req);
  const state=(await readState()).value;
  if(!ownsControl(state,identityFor(req)))throw new ControlError('Take control before uploading a background',423);
  const {type,size}=req.body||{};
  if(typeof type!=='string'||!/^(image|video)\/[a-z0-9.+-]+$/i.test(type)||!Number.isFinite(size)||size<1||size>250*1024*1024)throw new ControlError('Choose an image or video under 250 MB',400);
  return res.status(200).json(await relay('media-upload',{type,size}));
 }catch(error){return res.status(error.status||503).json({error:error instanceof ControlError?error.message:'Shared background service unavailable'});}
}
