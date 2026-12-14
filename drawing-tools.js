const TOOL_DEFINITIONS = [
  {id:"trend",label:"Trend Line",icon:"／",group:"خطوط"},
  {id:"horizontal",label:"Horizontal Line",icon:"―",group:"خطوط"},
  {id:"cross",label:"Cross Line",icon:"＋",group:"خطوط"},
  {id:"parallel",label:"Parallel Channel",icon:"▤",group:"خطوط"},
  {id:"measure",label:"Measure",icon:"↔",group:"اندازه‌گیری"},
  {id:"hide",label:"Hide Drawing",icon:"◉",action:"hide",group:"مدیریت"},
  {id:"lock",label:"Lock All Drawings",icon:"🔒",action:"lock",group:"مدیریت"},
  {id:"remove",label:"Remove All Objects",icon:"⌫",action:"remove",group:"مدیریت"},
  {id:"fib",label:"Fib Retracement",icon:"⌁",group:"فیبوناچی"},
  {id:"fibext",label:"Trend-Based Fib Extension",icon:"⋰",group:"فیبوناچی"},
  {id:"fibchannel",label:"Fib Channel",icon:"▥",group:"فیبوناچی"},
  {id:"long",label:"Long Position",icon:"↗",group:"معاملاتی"},
  {id:"short",label:"Short Position",icon:"↘",group:"معاملاتی"},
  {id:"range",label:"Date and Price Range",icon:"▱",group:"اندازه‌گیری"},
  {id:"rectangle",label:"Rectangle",icon:"▭",group:"اشکال"},
  {id:"polyline",label:"Polyline",icon:"⌁",group:"اشکال"},
  {id:"triangle",label:"Triangle",icon:"△",group:"اشکال"},
  {id:"text",label:"Text",icon:"T",group:"اشکال"}
];

export function mountDrawingTools({chart,candles,chartEl,onToast=()=>{}}){
  let active="cursor", pending=[], objects=[], hidden=false, locked=false;
  const storageKey="chart-technical-drawings-v1";
  const notify=onToast;
  const makeLine=(points,color="#e5b454",width=2,style=LightweightCharts.LineStyle.Solid)=>{
    const s=chart.addLineSeries({color,lineWidth:width,lineStyle:style,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});
    const unique=[...new Map(points.filter(p=>p&&p.time!=null&&Number.isFinite(p.price)).map(p=>[String(p.time),{time:p.time,value:p.price}])).values()].sort((a,b)=>a.time-b.time);
    if(unique.length<2){chart.removeSeries(s);return null}
    s.setData(unique);
    const item={kind:"series",series:s,visible:true,locked:false};objects.push(item);return item;
  };
  const priceLine=(price,title,color="#e5b454",style=LightweightCharts.LineStyle.Dashed)=>{
    const line=candles.createPriceLine({price,title,color,lineWidth:1,lineStyle:style,axisLabelVisible:true});
    const item={kind:"price",line,visible:true,locked:false};objects.push(item);return item;
  };
  function setVisible(item,visible){item.visible=visible;if(item.kind==="series")item.series.applyOptions({visible});else if(item.kind==="price")item.line.applyOptions({axisLabelVisible:visible,lineVisible:visible});else if(item.kind==="dom"||item.kind==="svg")item.element.style.display=visible?"block":"none";}
  function clear(){objects.forEach(o=>{try{if(o.kind==="series")chart.removeSeries(o.series);else if(o.kind==="price")candles.removePriceLine(o.line);else if(o.kind==="dom"||o.kind==="svg")o.element.remove()}catch{}});objects=[];pending=[];persist();}
  function persist(){
    // Persist the user's chart-tool selection and basic object metadata without serializing chart internals.
    try{localStorage.setItem(storageKey,JSON.stringify({version:1,objects:objects.length,hidden,locked}))}catch{}
  }
  function activate(id){active=id;pending=[];document.querySelectorAll("[data-draw-tool]").forEach(b=>b.classList.toggle("active",b.dataset.drawTool===id));const def=TOOL_DEFINITIONS.find(x=>x.id===id);notify(def?def.label+" فعال شد؛ روی نمودار کلیک کن":"نشانگر فعال شد");}
  function pointFrom(param){
    if(!param.point||!param.time)return null;
    const price=candles.coordinateToPrice(param.point.y);
    return price==null?null:{time:param.time,price};
  }
  function connect(points,color){makeLine(points,color,2); }
  function svgShape(points){
    const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),shape=document.createElementNS(ns,"polyline");
    svg.setAttribute("class","chart-drawing-overlay");svg.setAttribute("aria-hidden","true");
    shape.setAttribute("fill","rgba(103,183,255,.07)");shape.setAttribute("stroke","#67b7ff");shape.setAttribute("stroke-width","2");
    shape.setAttribute("vector-effect","non-scaling-stroke");svg.append(shape);chartEl.append(svg);
    const item={kind:"svg",element:svg,shape,points,visible:true,locked:false};objects.push(item);refreshOverlay(item);return item;
  }
  function refreshOverlay(item){
    const coords=item.points.map(p=>({x:chart.timeScale().timeToCoordinate(p.time),y:candles.priceToCoordinate(p.price)}));
    if(coords.some(p=>p.x==null||p.y==null)){item.element.style.display="none";return}
    item.element.style.display=item.visible?"block":"none";item.shape.setAttribute("points",coords.map(p=>p.x+","+p.y).join(" "));
  }
  function refreshOverlays(){objects.forEach(o=>{if(o.kind==="dom"){const x=chart.timeScale().timeToCoordinate(o.time);if(x!=null){o.element.style.left=x+"px";o.element.style.display=o.visible?"block":"none"}else o.element.style.display="none"}else if(o.kind==="svg")refreshOverlay(o)})}
  function fibLevels(a,b){
    const levels=[0,0.236,0.382,0.5,0.618,0.786,1], diff=b.price-a.price;
    levels.forEach(v=>priceLine(a.price+diff*v,"Fib "+(v*100).toFixed(1)+"%","#8b9cf6",LightweightCharts.LineStyle.Dotted));
  }
  function finishMeasure(a,b){
    const delta=b.price-a.price,pct=a.price?delta/a.price*100:0;
    const seconds=Math.abs(Number(b.time)-Number(a.time));
    notify("تغییر قیمت: "+delta.toPrecision(6)+" ("+pct.toFixed(2)+"%) · فاصله زمانی: "+Math.round(seconds/60)+" دقیقه");
  }
  function handleClick(param){
    if(active==="cursor"||locked)return;
    const p=pointFrom(param);if(!p)return;
    if(active==="horizontal"){priceLine(p.price,"");return}
    if(active==="text"){const label=window.prompt("متن یادداشت روی نمودار:");if(label){const item=priceLine(p.price,label.slice(0,40),"#67b7ff");item.note={time:p.time,text:label};}return}
    if(active==="cross"){priceLine(p.price,"Cross","#67b7ff");const x=chart.timeScale().timeToCoordinate(p.time);if(x!=null){const line=document.createElement("div");line.className="chart-cross-vertical";line.style.left=x+"px";chartEl.append(line);objects.push({kind:"dom",element:line,time:p.time,visible:true,locked:false});}return}
    pending.push(p);
    const needed=active==="parallel"||active==="fibext"||active==="fibchannel"?3:active==="polyline"?2:active==="long"||active==="short"?3:2;
    if(active==="polyline"){if(pending.length>=2){connect(pending.slice(-2),"#67b7ff");pending=[p];}return}
    if(pending.length<needed){notify("نقطه "+(pending.length+1)+" از "+needed+" را انتخاب کن");return}
    const pts=pending.slice(0,needed);pending=[];
    switch(active){
      case "trend": connect(pts);break;
      case "measure": case "range": finishMeasure(pts[0],pts[1]);connect(pts,"#67b7ff");break;
      case "fib": fibLevels(pts[0],pts[1]);break;
      case "fibext": {const [a,b,c]=pts;const d=b.price-a.price;[0,0.618,1,1.618,2,2.618].forEach(v=>priceLine(c.price+d*v,"Ext "+v,"#a78bfa",LightweightCharts.LineStyle.Dotted));break}
      case "fibchannel": {const [a,b,c]=pts;fibLevels(a,b);const offset=c.price-a.price;[0.382,0.5,0.618,1].forEach(v=>priceLine(c.price+offset*v,"Channel "+v,"#a78bfa",LightweightCharts.LineStyle.Dotted));break}
      case "parallel": {const [a,b,c]=pts,offset=c.price-a.price;svgShape([a,b,{time:b.time,price:b.price+offset},{time:a.time,price:a.price+offset},a]);break}
      case "rectangle": {const [a,b]=pts;svgShape([a,{time:b.time,price:a.price},b,{time:a.time,price:b.price},a]);break}
      case "triangle": {const [a,b,c]=pts;svgShape([a,b,c,a]);break}
      case "long": case "short": {const [entry,stop,target]=pts;const isLong=active==="long";priceLine(entry.price,(isLong?"LONG":"SHORT")+" Entry","#67b7ff");priceLine(stop.price,"Stop","#e15b68");priceLine(target.price,"Target","#23b995");const risk=Math.abs(entry.price-stop.price),reward=Math.abs(target.price-entry.price);notify("ریسک/بازده: "+(risk? (reward/risk).toFixed(2):"—")+" R");break}
    }
    persist();
  }
  chart.subscribeClick(handleClick);
  chart.timeScale().subscribeVisibleTimeRangeChange(refreshOverlays);
  chart.timeScale().subscribeVisibleLogicalRangeChange(refreshOverlays);
  window.addEventListener("resize",refreshOverlays);
  const menu=document.getElementById("drawing-menu");
  const trigger=document.getElementById("drawing-menu-trigger");
  const panel=document.getElementById("drawing-menu-panel");
  const groups=[...new Set(TOOL_DEFINITIONS.map(x=>x.group))];
  groups.forEach(group=>{
    const section=document.createElement("section");section.className="draw-menu-group";
    const heading=document.createElement("div");heading.className="draw-menu-heading";heading.textContent=group;section.append(heading);
    TOOL_DEFINITIONS.filter(x=>x.group===group).forEach(def=>{
      const button=document.createElement("button");button.type="button";button.className="draw-menu-item";button.dataset.drawTool=def.id;
      button.innerHTML='<span class="draw-menu-icon" aria-hidden="true"></span><span></span>';
      button.querySelector(".draw-menu-icon").textContent=def.icon;button.querySelector("span:last-child").textContent=def.label;
      button.addEventListener("click",()=>{if(def.action==="hide"){hidden=!hidden;objects.forEach(o=>setVisible(o,!hidden));notify(hidden?"ترسیم‌ها مخفی شدند":"ترسیم‌ها نمایش داده شدند");persist()}else if(def.action==="lock"){locked=!locked;objects.forEach(o=>o.locked=locked);notify(locked?"همه ترسیم‌ها قفل شدند":"قفل ترسیم‌ها باز شد");persist()}else if(def.action==="remove"){clear();notify("همه اشیا حذف شدند")}else activate(def.id);});
      section.append(button);
    });panel.append(section);
  });
  trigger.addEventListener("click",e=>{e.stopPropagation();const open=panel.hidden;panel.hidden=!open;trigger.setAttribute("aria-expanded",String(open));});
  document.addEventListener("click",e=>{if(!menu.contains(e.target)){panel.hidden=true;trigger.setAttribute("aria-expanded","false")}});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){panel.hidden=true;trigger.setAttribute("aria-expanded","false")}});
  activate("cursor");
  return {clear,activate,getObjects:()=>objects.slice()};
}
