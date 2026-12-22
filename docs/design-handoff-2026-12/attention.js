/* Optional first-party UX study adapter. No webcam, coordinates, cookies, network or persistence.
   Call createAttentionStudy only for a disclosed, opt-in study. Export requires explicit action. */
(function(root){
  'use strict';
  const pages=new Set(['home','value','wiki','parts','garage','mechanic','specimen']);
  const areas=new Set(['headline','vehicle-selector','year','make','model','primary-cta','value-module','wiki-module','parts-module','vehicle-context','result','fitment','offer','source','garage','estimate','error','navigation','secondary-cta']);
  const events=new Set(['area_visible','area_action','selector_start','selector_complete','vehicle_submit','route_select','task_complete','validation_error','reset']);
  const products=new Set(['value','wiki','parts','garage','mechanic','none']);
  function createAttentionStudy({onUpdate=()=>{},clock=()=>performance.now(),maxEvents=300}={}){
    let enabled=false,records=[],started=0;
    function start(){if(enabled)return;records=[];started=clock();enabled=true;onUpdate(snapshot())}
    function stop(){enabled=false;onUpdate(snapshot())}
    function clear(){records=[];started=clock();onUpdate(snapshot())}
    function record(event,{page='home',area='navigation',product='none'}={}){
      if(!enabled||!events.has(event)||!pages.has(page)||!areas.has(area)||!products.has(product)||records.length>=maxEvents)return false;
      // Event timestamp is relative to study start. Never accept free text, field values, VIN, identifiers, URLs or coordinates.
      records.push({event,page,area,product,elapsed_ms:Math.round(Math.max(0,clock()-started))});
      onUpdate(snapshot());return true;
    }
    function snapshot(){return{schema:'highwaylot-ux-study/1',enabled,event_count:records.length,events:records.map(x=>({...x})),note:'Interaction events, not eye-gaze measurements. No personal data fields; consent still required.'}}
    return Object.freeze({start,stop,clear,record,snapshot});
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={createAttentionStudy};
  else root.HighwayLotAttention={createAttentionStudy};
})(typeof window!=='undefined'?window:globalThis);
