"use strict";
// Start-up, moving on to a new day, recovery messages and offline support. Loaded last.

/* New day: an app left open overnight should not keep using yesterday's date. */
let knownToday=localDate();
function draftHasContent(){const d=state.drafts[draftKey()];return !!d&&(!!d.notes||Object.values(d.ex).flat().some(s=>s.w!==""||s.r!==""||s.done))}
function mealDraftIsEmpty(){const d=state.mealDraft;return !!d&&!d.id&&!d.items?.length&&!d.description&&!d.title&&!d.photo}
function goToToday(){date=localDate();selectedDay=weekday(date)}
function checkDate(){
  const today=localDate();
  if(today===knownToday)return;
  const previous=knownToday;
  knownToday=today;
  // Keep a part-finished workout on the day it was started.
  if(date===previous&&!draftHasContent())goToToday();
  if(foodDate===previous)foodDate=today;
  if(mealDraftIsEmpty())state.mealDraft.date=today;
  // Don't redraw over a half-typed food form.
  if(!(tab==="nutrition"&&(foodManualOpen||foodAiOpen)))render();
}
if(mealDraftIsEmpty())state.mealDraft.date=knownToday;
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkDate()});
window.addEventListener("pageshow",checkDate);
window.addEventListener("focus",checkDate);
setInterval(checkDate,30000);

/* Messages above the page */
let waitingWorker=null;
function renderNotices(){
  let html="";
  if(writesLocked||damagedCopies().length)html+='<div class="note" role="alert"><strong>Your saved log was damaged</strong><p style="margin-top:6px">'+
    (writesLocked?"There was no room to copy it, so saving is paused to protect the original. Download it, then restore a backup in Settings.":"The damaged original has been kept, and the last good copy was loaded if there was one. Check your History; if anything is missing, restore a backup in Settings.")+
    '</p><div class="food-actions"><button class="secondary" id="damagedDownload">Download damaged log</button><button class="secondary danger" id="damagedDismiss">Discard it</button></div></div>';
  if(waitingWorker)html+='<div class="note"><div class="flex"><strong>A new version is ready</strong><button class="secondary small-btn" id="updateApp">Update now</button></div></div>';
  document.querySelector("#notices").innerHTML=html;
}
document.addEventListener("click",ev=>{
  const b=ev.target.closest("button");
  if(!b)return;
  if(b.id==="goToday"){goToToday();renderWorkout()}
  else if(b.id==="updateApp")waitingWorker?.postMessage("update");
  else if(b.id==="damagedDownload"){
    const copies=damagedCopies();
    download("training-log-damaged-"+localDate()+".txt",copies.length?copies.map(k=>localStorage.getItem(k)).join("\n\n"):localStorage.getItem(key),"text/plain");
  }else if(b.id==="damagedDismiss"){
    if(!confirm("Permanently discard the damaged log? Only do this once you have checked your History."))return;
    damagedCopies().forEach(k=>localStorage.removeItem(k));
    writesLocked=false;
    persist();
    renderNotices();
  }
});

/* Offline support. Needs HTTPS (or localhost). */
if("serviceWorker" in navigator&&window.isSecureContext){
  const hadWorker=!!navigator.serviceWorker.controller;
  let reloading=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadWorker&&!reloading){reloading=true;location.reload()}});
  navigator.serviceWorker.register("sw.js").then(reg=>{
    const offer=()=>{if(reg.waiting&&navigator.serviceWorker.controller){waitingWorker=reg.waiting;renderNotices()}};
    offer();
    reg.addEventListener("updatefound",()=>reg.installing?.addEventListener("statechange",offer));
  }).catch(()=>{});
}
// Ask the browser not to clear this app's data automatically.
navigator.storage?.persist?.().catch(()=>{});

renderNotices();
const photosReady=initPhotos().then(()=>{if(tab==="nutrition"&&!foodManualOpen&&!foodAiOpen)renderNutrition()});
