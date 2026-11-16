// The generated SHA-256 digest is non-secret. The matching secret stays in Vercel's server environment.
const allowedHash='__OVERHEAD_SERVER_KEY_SHA256__';
const url=Deno.env.get('SUPABASE_URL')!;
let key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
try{const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');key=Object.values(keys).find(value=>typeof value==='string'&&value.startsWith('sb_secret_')) as string||key;}catch{}
const headers:Record<string,string>={apikey:key,'Content-Type':'application/json'};
if(key.startsWith('eyJ'))headers.Authorization=`Bearer ${key}`;
async function call(path:string,body:unknown){
 const response=await fetch(`${url}${path}`,{method:'POST',headers,body:JSON.stringify(body)});
 if(!response.ok)throw new Error('Storage request failed');
 return response.json();
}
function fullUrl(path:string){return path.startsWith('https://')?path:`${url}/storage/v1${path}`;}
Deno.serve(async request=>{
 try{
  if(request.method!=='POST')return new Response('Method not allowed',{status:405});
  const supplied=request.headers.get('x-overhead-server-key')||'';
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(supplied)))].map(v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==allowedHash)return new Response('Unauthorized',{status:401});
  const body=await request.json();let result;
  if(body.action==='read')result=await call('/rest/v1/rpc/overhead_read',{});
  else if(body.action==='compare-swap')result=await call('/rest/v1/rpc/overhead_compare_swap',{p_generation:body.generation,p_value:body.value});
  else if(body.action==='media-upload'){
   if(!/^(image|video)\//.test(body.type)||body.size>262144000||body.size<1)return new Response('Invalid media',{status:400});
   const path=crypto.randomUUID();
   const data=await call(`/storage/v1/object/upload/sign/overhead-media/${path}`,{});
   result={path,url:fullUrl(data.url||data.signedURL)};
  }else if(body.action==='media-read'){
   if(!/^[a-f0-9-]{36}$/i.test(body.path))return new Response('Invalid path',{status:400});
   const metaResponse=await fetch(`${url}/storage/v1/object/info/overhead-media/${body.path}`,{headers});
   if(!metaResponse.ok)return new Response('Not found',{status:404});
   const metadata=await metaResponse.json();
   const data=await call(`/storage/v1/object/sign/overhead-media/${body.path}`,{expiresIn:3600});
   result={url:fullUrl(data.signedURL||data.signedUrl),type:metadata.metadata?.mimetype||metadata.contentType||'image/jpeg'};
  }else return new Response('Unknown operation',{status:400});
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch{return Response.json({error:'Shared store unavailable'},{status:503});}
});
