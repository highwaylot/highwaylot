const $=id=>document.getElementById(id);
const years=$('year'); for(let y=2026;y>=2016;y--){let o=document.createElement('option');o.value=y;o.textContent=y;years.append(o)}
let savedYear;try {savedYear=localStorage.getItem('partslot-year')}catch{}
let activeYear=Number(savedYear)||2026;if(activeYear<2016||activeYear>2026)activeYear=2026;years.value=activeYear;
let selectedPart=null,activeFilter='All';
const systems=[
{name:'Brakes',parts:['Brake pads']},
{name:'Steering',parts:['Outer tie rod end']},
{name:'Suspension',parts:['Ball joint','Control arm bushing','Sway bar end link','Strut mount & bearing']},
{name:'Axles & drivetrain',signal:true,parts:['CV axle & joint']}
];
const details={'Brake pads':'Friction components in the braking system. Confirm the axle, brake package and manufacturer fitment prior to purchase.','Outer tie rod end':'A component of the steering linkage. Confirm the exact vehicle configuration and side before sourcing.','Ball joint':'A suspension joint. Upper and lower components may differ by vehicle configuration.','Control arm bushing':'A suspension mounting component. Verify position and exact assembly compatibility.','Sway bar end link':'A suspension linkage component. Confirm front or rear position and vehicle configuration.','Strut mount & bearing':'An upper mounting component for compatible suspension designs. Verify whether your configuration uses this part.','CV axle & joint':'A drivetrain component used in applicable driven-wheel configurations. Confirm drivetrain type, axle position and engine before sourcing.'};
const symptoms=[
['Clunking noise when turning',['Ball joint','Outer tie rod end','CV axle & joint']],
['Clicking noise when turning',['CV axle & joint']],
['Clunk or rattle over bumps',['Sway bar end link','Ball joint','Control arm bushing','Strut mount & bearing']],
['Humming noise that gets louder with speed',['CV axle & joint']],
['Squealing or grinding when braking',['Brake pads']],
['Steering wanders or feels loose',['Outer tie rod end','Ball joint']]
];
const retailers=[
['RockAuto','Online','Catalog','https://www.rockauto.com/','RA'],
['Advance Auto Parts','Parts store','Store website','https://shop.advanceautoparts.com/','AA'],
['AutoZone','Parts store','Store website','https://www.autozone.com/','AZ'],
["O’Reilly Auto Parts",'Parts store','Store website','https://www.oreillyauto.com/','OR'],
['NAPA Auto Parts','Parts store','Store website','https://www.napaonline.com/','NA'],
['1A Auto','Online','Store website','https://www.1aauto.com/','1A'],
['Amazon','Marketplace','Marketplace website','https://www.amazon.com/','AM'],
['eBay Motors','Marketplace','Marketplace website','https://www.ebay.com/motors','EB'],
['Car-Part.com','Used / salvage','Salvage directory','https://www.car-part.com/','CP'],
['Ford Parts','Genuine OEM','OEM catalog','https://parts.ford.com/','FP']
];
function activeText(){return activeYear+' Ford F-150'}
function sync(){ $('activeVehicle').textContent=activeText();$('savedVehicle').textContent=activeText();$('sourceContext').textContent=(selectedPart?selectedPart+' · ':'Retailer directory for ')+activeText();years.value=activeYear;try{localStorage.setItem('partslot-year',activeYear)}catch{}}
function route(){const page=location.hash.slice(1)||'home'; const isHome=page==='home';$('home-view').hidden=!isHome;$('vehicle-view').hidden=isHome;document.querySelectorAll('.nav nav a').forEach(a=>a.classList.toggle('active',a.id===(isHome?'nav-home':page==='sources'?'nav-sources':'nav-vehicle')));let tab=page==='vehicle'||isHome?'overview':page;document.querySelectorAll('.subnav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));requestAnimationFrame(()=>{if(isHome||tab==='overview'){window.scrollTo({top:0,behavior:'instant'});return}let panel=$(tab+'-panel');if(panel){panel.scrollIntoView({behavior:'smooth',block:'start'});panel.classList.remove('focus-panel');void panel.offsetWidth;panel.classList.add('focus-panel')}})}
function navigate(hash){if(location.hash==='#'+hash)route();else location.hash=hash}
window.addEventListener('hashchange',route);
$('vehicleForm').addEventListener('submit',e=>{e.preventDefault();activeYear=Number(years.value);selectedPart=null;sync();navigate('vehicle')});
document.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{activeYear=Number(years.value);selectedPart=null;sync();navigate(b.dataset.route)});
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>navigate(b.dataset.tab==='overview'?'vehicle':b.dataset.tab));
$('changeVehicle').onclick=()=>{navigate('home');setTimeout(()=>years.focus(),180)};
$('garageOpen').onclick=()=>$('garageDialog').showModal();
$('garageChange').onclick=()=>{$('garageDialog').close();navigate('home');setTimeout(()=>years.focus(),180)};
$('garageExplore').onclick=()=>{$('garageDialog').close();navigate('vehicle')};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
[[2016,128],[2017,73],[2018,83],[2019,63],[2020,47]].forEach(([year,count])=>{let row=document.createElement('div');row.className='bar-row';row.innerHTML='<span>'+year+'</span><div class="bar-track"><div class="bar-fill" style="width:'+count/128*100+'%"></div></div><span class="bar-count">'+count+'</span>';$('chart').append(row)});
function openPart(part){selectedPart=part; const sys=systems.find(s=>s.parts.includes(part));$('partSystem').textContent=sys.name.toUpperCase();$('partTitle').textContent=part;$('partDescription').textContent=details[part];$('partFit').textContent='For your '+activeText()+', confirm the exact configuration and part number with the retailer before purchasing.';sync();$('partDialog').showModal()}
function renderSystems(query=''){const grid=$('systemGrid');grid.innerHTML='';let count=0;systems.forEach(s=>{const parts=s.parts.filter(p=>(p+' '+s.name).toLowerCase().includes(query.toLowerCase()));if(!parts.length)return;count+=parts.length;const box=document.createElement('div');box.className='system-box';const heading=document.createElement('div');heading.className='system-label';heading.textContent=s.name;if(s.signal){const signal=document.createElement('span');signal.className='signal';signal.textContent='REPORTED';heading.append(signal)}box.append(heading);parts.forEach(p=>{const b=document.createElement('button');b.className='part-btn';b.innerHTML='<span></span><span aria-hidden="true">+</span>';b.firstChild.textContent=p;b.onclick=()=>openPart(p);box.append(b)});grid.append(box)});if(!count)grid.innerHTML='<p class="empty">No matching components in this sample.</p>';document.querySelector('#systems-panel .muted').textContent=count+' part'+(count===1?'':'s')}
$('partSearch').oninput=e=>renderSystems(e.target.value);renderSystems();
symptoms.forEach(([name,parts])=>{const b=document.createElement('button');b.className='symptom-btn';b.textContent=name;b.onclick=()=>{document.querySelectorAll('.symptom-btn').forEach(q=>q.classList.toggle('active',q===b));const result=$('symptomResult');result.hidden=false;result.innerHTML='<h3>Related components to investigate</h3><p>This is a starting point, not a confirmed cause. Other systems may be involved.</p><div class="related-list"></div>';parts.forEach(p=>{let q=document.createElement('button');q.textContent=p;q.onclick=()=>openPart(p);result.querySelector('.related-list').append(q)})};$('symptomGrid').append(b)});
function renderRetailers(){const grid=$('retailerGrid');grid.innerHTML='';retailers.filter(r=>activeFilter==='All'||r[1]===activeFilter).forEach(([name,channel,type,url,mark])=>{let row=document.createElement('div');row.className='retailer-row';let n=document.createElement('div');n.className='retailer-name';let log=document.createElement('span');log.className='retailer-mark';log.textContent=mark;n.append(log,document.createTextNode(name));let c=document.createElement('span');c.className='channel';c.textContent=channel;let t=document.createElement('span');t.className='linktype';t.textContent=type;let a=document.createElement('a');a.className='retailer-link';a.textContent='Visit retailer';a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Visit '+name+' (opens in new tab)');row.append(n,c,t,a);grid.append(row)})}
['All','Genuine OEM','Online','Parts store','Marketplace','Used / salvage'].forEach(f=>{const b=document.createElement('button');b.textContent=f;b.className=f==='All'?'active':'';b.onclick=()=>{activeFilter=f;document.querySelectorAll('#retailerFilters button').forEach(q=>q.classList.toggle('active',q===b));renderRetailers()};$('retailerFilters').append(b)});renderRetailers();
$('findPartSources').onclick=()=>{$('partDialog').close();sync();navigate('sources')};
sync();route();
