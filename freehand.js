const STORAGE_PREFIX = "chart-technical-freehand-v1";

export function mountFreehand({surface,toggle,clearButton,onToast=()=>{},context={}}) {
  if(!surface || !toggle || !clearButton) throw new Error("Freehand drawing controls or chart surface are missing");
  const canvas=document.createElement("canvas");
  canvas.className="freehand-overlay";
  canvas.setAttribute("aria-label","لایه نقاشی آزاد روی نمودار");
  canvas.setAttribute("aria-hidden","true");
  surface.append(canvas);
  const ctx=canvas.getContext("2d",{alpha:true});
  if(!ctx) throw new Error("Canvas 2D context is unavailable");

  let scope={...context},strokes=[],active=false,current=null,pointerId=null,resizeObserver=null;
  const dpr=()=>Math.max(1,Math.min(3,window.devicePixelRatio||1));
  const key=()=>STORAGE_PREFIX+":"+[scope.exchange,scope.market,scope.symbol,scope.interval]
    .map(v=>String(v||"").trim().toUpperCase().replace(/[^A-Z0-9_-]/g,"_")).join(":");
  const point=(event)=>{
    const rect=canvas.getBoundingClientRect();
    return {x:Math.max(0,Math.min(1,(event.clientX-rect.left)/Math.max(1,rect.width))),
            y:Math.max(0,Math.min(1,(event.clientY-rect.top)/Math.max(1,rect.height)))};
  };
  function drawStroke(stroke){
    if(!stroke.points.length)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const pts=stroke.points;
    ctx.beginPath();
    ctx.lineCap="round";ctx.lineJoin="round";
    ctx.strokeStyle=stroke.color||"#67b7ff";
    ctx.lineWidth=(stroke.width||3)*dpr();
    ctx.moveTo(pts[0].x*w*dpr(),pts[0].y*h*dpr());
    if(pts.length===1){
      ctx.lineTo(pts[0].x*w*dpr()+0.01,pts[0].y*h*dpr()+0.01);
    } else {
      for(let i=1;i<pts.length;i++){
        const prev=pts[i-1],next=pts[i];
        const mx=(prev.x+next.x)*.5*w*dpr(),my=(prev.y+next.y)*.5*h*dpr();
        ctx.quadraticCurveTo(prev.x*w*dpr(),prev.y*h*dpr(),mx,my);
      }
      const last=pts[pts.length-1];
      ctx.lineTo(last.x*w*dpr(),last.y*h*dpr());
    }
    ctx.stroke();
  }
  function render(){
    const ratio=dpr(),w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    for(const stroke of strokes)drawStroke(stroke);
    if(current)drawStroke(current);
  }
  function persist(){
    try{localStorage.setItem(key(),JSON.stringify({version:1,strokes}));}
    catch(error){console.warn("Could not persist freehand strokes",error);onToast("ذخیره نقاشی در حافظه مرورگر ممکن نشد");}
  }
  function load(){
    try{
      const data=JSON.parse(localStorage.getItem(key())||"null");
      strokes=data?.version===1&&Array.isArray(data.strokes)
        ?data.strokes.filter(s=>Array.isArray(s.points)&&s.points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))).slice(-500)
        :[];
    }catch{strokes=[];}
    render();
  }
  function setEnabled(value){
    active=!!value;
    canvas.classList.toggle("is-active",active);
    canvas.setAttribute("aria-hidden",String(!active));
    toggle.setAttribute("aria-pressed",String(active));
    toggle.title=active?"پایان نقاشی آزاد":"فعال‌سازی نقاشی آزاد";
    toggle.setAttribute("aria-label",toggle.title);
    toggle.textContent=active?"✓":"✎";
    if(!active){finish(true);}
    onToast(active?"حالت نقاشی فعال شد؛ انگشت را روی نمودار بکش":"حالت نقاشی غیرفعال شد؛ لمس به نمودار منتقل می‌شود");
  }
  function appendEvent(event){
    const coalesced=typeof event.getCoalescedEvents==="function"?event.getCoalescedEvents():null;
    const events=coalesced&&coalesced.length?coalesced:[event];
    for(const item of events){
      const p=point(item),last=current.points[current.points.length-1];
      if(!last||Math.hypot((p.x-last.x)*canvas.clientWidth,(p.y-last.y)*canvas.clientHeight)>.35)current.points.push(p);
    }
  }
  function finish(save=true){
    if(!current)return;
    if(current.points.length)strokes.push(current);
    current=null;pointerId=null;
    if(save){persist();render();}
  }
  const blockTouchRefresh=event=>{
    if(!active||!event.cancelable)return;
    event.preventDefault();
    event.stopPropagation();
  };
  canvas.addEventListener("touchstart",blockTouchRefresh,{passive:false});
  canvas.addEventListener("touchmove",blockTouchRefresh,{passive:false});
  canvas.addEventListener("touchend",blockTouchRefresh,{passive:false});
  canvas.addEventListener("touchcancel",blockTouchRefresh,{passive:false});
  canvas.addEventListener("pointerdown",event=>{
    if(!active||pointerId!==null)return;
    event.preventDefault();event.stopPropagation();
    pointerId=event.pointerId;
    current={color:"#67b7ff",width:3,points:[point(event)]};
    try{canvas.setPointerCapture(event.pointerId);}catch{}
    render();
  },{passive:false});
  canvas.addEventListener("pointermove",event=>{
    if(!active||pointerId!==event.pointerId||!current)return;
    event.preventDefault();event.stopPropagation();
    appendEvent(event);render();
  },{passive:false});
  const finishPointer=event=>{
    if(pointerId!==event.pointerId||!current)return;
    event.preventDefault();event.stopPropagation();
    appendEvent(event);finish(true);
    try{if(canvas.hasPointerCapture(event.pointerId))canvas.releasePointerCapture(event.pointerId);}catch{}
  };
  canvas.addEventListener("pointerup",finishPointer,{passive:false});
  canvas.addEventListener("pointercancel",finishPointer,{passive:false});
  canvas.addEventListener("lostpointercapture",()=>{if(current)finish(true);});
  toggle.addEventListener("click",()=>setEnabled(!active));
  clearButton.addEventListener("click",()=>{
    strokes=[];current=null;persist();render();onToast("نقاشی‌های این نماد پاک شدند");
  });
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&active)setEnabled(false);});
  const resize=()=>render();
  if(typeof ResizeObserver!=="undefined"){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(surface);}
  window.addEventListener("resize",resize,{passive:true});
  if(window.visualViewport)window.visualViewport.addEventListener("resize",resize,{passive:true});
  function setContext(next={}){finish(true);scope={...next};load();}
  load();
  return {setContext,resize,setEnabled,clear:()=>{strokes=[];persist();render();},getStrokes:()=>strokes.map(s=>({...s,points:s.points.map(p=>({...p}))})),destroy(){finish(true);resizeObserver?.disconnect();window.removeEventListener("resize",resize);canvas.remove();}};
}
