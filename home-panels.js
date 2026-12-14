export function mountHomePanels({chartEl}) {
  const menu=document.getElementById("home-panels-menu");
  const trigger=document.getElementById("home-panels-trigger");
  const popover=document.getElementById("home-panels-popover");
  const content=document.getElementById("home-panel-content");
  if(!menu||!trigger||!popover||!content)return {close(){}};

  const close=()=>{
    popover.hidden=true;
    trigger.setAttribute("aria-expanded","false");
  };
  const open=()=>{
    popover.hidden=false;
    trigger.setAttribute("aria-expanded","true");
  };

  trigger.addEventListener("click",event=>{
    event.stopPropagation();
    if(popover.hidden)open();else close();
  });

  menu.querySelectorAll("[data-panel-target]").forEach(button=>{
    button.addEventListener("click",event=>{
      event.stopPropagation();
      const target=button.dataset.panelTarget;
      const selected=content.querySelector('[data-panel="'+target+'"]');
      content.querySelectorAll("[data-panel]").forEach(panel=>{panel.hidden=panel!==selected;});
      content.querySelectorAll("[data-panel-target]").forEach(item=>{
        item.classList.toggle("active",item===button);
        item.setAttribute("aria-pressed",String(item===button));
      });
      content.querySelector(".home-panel-hint")?.remove();
    });
  });

  document.addEventListener("pointerdown",event=>{
    if(!menu.contains(event.target))close();
  },true);
  chartEl.addEventListener("pointerdown",close,{capture:true,passive:true});
  chartEl.addEventListener("touchstart",close,{capture:true,passive:true});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
  return {close,open};
}