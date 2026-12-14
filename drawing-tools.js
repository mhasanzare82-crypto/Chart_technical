const TOOLS = [
  ["cursor","Cursor","⌖","عمومی"],["clear","Clear Drawings","⌫","مدیریت"],
  ["trend","Trend Line","／","خطوط"],["horizontal","Horizontal Line","―","خطوط"],["cross","Cross Line","＋","خطوط"],
  ["parallel","Parallel Channel","▤","خطوط"],["measure","Measure","↔","اندازه‌گیری"],
  ["hide","Hide All Drawings","◉","مدیریت"],["lock","Lock All Drawings","🔒","مدیریت"],["remove","Remove All Objects","⌫","مدیریت"],["hide-one","Hide Selected","◌","مدیریت"],["lock-one","Lock Selected","🔐","مدیریت"],["delete-one","Delete Selected","✕","مدیریت"],
  ["fib","Fib Retracement","⌁","فیبوناچی"],["fibext","Trend-Based Fib Extension","⋰","فیبوناچی"],["fibchannel","Fib Channel","▥","فیبوناچی"],
  ["long","Long Position","↗","معاملاتی"],["short","Short Position","↘","معاملاتی"],["range","Date and Price Range","▱","اندازه‌گیری"],
  ["rectangle","Rectangle","▭","اشکال"],["polyline","Polyline","⌁","اشکال"],["triangle","Triangle","△","اشکال"],["text","Text","T","اشکال"]
].map(([id,label,icon,group])=>({id,label,icon,group}));

export function mountDrawingTools({chart,candles,chartEl,onToast=()=>{},context={exchange:"",symbol:"",market:"",interval:""}}) {
  const KEY="chart-technical-drawings-v2";
  const SETTINGS_KEY="chart-technical-tool-settings-v1";
  const DEFAULT_TOOL_SETTINGS={
    trend:{color:"#e5b454",width:2,dash:"solid"},
    horizontal:{color:"#e5b454",width:1.5,dash:"dashed"},
    cross:{color:"#67b7ff",width:1.5,dash:"dashed"},
    parallel:{color:"#67b7ff",width:1.8,fill:"#67b7ff",opacity:8},
    measure:{color:"#67b7ff",width:1.8},
    fib:{color:"#a78bfa",width:1.2,levels:[0,.236,.382,.5,.618,.786,1]},
    fibext:{color:"#a78bfa",width:1.2,levels:[0,.618,1,1.618,2,2.618]},
    fibchannel:{color:"#a78bfa",width:1.2,levels:[0,.382,.5,.618,1]},
    long:{color:"#23b995",fill:"#23b995",opacity:13,stopPercent:.5,targetPercent:1},
    short:{color:"#e15b68",fill:"#e15b68",opacity:13,stopPercent:.5,targetPercent:1},
    rectangle:{color:"#67b7ff",fill:"#67b7ff",width:1.8,opacity:15},
    range:{color:"#67b7ff",fill:"#67b7ff",width:1.8,opacity:15},
    polyline:{color:"#e5b454",width:2},
    triangle:{color:"#67b7ff",fill:"#67b7ff",width:1.8,opacity:15},
    text:{color:"#67b7ff",fontSize:13}
  };
  let toolSettings={};
  try{toolSettings=JSON.parse(localStorage.getItem(SETTINGS_KEY)||"{}")||{};}catch{toolSettings={};}
  const settingsFor=type=>({... (DEFAULT_TOOL_SETTINGS[type]||{color:"#e5b454",width:2,fill:"#67b7ff",opacity:15}),...(toolSettings[type]||{})});
  const saveToolSettings=()=>{try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(toolSettings));}catch{notify("ذخیره تنظیمات ابزار ممکن نشد");}};
  let scope={...context};
  const scopeParts=()=>[scope.exchange,scope.market,scope.symbol].map(v=>String(v||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"_"));
  const storageKey=()=>KEY+":"+scopeParts().join(":");
  const legacyStorageKeys=()=>[scope.interval,"1m","5m","15m","30m","1h","4h","1d","1w","1M"].filter(Boolean).map(interval=>KEY+":"+[...scopeParts(),String(interval).trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"_")].join(":"));
  const ns="http://www.w3.org/2000/svg";
  let active="cursor", pending=[], objects=[], hidden=false, locked=false, selectedId=null, dragging=null;
  const notify=onToast;
  const svg=document.createElementNS(ns,"svg");
  svg.setAttribute("class","chart-drawing-overlay");
  svg.setAttribute("aria-label","ترسیم‌های نمودار");
  svg.setAttribute("preserveAspectRatio","none");
  chartEl.append(svg);

  // Transparent interaction surface is enabled only while the trend-line tool is active.
  const interaction=document.createElement("div");
  interaction.className="chart-drawing-interaction";
  interaction.setAttribute("aria-label","ناحیه تعاملی ترسیم خط روند");
  interaction.style.cssText="position:absolute;inset:0;z-index:6;pointer-events:none;touch-action:none;background:transparent;";
  chartEl.append(interaction);
  let floatingPoint=null, pointerDown=null;
  const actionBar=document.createElement("div");
  actionBar.className="drawing-object-actions";
  actionBar.style.cssText="position:absolute;display:none;z-index:30;gap:4px;padding:4px;border:1px solid #52657a;border-radius:8px;background:#17212e;box-shadow:0 4px 14px #0006;direction:ltr;";
  const makeAction=(label,title,handler)=>{
    const b=document.createElement("button");b.type="button";b.textContent=label;b.title=title;b.setAttribute("aria-label",title);
    b.style.cssText="width:28px;height:28px;padding:0;border:0;border-radius:5px;background:#26384c;color:#eef5ff;font-size:15px;cursor:pointer;";
    b.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();handler();});
    actionBar.append(b);return b;
  };
  const editButton=makeAction("✎","ویرایش تنظیمات ترسیم انتخاب‌شده",()=>openObjectSettings());
  const deleteButton=makeAction("⌫","حذف ترسیم انتخاب‌شده",()=>{
    if(!selectedId)return;
    const id=selectedId;objects=objects.filter(o=>o.id!==id);selectedId=null;actionBar.style.display="none";render();persist();notify("ترسیم انتخاب‌شده حذف شد");
  });
  chartEl.append(actionBar);
  function selectedScreenPoint(object){
    const points=xy(object.points).filter(p=>p.x!=null&&p.y!=null);
    if(!points.length)return null;
    return {x:Math.max(8,Math.min(chartEl.clientWidth-72,Math.min(...points.map(p=>p.x)))),y:Math.max(8,Math.min(chartEl.clientHeight-42,Math.min(...points.map(p=>p.y))-40))};
  }
  function positionActionBar(){
    const object=objects.find(o=>o.id===selectedId);
    if(!object||object.visible===false||hidden){actionBar.style.display="none";return;}
    const p=selectedScreenPoint(object);if(!p){actionBar.style.display="none";return;}
    actionBar.style.display="flex";actionBar.style.left=p.x+"px";actionBar.style.top=p.y+"px";
    editButton.disabled=!!(object.locked||locked);editButton.style.opacity=editButton.disabled?".45":"1";
    deleteButton.disabled=!!(object.locked||locked);deleteButton.style.opacity=deleteButton.disabled?".45":"1";
  }
  function openObjectSettings(toolType=null){
    const object=objects.find(o=>o.id===selectedId);
    const type=toolType||object?.type;
    if(!type)return;
    if(object&&(object.locked||locked)){notify("ابتدا قفل ترسیم را باز کن");return;}
    let modal=document.getElementById("drawing-object-settings");
    if(!modal){
      modal=document.createElement("div");modal.id="drawing-object-settings";
      modal.style.cssText="position:absolute;z-index:40;inset:8px;display:none;align-items:center;justify-content:center;background:#0008;direction:rtl;";
      modal.innerHTML='<form style="width:min(290px,95%);padding:14px;border:1px solid #52657a;border-radius:10px;background:#17212e;color:#eef5ff;font:13px system-ui;display:grid;gap:10px"><strong>تنظیمات ترسیم</strong><label>رنگ خط <input name="color" type="color" value="#e5b454" style="float:left"></label><label>ضخامت <input name="width" type="number" min="1" max="8" step="0.5" value="2" style="float:left;width:70px"></label><label>رنگ داخل <input name="fill" type="color" value="#67b7ff" style="float:left"></label><label>شفافیت <input name="opacity" type="number" min="0" max="100" value="15" style="float:left;width:70px"></label><label>متن <input name="text" type="text" maxlength="160" style="width:100%;box-sizing:border-box"></label><div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-cancel>انصراف</button><button type="submit">ذخیره</button></div></form>';
      chartEl.append(modal);
      modal.querySelector("[data-cancel]").addEventListener("click",()=>modal.style.display="none");
      modal.addEventListener("click",event=>{if(event.target===modal)modal.style.display="none";});
      modal.querySelector("form").addEventListener("submit",event=>{
        event.preventDefault();const target=objects.find(o=>o.id===modal.dataset.object);
        const type=modal.dataset.tool;if(!type)return;
        const form=new FormData(event.currentTarget),meta={...(target?.meta||settingsFor(type))};
        meta.color=String(form.get("color")||"#e5b454");meta.width=Math.max(1,Math.min(8,Number(form.get("width"))||2));
        meta.fill=String(form.get("fill")||"#67b7ff");meta.opacity=Math.max(0,Math.min(100,Number(form.get("opacity"))||0));
        if(type==="text"&&target)target.text=String(form.get("text")||"").slice(0,160);
        if(target)target.meta=meta;
        toolSettings[type]={...settingsFor(type),...meta};saveToolSettings();
        modal.style.display="none";render();if(target)persist();notify("تنظیمات اختصاصی ابزار "+type+" ذخیره شد");
      });
    }
    modal.dataset.object=object?.id||"";
    modal.dataset.tool=type;
    const form=modal.querySelector("form"),meta={...settingsFor(type),...(object?.meta||{})};
    form.querySelector("strong").textContent="تنظیمات اختصاصی: "+(TOOLS.find(t=>t.id===type)?.label||type);
    form.elements.color.value=meta.color||"#e5b454";form.elements.width.value=meta.width||2;
    form.elements.fill.value=meta.fill||"#67b7ff";form.elements.opacity.value=meta.opacity??15;
    form.elements.text.value=object?.text||"";
    form.elements.fill.closest("label").hidden=!["rectangle","range","triangle","parallel","long","short"].includes(type);
    form.elements.opacity.closest("label").hidden=!["rectangle","range","triangle","parallel","long","short"].includes(type);
    form.elements.text.closest("label").hidden=type!=="text";
    modal.style.display="flex";
  }

  const el=(name,attrs={},parent=svg)=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent.append(n);return n;};
  const fmt=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:6});
  const coord=p=>({x:chart.timeScale().timeToCoordinate(p.time),y:candles.priceToCoordinate(p.price)});
  const validPoint=p=>p&&p.time!==undefined&&p.price!==null&&Number.isFinite(Number(p.price));
  function persist(){try{localStorage.setItem(storageKey(),JSON.stringify({version:3,hidden,locked,objects:objects.map(o=>({id:o.id,type:o.type,points:o.points,text:o.text||"",meta:o.meta||{},visible:o.visible!==false,locked:!!o.locked}))}));}catch(e){notify("ذخیره ترسیم‌ها در مرورگر ممکن نشد");}}
  function closeMenu(){const panel=document.getElementById("drawing-menu-panel"),trigger=document.getElementById("drawing-menu-trigger");if(panel)panel.hidden=true;if(trigger)trigger.setAttribute("aria-expanded","false");}
  function add(type,points,text="",meta={}){const item={id:(crypto.randomUUID?.()||String(Date.now())+String(Math.random()).slice(2)),type,points:points.map(p=>({time:p.time,price:Number(p.price)})),text,meta:{...settingsFor(type),...meta},visible:true,locked:false};objects.push(item);selectedId=item.id;render();persist();closeMenu();return item;}
  function loadSaved(){
    try{
      const legacyKeys=legacyStorageKeys();
      const sources=[localStorage.getItem(storageKey()),...legacyKeys.map(key=>localStorage.getItem(key)),localStorage.getItem(KEY)];
      const seen=new Set();objects=[];hidden=false;locked=false;let migratedLegacy=false;
      for(let sourceIndex=0;sourceIndex<sources.length;sourceIndex++){
        const source=sources[sourceIndex];if(!source)continue;
        let raw;try{raw=JSON.parse(source)}catch{continue;}
        if(!raw||![2,3].includes(raw.version)||!Array.isArray(raw.objects))continue;
        if(sourceIndex>0)migratedLegacy=true;
        hidden=hidden||!!raw.hidden;locked=locked||!!raw.locked;
        raw.objects.filter(o=>Array.isArray(o.points)&&o.points.length&&o.points.every(validPoint)).forEach((o,i)=>{
          const id=String(o.id||("legacy-"+i));if(seen.has(id))return;seen.add(id);
          objects.push({id,type:String(o.type),points:o.points.map(p=>({time:p.time,price:Number(p.price)})),text:String(o.text||""),meta:o.meta&&typeof o.meta==="object"?o.meta:{},visible:o.visible!==false,locked:!!o.locked});
        });
      }
      if(migratedLegacy){
        persist();
        legacyKeys.forEach(key=>localStorage.removeItem(key));
        localStorage.removeItem(KEY);
      }else if(objects.length)persist();
    }catch{objects=[];}
  }
  function clear(){objects=[];pending=[];render();persist();}
  function xy(points){return points.map(coord);}
  function nodeText(x,y,text,color="#dce8f5",size=11){const t=el("text",{x,y,fill:color,"font-size":size,"font-family":"system-ui, sans-serif","paint-order":"stroke","stroke":"#111923","stroke-width":3,"stroke-linejoin":"round"});t.textContent=text;return t;}
  function line(a,b,color="#e5b454",width=2,dash=""){const A=coord(a),B=coord(b);if([A.x,A.y,B.x,B.y].some(v=>v==null))return;el("line",{x1:A.x,y1:A.y,x2:B.x,y2:B.y,stroke:color,"stroke-width":width,"stroke-dasharray":dash});}
  function horizontal(p,label,color="#e5b454",x1=0,x2=chartEl.clientWidth){const q=coord(p);if(q.y==null)return;el("line",{x1,y1:q.y,x2,y2:q.y,stroke:color,"stroke-width":1.4,"stroke-dasharray":"5 4"});nodeText(x2-8,q.y-5,label||fmt(p.price),color);}
  function polygon(points,fill="rgba(103,183,255,.10)",stroke="#67b7ff",width=1.8){const c=xy(points);if(c.some(p=>p.x==null||p.y==null))return;el("polygon",{points:c.map(p=>p.x+","+p.y).join(" "),fill,stroke,"stroke-width":width,"vector-effect":"non-scaling-stroke"});}
  function render(){
    svg.replaceChildren();
    const w=chartEl.clientWidth,h=chartEl.clientHeight;svg.setAttribute("viewBox","0 0 "+w+" "+h);
    if(hidden)return;
    for(const o of objects){const p=o.points;if(!p.length||o.visible===false)continue;
      switch(o.type){
        case "horizontal": horizontal(p[0],"",o.meta.color||"#e5b454");break;
        case "cross": {const q=coord(p[0]);if(q.x!=null&&q.y!=null){el("line",{x1:q.x,y1:0,x2:q.x,y2:h,stroke:"#67b7ff","stroke-dasharray":"4 4"});horizontal(p[0],"", "#67b7ff");}break;}
        case "trend": case "polyline": case "measure": {const c=xy(p);if(c.every(q=>q.x!=null&&q.y!=null)){el("polyline",{points:c.map(q=>q.x+","+q.y).join(" "),fill:"none",stroke:o.meta.color||(o.type==="measure"?"#67b7ff":"#e5b454"),"stroke-width":o.meta.width||2});if(o.type==="measure"){const a=p[0],b=p[p.length-1],q=c[c.length-1],d=b.price-a.price,pct=a.price?d/a.price*100:0,mins=Math.abs(Number(b.time)-Number(a.time))/60;nodeText(q.x+8,q.y-10,fmt(d)+" ("+pct.toFixed(2)+"%) · "+Math.round(mins)+"m","#67b7ff");}}break;}
        case "rectangle": case "range": {const [a,b]=p,c=xy([a,{time:b.time,price:a.price},b,{time:a.time,price:b.price}]);if(c.every(q=>q.x!=null&&q.y!=null)){const color=o.meta.color||"#67b7ff",fill=o.meta.fill||"#67b7ff",opacity=(o.meta.opacity??15)/100;polygon([a,{time:b.time,price:a.price},b,{time:a.time,price:b.price}],"rgba(103,183,255,"+opacity+")",color,o.meta.width||1.8);if(o.type==="range"){const delta=b.price-a.price,pct=a.price?delta/a.price*100:0,mins=Math.abs(Number(b.time)-Number(a.time))/60;nodeText(Math.min(c[0].x,c[2].x)+6,Math.min(c[0].y,c[2].y)+15,fmt(delta)+" ("+pct.toFixed(2)+"%) · "+Math.round(mins)+"m","#67b7ff");}}break;}
        case "triangle": polygon(p,"rgba(103,183,255,"+((o.meta.opacity??15)/100)+")",o.meta.color||"#67b7ff",o.meta.width||1.8);break;
        case "parallel": {const [a,b,c]=p,off=c.price-a.price;polygon([a,b,{time:b.time,price:b.price+off},{time:a.time,price:a.price+off}],"rgba(103,183,255,.07)");line(a,b);break;}
        case "fib": {const [a,b]=p,d=b.price-a.price;[0,.236,.382,.5,.618,.786,1].forEach(v=>horizontal({time:a.time,price:a.price+d*v},(v*100).toFixed(1)+"%","#a78bfa"));break;}
        case "fibext": {const [a,b,c]=p,d=b.price-a.price;[0,.618,1,1.618,2,2.618].forEach(v=>horizontal({time:c.time,price:c.price+d*v},"Ext "+v,"#a78bfa"));break;}
        case "fibchannel": {const [a,b,c]=p,d=c.price-a.price;[0,.382,.5,.618,1].forEach(v=>line({time:a.time,price:a.price+d*v},{time:b.time,price:b.price+d*v},"#a78bfa",1,"4 3"));line(a,b);break;}
        case "long": case "short": {const [entry,stop,target]=p;const isLong=o.type==="long",x0=coord({time:entry.time,price:entry.price}).x,x1=w;if(x0!=null){const yEntry=candles.priceToCoordinate(entry.price),yTarget=candles.priceToCoordinate(target.price),yStop=candles.priceToCoordinate(stop.price),yt=yTarget,ys=yStop;if([yEntry,yTarget,yStop].every(v=>v!=null)){el("rect",{x:x0,y:Math.min(yEntry,yTarget),width:Math.max(1,x1-x0),height:Math.max(1,Math.abs(yTarget-yEntry)),fill:"rgba(35,185,149,.13)",stroke:"#23b995"});el("rect",{x:x0,y:Math.min(yEntry,yStop),width:Math.max(1,x1-x0),height:Math.max(1,Math.abs(yStop-yEntry)),fill:"rgba(225,91,104,.13)",stroke:"#e15b68"});nodeText(x0+6,yt-5,"TP "+fmt(target.price),"#23b995");nodeText(x0+6,ys+14,"SL "+fmt(stop.price),"#e15b68");const risk=Math.abs(entry.price-stop.price),reward=Math.abs(target.price-entry.price);nodeText(x0+6,yEntry-7,(isLong?"LONG":"SHORT")+" · R/R "+(risk? (reward/risk).toFixed(2):"—")+"R","#67b7ff");}}break;}
        case "text": {const q=coord(p[0]);if(q.x!=null&&q.y!=null){el("circle",{cx:q.x,cy:q.y,r:3,fill:o.meta.color||"#67b7ff"});nodeText(q.x+7,q.y-7,o.text,o.meta.color||"#67b7ff",13);}break;}
      }
    }
    const selected=objects.find(o=>o.id===selectedId);
    if(selected&&selected.visible!==false&&!hidden){
      xy(selected.points).forEach((q,index)=>{
        if(q.x==null||q.y==null)return;
        el("circle",{cx:q.x,cy:q.y,r:7,fill:"#17212e",stroke:"#67b7ff","stroke-width":2,"data-anchor":index,"data-object":selected.id,style:"pointer-events:all;cursor:grab"});
      });
    }
    positionActionBar();
  }
  function segmentDistance(p,a,b){
    const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
    const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;
    return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
  }
  function insidePolygon(p,points){
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++){
      const a=points[i],b=points[j];
      if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))inside=!inside;
    }
    return inside;
  }
  function objectHitDistance(object,p){
    const points=xy(object.points);
    if(!points.length||points.some(q=>q.x==null||q.y==null))return Infinity;
    const distPoint=q=>Math.hypot(p.x-q.x,p.y-q.y);
    const distLine=(a,b)=>segmentDistance(p,a,b);
    const minSegments=arr=>arr.slice(1).reduce((d,q,i)=>Math.min(d,distLine(arr[i],q)),Infinity);
    const polygonDistance=arr=>{
      if(insidePolygon(p,arr))return 0;
      return minSegments([...arr,arr[0]]);
    };
    const [a,b,c]=points, raw=object.points;
    switch(object.type){
      case "horizontal": case "fib": {
        const levels=object.type==="horizontal"?[raw[0].price]:[0,.236,.382,.5,.618,.786,1].map(v=>raw[0].price+(raw[1].price-raw[0].price)*v);
        return Math.min(...levels.map(price=>{const y=candles.priceToCoordinate(price);return y==null?Infinity:Math.abs(p.y-y);}));
      }
      case "cross": return Math.min(Math.abs(p.x-a.x),Math.abs(p.y-a.y));
      case "fibext": {
        const d=raw[1].price-raw[0].price;
        return Math.min(...[0,.618,1,1.618,2,2.618].map(v=>{const y=candles.priceToCoordinate(raw[2].price+d*v);return y==null?Infinity:Math.abs(p.y-y);}));
      }
      case "fibchannel": {
        const d=raw[2].price-raw[0].price;
        const lines=[0,.382,.5,.618,1].map(v=>[coord({time:raw[0].time,price:raw[0].price+d*v}),coord({time:raw[1].time,price:raw[1].price+d*v})]);
        return Math.min(...lines.map(pair=>pair.some(q=>q.x==null||q.y==null)?Infinity:distLine(pair[0],pair[1])));
      }
      case "trend": case "measure": case "polyline": return points.length===1?distPoint(a):minSegments(points);
      case "rectangle": case "range": {
        const shape=[a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];
        return polygonDistance(shape);
      }
      case "triangle": return polygonDistance(points);
      case "parallel": {
        const offset=raw[2].price-raw[0].price;
        const d=coord({time:raw[1].time,price:raw[1].price+offset}),e=coord({time:raw[0].time,price:raw[0].price+offset});
        return d.x==null||e.x==null?Infinity:polygonDistance([a,b,d,e]);
      }
      case "long": case "short": {
        const x0=a.x, y1=b.y, y2=c.y;
        if(p.x>=x0&&p.x<=chartEl.clientWidth&&p.y>=Math.min(a.y,y1,y2)&&p.y<=Math.max(a.y,y1,y2))return 0;
        return Math.min(distLine(a,{x:chartEl.clientWidth,y:a.y}),distLine(b,{x:chartEl.clientWidth,y:b.y}),distLine(c,{x:chartEl.clientWidth,y:c.y}));
      }
      case "text": return distPoint(a);
      default: return points.length===1?distPoint(a):minSegments(points);
    }
  }
  function findHit(p,tolerance=16){
    let hit=null,best=tolerance;
    for(const object of [...objects].reverse()){
      if(object.visible===false)continue;
      const distance=objectHitDistance(object,p);
      if(distance<best){best=distance;hit=object;}
    }
    return hit;
  }
  chartEl.addEventListener("pointerdown",event=>{
    if(active!=="cursor"||event.target.closest?.("[data-anchor]"))return;
    const rect=chartEl.getBoundingClientRect(),p={x:event.clientX-rect.left,y:event.clientY-rect.top};
    const hit=findHit(p,18);
    if(!hit){selectedId=null;render();return;}
    event.preventDefault();event.stopPropagation();selectedId=hit.id;render();
    if(hit.locked||locked){notify("این ترسیم قفل است؛ ابتدا قفل آن را باز کن");return;}
    dragging={mode:"move",id:hit.id,startX:p.x,startY:p.y,original:hit.points.map(q=>({...q})),pointerId:event.pointerId};
    try{chartEl.setPointerCapture(event.pointerId)}catch{}
  },true);
  chartEl.addEventListener("pointermove",event=>{
    if(!dragging||dragging.mode!=="move"||dragging.pointerId!==event.pointerId)return;
    const rect=chartEl.getBoundingClientRect(),dx=event.clientX-rect.left-dragging.startX,dy=event.clientY-rect.top-dragging.startY;
    const object=objects.find(o=>o.id===dragging.id);if(!object)return;
    object.points=dragging.original.map(original=>{
      const q=coord(original);
      const time=q.x==null?null:chart.timeScale().coordinateToTime(q.x+dx);
      const price=q.y==null?null:candles.coordinateToPrice(q.y+dy);
      return time==null||price==null?original:{time,price:Number(price)};
    });
    render();
  },true);
  const finishMove=event=>{
    if(dragging?.mode!=="move"||(event&&dragging.pointerId!==event.pointerId))return;
    dragging=null;persist();
  };
  chartEl.addEventListener("pointerup",finishMove,true);
  chartEl.addEventListener("pointercancel",finishMove,true);
  svg.addEventListener("pointerdown",event=>{
    const handle=event.target.closest?.("[data-anchor]");
    if(!handle)return;
    event.preventDefault();event.stopPropagation();
    const object=objects.find(o=>o.id===handle.getAttribute("data-object"));
    if(!object)return;
    selectedId=object.id;
    if(object.locked||locked){notify("این ترسیم قفل است؛ ابتدا قفل آن را باز کن");return;}
    dragging={mode:"anchor",id:object.id,index:Number(handle.getAttribute("data-anchor")),pointerId:event.pointerId};
    try{svg.setPointerCapture(event.pointerId)}catch{}
  });
  svg.addEventListener("pointermove",event=>{
    if(!dragging||dragging.mode!=="anchor"||dragging.pointerId!==event.pointerId)return;
    const rect=chartEl.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
    const time=chart.timeScale().coordinateToTime(x),price=candles.coordinateToPrice(y);
    if(time==null||price==null||!Number.isFinite(Number(price)))return;
    const object=objects.find(o=>o.id===dragging.id);if(!object)return;
    object.points[dragging.index]={time,price:Number(price)};render();
  });
  const finishAnchor=event=>{
    if(dragging?.mode!=="anchor"||(event&&dragging.pointerId!==event.pointerId))return;
    dragging=null;persist();
  };
  svg.addEventListener("pointerup",finishAnchor);
  svg.addEventListener("pointercancel",finishAnchor);
  function syncInteraction(){
    const enabled=active!=="cursor";
    interaction.style.pointerEvents=enabled?"auto":"none";
    interaction.style.cursor=enabled?"crosshair":"default";
    interaction.style.display=enabled?"block":"none";
  }
  function activate(id){
    active=id;pending=[];floatingPoint=null;pointerDown=null;selectedId=null;
    syncInteraction();
    document.querySelectorAll("[data-draw-tool]").forEach(b=>b.classList.toggle("active",b.dataset.drawTool===id));
    const d=TOOLS.find(t=>t.id===id);
    closeMenu();
    renderPreview();
    notify(d?d.label+" فعال شد؛ نقطه را با انگشت جابه‌جا و برای ثبت رها کن": "نشانگر فعال شد");
  }
  function pointFrom(param){if(!param?.point||param.time===undefined)return null;const price=candles.coordinateToPrice(param.point.y);return price==null?null:{time:param.time,price};}
  function pointFromPointer(event){
    // Measure from the actual interaction surface, not the outer page/chart wrapper.
    const rect=interaction.getBoundingClientRect();
    const x=event.clientX-rect.left;
    const y=event.clientY-rect.top;
    const width=interaction.clientWidth;
    const height=interaction.clientHeight;
    if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>width||y>height)return null;
    const time=chart.timeScale().coordinateToTime(x);
    const price=candles.coordinateToPrice(y);
    if(time===null||time===undefined||price===null||price===undefined||!Number.isFinite(Number(price)))return null;
    return {time,price:Number(price)};
  }
  function commitDrawingPoint(point){
    if(active==="cursor"||!validPoint(point))return;
    const p={time:point.time,price:Number(point.price)};
    if(active==="horizontal"||active==="cross"){add(active,[p]);activate("cursor");return;}
    if(active==="text"){
      const value=window.prompt("متن یادداشت روی نمودار:");
      if(value?.trim())add("text",[p],value.trim().slice(0,160));
      activate("cursor");return;
    }
    if(active==="long"||active==="short"){
      const isLong=active==="long";
      add(active,[p,{time:p.time,price:p.price*(isLong?0.995:1.005)},{time:p.time,price:p.price*(isLong?1.01:0.99)}]);
      activate("cursor");return;
    }
    if(active==="polyline"){
      pending.push(p);renderPreview();
      notify("نقطه بعدی را انتخاب کن؛ برای پایان Enter یا دوبار لمس/کلیک کن");
      return;
    }
    pending.push(p);
    const needed=["parallel","fibext","fibchannel","triangle"].includes(active)?3:2;
    if(pending.length<needed){renderPreview();notify("نقطه "+(pending.length+1)+" از "+needed+" را انتخاب کن");return;}
    const type=active,points=pending.slice(0,needed);pending=[];
    add(type,points);activate("cursor");
  }
  interaction.addEventListener("pointerdown",event=>{
    if(active==="cursor")return;
    event.preventDefault();event.stopPropagation();
    const p=pointFromPointer(event);if(!p)return;
    pointerDown={id:event.pointerId};
    floatingPoint=p;
    try{interaction.setPointerCapture(event.pointerId)}catch{}
    renderPreview();
  },{passive:false});
  interaction.addEventListener("pointermove",event=>{
    if(active==="cursor"||!pointerDown||pointerDown.id!==event.pointerId)return;
    const p=pointFromPointer(event);if(!p)return;
    floatingPoint=p;renderPreview();
  });
  interaction.addEventListener("pointerup",event=>{
    if(active==="cursor"||!pointerDown||pointerDown.id!==event.pointerId)return;
    event.preventDefault();event.stopPropagation();
    const p=pointFromPointer(event)||floatingPoint;
    pointerDown=null;floatingPoint=null;
    if(p)commitDrawingPoint(p);
    try{if(interaction.hasPointerCapture(event.pointerId))interaction.releasePointerCapture(event.pointerId)}catch{}
  },{passive:false});
  interaction.addEventListener("pointercancel",event=>{
    if(pointerDown&&pointerDown.id===event.pointerId)pointerDown=null;
    floatingPoint=null;renderPreview();
  });
  interaction.addEventListener("contextmenu",event=>event.preventDefault());
  function finishPolyline(){if(active!=="polyline"||pending.length<2)return;add("polyline",pending);pending=[];notify("خط چندبخشی ثبت شد");}
  function click(param){
    if(active!=="cursor")return;
    const p=pointFrom(param);if(!p)return;
    if(active==="cursor"){
      const hit=findHit({x:param.point.x,y:param.point.y},18);
      selectedId=hit?.id||null;render();
      if(hit)notify(hit.locked||locked?"ترسیم قفل است؛ برای تغییر، ابتدا قفل آن را باز کن":"ترسیم انتخاب شد؛ برای ویرایش نقاط، دستگیره‌های آبی را بکش و برای جابه‌جایی، بدنه ترسیم را بکش");
      return;
    }
    if(active==="hide"||active==="lock"||active==="remove")return;
    if(active==="horizontal"){add("horizontal",[p]);return;}
    if(active==="cross"){add("cross",[p]);return;}
    if(active==="text"){const t=window.prompt("متن یادداشت روی نمودار:");if(t?.trim())add("text",[p],t.trim().slice(0,160));return;}
    if(active==="long"||active==="short"){
      const isLong=active==="long";
      add(active,[p,{time:p.time,price:p.price*(isLong?0.995:1.005)},{time:p.time,price:p.price*(isLong?1.01:0.99)}]);
      notify(isLong?"موقعیت خرید با حد ضرر و هدف اولیه ایجاد شد":"موقعیت فروش با حد ضرر و هدف اولیه ایجاد شد");
      return;
    }
    if(active==="polyline"){pending.push(p);renderPreview();notify("نقطه بعدی را انتخاب کن؛ برای پایان Enter یا دوبار کلیک کن");return;}
    pending.push(p);
    const needed=["parallel","fibext","fibchannel","triangle"].includes(active)?3:2;
    if(pending.length<needed){notify("نقطه "+(pending.length+1)+" از "+needed+" را انتخاب کن");return;}
    const pts=pending.slice(0,needed);pending=[];
    if(active==="trend")add("trend",pts);
    else if(active==="measure"||active==="range")add(active,pts);
    else if(["fib","fibext","fibchannel","parallel","long","short","rectangle","triangle"].includes(active))add(active,pts);
    else notify("این ابزار هنوز نقطه معتبر دریافت نکرده است");
  }
  function renderPreview(){
    render();
    if(active==="trend"){
      const previewPoints=pending.length?[...pending,...(floatingPoint?[floatingPoint]:[])]: (floatingPoint?[floatingPoint]:[]);
      const c=xy(previewPoints);
      if(c.length>1&&c.every(q=>q.x!=null&&q.y!=null))
        el("polyline",{points:c.map(q=>q.x+","+q.y).join(" "),fill:"none",stroke:"#67b7ff","stroke-width":2.2,"stroke-dasharray":"5 4"});
      if(floatingPoint){
        const q=coord(floatingPoint);
        if(q.x!=null&&q.y!=null){
          el("circle",{cx:q.x,cy:q.y,r:6,fill:"#67b7ff",stroke:"#fff","stroke-width":1.5});
          el("circle",{cx:q.x,cy:q.y,r:11,fill:"none",stroke:"#67b7ff","stroke-width":1,"stroke-opacity":".65"});
        }
      }
      pending.forEach(p=>{const q=coord(p);if(q.x!=null&&q.y!=null)el("circle",{cx:q.x,cy:q.y,r:4.5,fill:"#e5b454",stroke:"#fff","stroke-width":1.2});});
      return;
    }
    if(pending.length>1){const c=xy(pending);if(c.every(q=>q.x!=null&&q.y!=null))el("polyline",{points:c.map(q=>q.x+","+q.y).join(" "),fill:"none",stroke:"#67b7ff","stroke-width":2,"stroke-dasharray":"5 4"});}
  }
  document.querySelectorAll(".tool").forEach(button=>button.addEventListener("click",()=>{const id=button.dataset.tool;if(id==="clear"){clear();notify("همه ترسیم‌ها حذف شدند");return;}activate(id||"cursor");document.querySelectorAll(".tool").forEach(x=>x.classList.toggle("active",x===button));}));
  chart.subscribeClick(click);
  chart.timeScale().subscribeVisibleTimeRangeChange(render);
  chart.timeScale().subscribeVisibleLogicalRangeChange(render);
  window.addEventListener("resize",render);
  chartEl.addEventListener("dblclick",e=>{if(active==="polyline"){e.preventDefault();finishPolyline();}});
  document.addEventListener("keydown",e=>{if(e.key==="Enter"&&active==="polyline")finishPolyline();if(e.key==="Escape"){pending=[];render();closeMenu();}});
  const panel=document.getElementById("drawing-menu-panel");
  const menu=document.getElementById("drawing-menu"),trigger=document.getElementById("drawing-menu-trigger");
  if(menu&&trigger&&panel){
    trigger.addEventListener("click",event=>{event.stopPropagation();panel.hidden=!panel.hidden;trigger.setAttribute("aria-expanded",String(!panel.hidden));});
    document.addEventListener("click",event=>{if(!menu.contains(event.target))closeMenu();});
  }
  if(panel){
    const groups=[...new Set(TOOLS.map(t=>t.group))];
    groups.forEach(group=>{
      const section=document.createElement("section");section.className="draw-menu-group";
      const heading=document.createElement("div");heading.className="draw-menu-heading";heading.textContent=group;section.append(heading);
      TOOLS.filter(t=>t.group===group).forEach(def=>{
        const itemWrap=document.createElement("div");itemWrap.className="draw-menu-entry";
        const button=document.createElement("button");button.type="button";button.className="draw-menu-item";button.dataset.drawTool=def.id;
        const icon=document.createElement("span");icon.className="draw-menu-icon";icon.textContent=def.icon;
        const label=document.createElement("span");label.textContent=def.label;button.append(icon,label);
        button.addEventListener("click",()=>{
          if(def.id==="clear"){clear();notify("همه ترسیم‌ها حذف شدند");closeMenu();}
          else if(def.id==="cursor"){activate("cursor");}
          else if(def.id==="hide"){hidden=!hidden;render();persist();notify(hidden?"ترسیم‌ها مخفی شدند":"ترسیم‌ها نمایش داده شدند");}
          else if(def.id==="lock"){locked=!locked;objects.forEach(o=>o.locked=locked);persist();notify(locked?"ترسیم‌های فعلی قفل شدند":"قفل ترسیم‌های فعلی باز شد");}
          else if(def.id==="remove"){clear();notify("همه اشیا حذف شدند");}
          else if(def.id==="hide-one"||def.id==="lock-one"||def.id==="delete-one"){
            const object=objects.find(o=>o.id===selectedId);
            if(!object){notify("ابتدا یک ترسیم را انتخاب کن");return;}
            if(def.id==="hide-one")object.visible=object.visible===false;
            if(def.id==="lock-one")object.locked=!object.locked;
            if(def.id==="delete-one"){objects=objects.filter(o=>o.id!==selectedId);selectedId=null;}
            render();persist();notify("تغییر روی ترسیم انتخاب‌شده اعمال شد");
          } else activate(def.id);
          document.querySelectorAll(".draw-menu-entry").forEach(entry=>entry.classList.toggle("active",entry===itemWrap));
          closeMenu();
        });
        const actions=document.createElement("div");actions.className="draw-menu-actions";
        const edit=document.createElement("button");edit.type="button";edit.className="draw-menu-action";edit.textContent="✎";edit.title="تنظیمات اختصاصی "+def.label;edit.setAttribute("aria-label",edit.title);
        edit.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();openObjectSettings(def.id);});
        const remove=document.createElement("button");remove.type="button";remove.className="draw-menu-action";remove.textContent="⌫";remove.title="حذف ترسیم انتخاب‌شده";remove.setAttribute("aria-label",remove.title);
        remove.addEventListener("click",event=>{event.preventDefault();event.stopPropagation();const object=objects.find(o=>o.id===selectedId);if(!object){notify("ابتدا ترسیم موردنظر را روی نمودار انتخاب کن");return;}if(object.locked||locked){notify("ابتدا قفل ترسیم را باز کن");return;}objects=objects.filter(o=>o.id!==selectedId);selectedId=null;render();persist();notify("فقط ترسیم انتخاب‌شده حذف شد");});
        actions.append(edit,remove);itemWrap.append(button,actions);section.append(itemWrap);
      });
      panel.append(section);
    });
  }
  function setContext(next={}) {
    scope={...next};pending=[];selectedId=null;hidden=false;locked=false;objects=[];loadSaved();render();
  }
  function restore(){loadSaved();render();}
  restore();
  return {clear,activate,refresh:render,setContext,getObjects:()=>objects.map(o=>({...o})),finishPolyline};
}
