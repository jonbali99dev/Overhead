const bounded=(value,fallback,min,max)=>typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
export function cleanMetro(raw={},development=false){
 return {
  enabled:typeof raw?.enabled==='boolean'?raw.enabled:development,
  mode:raw?.mode==='demo'?'demo':'live',resize:raw?.resize!==false,stretch:raw?.stretch===true,
  opacity:bounded(raw?.opacity,85,0,100),
  combined:raw?.combined===true,logoLocked:raw?.logoLocked!==false,
  textScale:bounded(raw?.textScale,100,75,200),groupGap:bounded(raw?.groupGap,.75,0,8),
  leftInset:bounded(raw?.leftInset,0,0,25),rightInset:bounded(raw?.rightInset,0,0,25),bottomInset:bounded(raw?.bottomInset,0,0,10),
  tallawongPosition:bounded(raw?.tallawongPosition,0,0,100),bankstownPosition:bounded(raw?.bankstownPosition,100,0,100),
  tallawongCount:Math.floor(bounded(raw?.tallawongCount,3,1,5)),bankstownCount:Math.floor(bounded(raw?.bankstownCount,3,1,5))
 };
}
