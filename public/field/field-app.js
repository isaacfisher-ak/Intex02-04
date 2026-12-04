/*
 * Offline field-entry controller.
 * Browser storage is the first write path; syncing creates database records later.
 */
const STORAGE_KEY='srca-field-entries-v3';
// Local storage helpers keep corrupted or unavailable JSON from breaking page startup.
const $=s=>document.querySelector(s),readEntries=()=>{try{return JSON.parse(localStorage.getItem(STORAGE_KEY))||[]}catch{return[]}},writeEntries=rows=>localStorage.setItem(STORAGE_KEY,JSON.stringify(rows));
let selectedPhotos=[];let gpsFix=null;
$('#login-view').classList.add('hidden');$('#form-view').classList.remove('hidden');
captureGPS();renderRecent();

// Generate the YYYY-MM-DD value using local phone time, not UTC's potentially different date.
function localDate(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10)}$('#entry-date').value=localDate();
// Capture a high-accuracy GPS fix and display accuracy for field-team verification.
async function captureGPS(){const status=$('#location-status'),lat=$('#field-form [name=latitude]'),lon=$('#field-form [name=longitude]');status.classList.remove('error');status.innerHTML='<span class="location-pin">⌖</span><span>Getting your location…</span>';if(!navigator.geolocation){gpsFix=null;status.classList.add('error');status.innerHTML='<span class="location-pin">!</span><span>Location is not available on this device.</span>';return}navigator.geolocation.getCurrentPosition(pos=>{gpsFix={latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracy:pos.coords.accuracy};lat.value=gpsFix.latitude;lon.value=gpsFix.longitude;status.classList.remove('error');status.innerHTML=`<span class="location-pin">⌖</span><span>${gpsFix.latitude.toFixed(5)}, ${gpsFix.longitude.toFixed(5)} <small>±${Math.round(gpsFix.accuracy)} m</small></span>`},err=>{gpsFix=null;lat.value='';lon.value='';status.classList.add('error');status.innerHTML=`<span class="location-pin">!</span><span>${err.code===1?'Allow location access to continue.':'Could not get location. Try again.'}</span>`},{enableHighAccuracy:true,timeout:12000,maximumAge:60000})}
const PROJECTS_CACHE_KEY='srca-field-projects',PILLARS_CACHE_KEY='srca-field-pillars';
// Merge cached and server-provided options while preserving the user's selection.
function fillPillarOptions(rows=[]){const select=$('#pillar'),selected=select.value,existing=[...select.options].slice(1).map(option=>option.value),names=[...new Set([...existing,...rows].map(item=>typeof item==='string'?item:item?.name).filter(Boolean))];select.innerHTML='<option value="">Choose a pillar</option>'+names.map(name=>`<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('');if(names.includes(selected))select.value=selected}
// Cache project data for offline use, then refresh it whenever the device is online.
async function loadProjects(){const select=$('#project');let saved=[],savedPillars=[];try{saved=JSON.parse(localStorage.getItem(PROJECTS_CACHE_KEY)||'[]')}catch{}try{savedPillars=JSON.parse(localStorage.getItem(PILLARS_CACHE_KEY)||'[]')}catch{};const fill=rows=>{select.innerHTML='<option value="">Choose a project</option>'+rows.map(project=>`<option value="${escapeHTML(project.name)}" data-pillar="${escapeHTML(project.pillar)}">${escapeHTML(project.name)}</option>`).join('')+'<option value="__new__">＋ New project</option>'};fillPillarOptions([...savedPillars,...saved.map(project=>project.pillar)]);fill(saved);if(navigator.onLine)try{const response=await fetch('/field/api/projects');if(response.ok){const data=await response.json(),projects=Array.isArray(data.projects)?data.projects:[],pillars=Array.isArray(data.pillars)?data.pillars:projects.map(project=>project.pillar);localStorage.setItem(PROJECTS_CACHE_KEY,JSON.stringify(projects));localStorage.setItem(PILLARS_CACHE_KEY,JSON.stringify(pillars));fillPillarOptions(pillars);fill(projects)}}catch{}}
loadProjects();
$('#location-button').onclick=captureGPS;
// Selecting an existing project supplies its pillar; selecting "new" makes both editable.
$('#project').addEventListener('change',e=>{const isNew=e.target.value==='__new__',pillarSelect=$('#pillar');$('#other-project-wrap').classList.toggle('hidden',!isNew);$('#other-project').required=isNew;pillarSelect.required=isNew;if(isNew||!e.target.value){pillarSelect.value='';return}const pillar=e.target.selectedOptions[0]?.dataset.pillar||'';if(pillar&&!Array.from(pillarSelect.options).some(option=>option.value===pillar)){const option=document.createElement('option');option.value=pillar;option.textContent=pillar;pillarSelect.appendChild(option)}pillarSelect.value=pillar});
// Entry type controls which metric fields are relevant and required.
function updateDynamicFields(){const type=$('#entry-type').value,card=$('#metrics-card'),metrics={ 'people-served':['people'],'business-metrics':['employees','hours','revenue']},needed=metrics[type]||[];card.classList.toggle('hidden',needed.length===0);document.querySelectorAll('.metric-field').forEach(el=>{const show=needed.includes(el.dataset.metric);el.classList.toggle('hidden',!show);el.querySelector('input').required=show});$('#metrics-title').textContent=type==='business-metrics'?'Business results':'People served';$('#metrics-hint').textContent=type==='business-metrics'?'Add the business measures for this period.':'Enter the number of people served.';updateConsent()}
$('#entry-type').addEventListener('change',updateDynamicFields);
// Photos or a story require an explicit consent confirmation before saving.
function consentNeeded(){return selectedPhotos.length>0||$('#entry-type').value==='story'}function updateConsent(){const needed=consentNeeded();$('#consent-panel').classList.toggle('hidden',!needed);$('#all-consent').required=needed;if(!needed)$('#all-consent').checked=false}
$('#field-form [name=photos]').addEventListener('change',async e=>{const files=[...e.target.files].slice(0,4);selectedPhotos=[];$('#photo-list').innerHTML='';for(const file of files){const compressed=await compressPhoto(file);if(!compressed)continue;selectedPhotos.push({name:file.name,data:compressed});const img=document.createElement('img');img.src=compressed;img.alt='Selected photo preview';$('#photo-list').appendChild(img)}if(e.target.files.length>4)$('#submit-message').textContent='Up to 4 photos are saved with one entry.';updateConsent()});
// Resize selected photos before encoding to reduce mobile storage and upload size.
function compressPhoto(file){return new Promise(resolve=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{const scale=Math.min(1,900/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);canvas.toBlob(blob=>{if(!blob){resolve(null);return}const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve(null);reader.readAsDataURL(blob)},'image/jpeg',.58)};img.onerror=()=>{URL.revokeObjectURL(url);resolve(null)};img.src=url})}
// Validate required field data and preserve the entry locally even when offline.
$('#field-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;if(!form.reportValidity())return;if(!gpsFix){$('#submit-message').textContent='Capture GPS before saving this entry.';$('#location-status').scrollIntoView({behavior:'smooth',block:'center'});return}if(consentNeeded()&&!$('#all-consent').checked){$('#submit-message').textContent='Confirm that everyone shown or featured has consented before saving.';return}
  const fd=new FormData(form),createProject=fd.get('project')==='__new__',project=createProject?String(fd.get('otherProject')).trim():fd.get('project'),type=fd.get('entryType'),metrics={};for(const key of ['people','employees','hours','revenue']){const val=fd.get(key);if(val!=='')metrics[key]=Number(val)}const row={id:crypto.randomUUID(),project,createProject,pillar:fd.get('pillar'),entryType:type,date:fd.get('date'),gps:gpsFix,metrics,photos:selectedPhotos,allConsentRecorded:consentNeeded()?$('#all-consent').checked:null,note:fd.get('note').trim(),updatedAt:new Date().toISOString(),synced:false};const entries=readEntries();entries.push(row);try{writeEntries(entries)}catch{ $('#submit-message').textContent='This phone is low on storage. Remove a photo and try again.';return}$('#submit-message').textContent='Saved on this phone. Sync when you are ready.';form.reset();document.getElementById('other-project').required=false;document.getElementById('pillar').required=false;document.getElementById('all-consent').required=false;document.getElementById('all-consent').checked=false;$('#entry-date').value=localDate();selectedPhotos=[];$('#photo-list').innerHTML='';gpsFix=null;$('#metrics-card').classList.add('hidden');$('#other-project-wrap').classList.add('hidden');$('#consent-panel').classList.add('hidden');captureGPS();renderRecent()});
// Sync only unsent entries in order and stop safely if the server rejects an item.
async function sendQueue(){const message=$('#sync-message'),emailInput=$('#sync-email');if(!navigator.onLine){message.textContent='You are offline. Entries remain saved on this device.';return}if(!emailInput.reportValidity())return;const entries=readEntries(),queue=entries.filter(x=>!x.synced);if(!queue.length){message.textContent='All entries are synced.';return}const email=emailInput.value.trim().toLowerCase();const button=$('#sync-button');button.disabled=true;message.textContent='Syncing entries…';for(const item of queue){try{const response=await fetch('/field/api/sync',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,entry:item})});const result=await response.json();if(!response.ok){message.textContent=result.error||'Sync failed.';break}item.synced=true;writeEntries(entries)}catch{message.textContent='Sync failed. Entries remain saved on this device.';break}}if(queue.every(item=>item.synced))message.textContent='Entries synced successfully.';button.disabled=false;renderRecent()}async function mergedEntries(){return readEntries()}
function escapeHTML(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// Escape server-independent display values and show sync status for recent entries.
async function renderRecent(){const host=$('#recent-entries'),rows=(await mergedEntries()).slice().reverse();if(!rows.length){host.innerHTML='<p class="empty-note">Your saved entries will appear here.</p>';return}host.innerHTML=rows.slice(0,12).map(r=>{const pillar=String(r.pillar||'').replaceAll('-',' '),kind=String(r.entryType||r.kind||'field entry').replaceAll('-',' ');return `<article class="recent-item"><span class="type-icon">${r.entryType==='business-metrics'?'↗':r.entryType==='story'?'“':'✓'}</span><span class="recent-copy"><strong>${escapeHTML(r.project||'Field entry')}</strong><small>${escapeHTML(pillar)}${pillar?' · ':''}${escapeHTML(kind)} · ${escapeHTML(r.date||'')}</small></span><span class="status-pill ${r.synced===false?'local':''}">${r.synced===false?'On phone':escapeHTML(r.status||'pending')}</span></article>`}).join('')}
document.querySelector('#sync-button').onclick=sendQueue;window.addEventListener('online',setConnection);window.addEventListener('offline',setConnection);function setConnection(){$('#connection-state').textContent=navigator.onLine?'Online · sync ready':'Offline · entries saved on device'}setConnection();if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/field/sw.js', { scope: '/field/' }).catch(()=>{}));




















