export function cleanMetro(raw={},development=false){
 return {
  enabled:typeof raw?.enabled==='boolean'?raw.enabled:development,
  mode:raw?.mode==='demo'?'demo':'live',resize:raw?.resize!==false,stretch:raw?.stretch===true,
  opacity:typeof raw?.opacity==='number'&&Number.isFinite(raw.opacity)?Math.max(0,Math.min(100,raw.opacity)):85
 };
}
