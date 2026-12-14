const KEY="chart-technical-drawings-v2";
export function createDrawingPersistence({getScope,getState,setState,notify=()=>{}}) {
  const scopeParts=()=>{const scope=getScope();return [scope.exchange,scope.market,scope.symbol].map(v=>String(v||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"_"));};
  const storageKey=()=>KEY+":"+scopeParts().join(":");
  const legacyStorageKeys=()=>{const scope=getScope();return [scope.interval,"1m","5m","15m","30m","1h","4h","1d","1w","1M"].filter(Boolean).map(interval=>KEY+":"+[...scopeParts(),String(interval).trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"_")].join(":"));};
  const validPoint=p=>p&&p.time!==undefined&&p.price!==null&&Number.isFinite(Number(p.price));
  function persist(){const state=getState();try{localStorage.setItem(storageKey(),JSON.stringify({version:3,hidden:state.hidden,locked:state.locked,objects:state.objects.map(o=>({id:o.id,type:o.type,points:o.points,text:o.text||"",meta:o.meta||{},visible:o.visible!==false,locked:!!o.locked}))}));}catch{notify("ذخیره ترسیم‌ها در مرورگر ممکن نشد");}}
  function loadSaved(){try{
    const legacyKeys=legacyStorageKeys(),sources=[localStorage.getItem(storageKey()),...legacyKeys.map(key=>localStorage.getItem(key)),localStorage.getItem(KEY)];
    const seen=new Set(),objects=[];let hidden=false,locked=false,migratedLegacy=false;
    for(let sourceIndex=0;sourceIndex<sources.length;sourceIndex++){const source=sources[sourceIndex];if(!source)continue;let raw;try{raw=JSON.parse(source)}catch{continue;}
      if(!raw||![2,3].includes(raw.version)||!Array.isArray(raw.objects))continue;if(sourceIndex>0)migratedLegacy=true;hidden=hidden||!!raw.hidden;locked=locked||!!raw.locked;
      raw.objects.filter(o=>Array.isArray(o.points)&&o.points.length&&o.points.every(validPoint)).forEach((o,i)=>{const id=String(o.id||("legacy-"+i));if(seen.has(id))return;seen.add(id);objects.push({id,type:String(o.type),points:o.points.map(p=>({time:p.time,price:Number(p.price)})),text:String(o.text||""),meta:o.meta&&typeof o.meta==="object"?o.meta:{},visible:o.visible!==false,locked:!!o.locked});});
    }
    setState({objects,hidden,locked});if(migratedLegacy){persist();legacyKeys.forEach(key=>localStorage.removeItem(key));localStorage.removeItem(KEY);}else if(objects.length)persist();
  }catch{setState({objects:[],hidden:false,locked:false});}}
  return {persist,loadSaved,storageKey};
}
