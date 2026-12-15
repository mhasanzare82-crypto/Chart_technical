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
    event.preventDefault();
    event.stopPropagation();
    popover.hidden?open():close();
  });

  // Delegate selection so every panel icon remains functional after UI changes.
  menu.addEventListener("click",event=>{
    const button=event.target.closest("[data-panel-target]");
    if(!button||!menu.contains(button))return;
    event.preventDefault();
    event.stopPropagation();
    const target=button.dataset.panelTarget;
    const selected=[...content.querySelectorAll(".home-panel-card[data-panel]")]
      .find(panel=>panel.dataset.panel===target);
    if(!selected)return;
    content.querySelectorAll(".home-panel-card[data-panel]").forEach(panel=>{
      panel.hidden=panel!==selected;
    });
    menu.querySelectorAll("[data-panel-target]").forEach(item=>{
      const active=item===button;
      item.classList.toggle("active",active);
      item.setAttribute("aria-pressed",String(active));
    });
    content.querySelector(".home-panel-hint")?.remove();
  });

  document.addEventListener("pointerdown",event=>{
    if(!menu.contains(event.target))close();
  },true);
  chartEl?.addEventListener("pointerdown",close,{capture:true,passive:true});
  document.addEventListener("keydown",event=>{if(event.key==="Escape")close();});
  return {close,open};
}
