/* Keep modal keyboard and accessibility focus within the visible dialog. */
(()=>{'use strict';
const saved=new Map(),triggers=new WeakMap();let current=null;
/* The last focused element and each dialog's trigger are held weakly. Held strongly, the close button of a closed sheet
   kept that sheet alive, its trigger kept the sheet before it, and so on: every sheet ever opened stayed in memory.
   A trigger that is gone is already ignored below (isConnected, then its id), so nothing else changes. */
const weak=e=>!e?null:typeof WeakRef==='function'?new WeakRef(e):{deref:()=>e};
let lastRef=weak(document.activeElement),lastId=document.activeElement?.id;
const setLast=e=>{lastRef=weak(e);lastId=e?.id};
const trigger=()=>{const e=lastRef?.deref();return{element:weak(e),id:e?e.id:lastId}};
const origElement=o=>{const e=o?.element?.deref();return e?.isConnected?e:o?.id?document.getElementById(o.id):null};
const visible=e=>e.isConnected&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
const items=dialog=>[...dialog.querySelectorAll('button,[href],input,select,textarea,[tabindex]')].filter(e=>visible(e)&&!e.disabled&&e.tabIndex>=0&&!e.closest('[inert]'));
// Release only locks acquired here; never reapply another component's old lock.
function restore(){for(const[e,v]of saved){if(!v.inert)e.inert=false;if(v.hidden!=='true'){if(v.hidden===null)e.removeAttribute('aria-hidden');else e.setAttribute('aria-hidden',v.hidden)}}saved.clear()}
function sync(){const dialogs=[...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(visible),next=dialogs.at(-1)||null;if(next===current){if(next&&(!next.contains(document.activeElement)||!visible(document.activeElement)||document.activeElement.closest('[inert]')))requestAnimationFrame(()=>{if(current===next&&(!next.contains(document.activeElement)||!visible(document.activeElement)||document.activeElement.closest('[inert]')))(items(next)[0]||next).focus({preventScroll:true})});return;}const previous=current;restore();current=next;
if(next){if(!triggers.has(next))triggers.set(next,trigger());let branch=next;while(branch&&branch!==document.body){for(const sibling of branch.parentElement.children){if(sibling===branch||sibling.matches('script,style,link,.sheet-overlay')||sibling.contains(next))continue;saved.set(sibling,{inert:sibling.inert,hidden:sibling.getAttribute('aria-hidden')});sibling.inert=true;sibling.setAttribute('aria-hidden','true')}branch=branch.parentElement}
requestAnimationFrame(()=>{if(current!==next||next.contains(document.activeElement))return;const origin=previous&&!previous.isConnected?triggers.get(previous):null,back=origElement(origin);(back&&next.contains(back)?back:items(next)[0]||next).focus({preventScroll:true})});
}else if(previous){const origin=triggers.get(previous);requestAnimationFrame(()=>{if(current)return;const back=origElement(origin);if(back&&visible(back)&&!back.closest('[inert]'))back.focus({preventScroll:true})})}}
document.addEventListener('focusin',event=>{const owner=event.target.closest('[role=dialog][aria-modal=true]');if(owner&&owner!==current){if(!triggers.has(owner))triggers.set(owner,trigger());setLast(event.target);return}if(!current){setLast(event.target);return}if(!current.contains(event.target)){(items(current)[0]||current).focus({preventScroll:true});return}setLast(event.target)});
document.addEventListener('keydown',event=>{if(!current||event.defaultPrevented)return;if(event.key==='Escape'&&current.classList.contains('feature-sheet')){event.preventDefault();closeFeatureSheet();return}if(event.key!=='Tab')return;const focusable=items(current);if(!focusable.length){event.preventDefault();return}const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&(document.activeElement===first||!current.contains(document.activeElement))){event.preventDefault();last.focus()}else if(!event.shiftKey&&(document.activeElement===last||!current.contains(document.activeElement))){event.preventDefault();first.focus()}});
new MutationObserver(sync).observe(document.body,{childList:true,subtree:true});sync();
})();
