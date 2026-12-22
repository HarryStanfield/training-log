"use strict";
// Loads and saves the log. Workouts and meals live in localStorage under the original key;
// meal photos live in IndexedDB so they cannot use up the space workouts need.
// In memory (and in exported backups) photos stay inline, exactly as in the original format.
const key="harry-training-log-v1",snapshotKey=key+"-snapshot",damagedPrefix=key+"-damaged-";
const initial=()=>({workouts:[],tests:[],drafts:{},baseline:3,meals:[],mealDraft:null});
let storageOK=true,writesLocked=false;

function parseLog(raw){
  try{
    const s=JSON.parse(raw);
    if(!s||!Array.isArray(s.workouts)||!Array.isArray(s.tests)||!s.drafts||typeof s.drafts!=="object")return null;
    if(!Array.isArray(s.meals))s.meals=[];
    if(!s.mealDraft)s.mealDraft=null;
    if(!Number.isInteger(s.baseline))s.baseline=initial().baseline;
    return s;
  }catch(e){return null}
}

function loadState(){
  let raw;
  try{raw=localStorage.getItem(key)}catch(e){storageOK=false;return initial()}
  if(raw===null)return initial();
  const saved=parseLog(raw);
  if(saved)return saved;
  // The log is unreadable. Set the original aside before anything can overwrite it.
  // If there is no room for a copy, block saving so the original stays where it is.
  try{localStorage.setItem(damagedPrefix+Date.now(),raw)}catch(e){writesLocked=true}
  const recovered=parseLog(localStorage.getItem(snapshotKey))||initial();
  if(!writesLocked){try{localStorage.setItem(key,JSON.stringify(recovered))}catch(e){writesLocked=true}}
  return recovered;
}
let state=loadState();

function damagedCopies(){try{return Object.keys(localStorage).filter(k=>k.startsWith(damagedPrefix)).sort()}catch(e){return []}}

function persist(){
  if(writesLocked){storageOK=false;notify("Not saved. Your damaged log needs attention first – see the message at the top.");return false}
  try{localStorage.setItem(key,JSON.stringify(packState()));storageOK=true;return true}
  catch(e){storageOK=false;notify("Not saved: storage is full or unavailable. Export a backup before closing the app.");return false}
}

// Make a change and save it, undoing the change if it could not be saved.
// The change must replace arrays rather than modify them in place.
function commit(change){
  const before={...state};
  change();
  if(persist())return true;
  state=before;
  return false;
}

/* Meal photos */
const photoRef="idb:",photoIds=new Map(); // photo data -> id, only once safely stored
const isPhotoRef=p=>typeof p==="string"&&p.startsWith(photoRef);
const photoHolders=s=>[...s.meals,s.mealDraft].filter(h=>h&&h.photo);

function packPhotos(h){return h&&photoIds.has(h.photo)?{...h,photo:photoRef+photoIds.get(h.photo)}:h}
function packState(){return {...state,meals:state.meals.map(packPhotos),mealDraft:packPhotos(state.mealDraft)}}

function photoDB(mode,work){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open(key+"-photos",1);
    open.onupgradeneeded=()=>open.result.createObjectStore("photos",{keyPath:"id"});
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result;
      try{
        const tx=db.transaction("photos",mode),request=work(tx.objectStore("photos"));
        tx.oncomplete=()=>{db.close();resolve(request?.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      }catch(e){db.close();reject(e)}
    };
  });
}

// Photos that cannot be stored here simply stay inline in the log, as in the original app.
async function savePhotos(holders){
  const added=[...new Set(holders.map(h=>h.photo))].filter(p=>p&&!isPhotoRef(p)&&!photoIds.has(p)).map(data=>({id:uuid(),data}));
  if(!added.length)return false;
  try{await photoDB("readwrite",store=>{added.forEach(p=>store.put(p))})}catch(e){return false}
  added.forEach(p=>photoIds.set(p.data,p.id));
  return true;
}

async function initPhotos(){
  try{
    const stored=await photoDB("readonly",store=>store.getAll()),byId=new Map(stored.map(p=>[p.id,p.data]));
    stored.forEach(p=>photoIds.set(p.data,p.id));
    for(const h of photoHolders(state))if(isPhotoRef(h.photo))h.photo=byId.get(h.photo.slice(photoRef.length))||h.photo;
    if(await savePhotos(photoHolders(state)))persist();
    if(!writesLocked&&!damagedCopies().length){
      const used=new Set(photoHolders(state).map(h=>photoIds.get(h.photo))),unused=stored.filter(p=>!used.has(p.id));
      if(unused.length)await photoDB("readwrite",store=>{unused.forEach(p=>store.delete(p.id))});
    }
  }catch(e){/* Photos are optional; the log itself still works. */}
  saveSnapshot();
}

// A last-known-good copy, refreshed each time the app opens successfully.
function saveSnapshot(){
  if(writesLocked||damagedCopies().length)return;
  try{const raw=localStorage.getItem(key);if(raw&&raw.length<1500000&&parseLog(raw))localStorage.setItem(snapshotKey,raw)}catch(e){}
}
