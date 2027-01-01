// Reinforce the native resource boundary on every document, including the two quick views.
(function(){
 'use strict';
 const html=document.documentElement, host=window.AndroidBridge;
 let ended=false;
 function inside(){
    if(ended)return false;
    try{
        const ms=Number(host.commandWindowMillis());
        if(Number.isFinite(ms)&&ms>0)return true;
    }catch{}
    ended=true;
    html.style.setProperty('display','none','important');
    try{document.getSelection()?.removeAllRanges()}catch{}
    return false
 }
 function paint(){
    if(document.hidden)html.style.setProperty('visibility','hidden','important');
    else if(inside())html.style.removeProperty('visibility')
 }
 for(const type of ['click','pointerdown','keydown','submit','beforeinput','contextmenu','selectstart','copy','cut','dragstart','paste']){
    window.addEventListener(type,event=>{
        if(document.hidden||!inside()){
            event.preventDefault();event.stopImmediatePropagation()
        }
    },true)
 }
 document.addEventListener('visibilitychange',paint,true);
 window.addEventListener('pageshow',paint,true);
 window.addEventListener('pagehide',()=>html.style.setProperty('visibility','hidden','important'),true);
 setInterval(()=>{if(!ended&&!document.hidden)inside()},750);
 paint()
})();
