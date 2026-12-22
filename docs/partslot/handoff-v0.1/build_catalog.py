from pathlib import Path
import csv, json, re, hashlib, html, urllib.parse
ROOT=Path(__file__).resolve().parent
CAT=ROOT/'catalog'; ASSET=ROOT/'assets'; SPEC=ROOT/'spec'
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def dump_csv(p, rows, fields=None):
    if fields is None: fields=list(rows[0])
    with p.open('w', encoding='utf-8', newline='') as f:
        w=csv.DictWriter(f,fieldnames=fields); w.writeheader(); w.writerows(rows)
def dump_json(p, o): p.write_text(json.dumps(o,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
def seed_key(kind,*v): return 'SEED-'+kind+'-'+slug('-'.join(v))
vehicles=[]
for line in (CAT/'vehicle_seed.txt').read_text().splitlines():
    make,p,models=line.split('|')
    for model in models.split(','):
        vehicles.append(dict(seed_id=seed_key('MF',make,model),make=make,model_family=model,priority=p,market_scope='US-first candidate; verify',catalog_status='research_required',is_publishable=False,
                             year_start=None,year_end=None,generation_count=None,external_id=None,
                             evidence_url=None,image_search_query=f'{make} {model} exact generation official licensed front three quarter photograph',
                             enrichment_query=f'{make} {model} US vehicle generation model year engine trim OEM parts catalog'))
systems=[]; parts=[]
risky={'BRK','STR','SUS','SAF','HYB','WHL','EXH'}
priority={'LUB','CLG','IGN','BRK','ELE','SUS','WHL','HVA','INT','FUE'}
attrs={
'ENG':'engine_code;production_date;material;measurements;mounting;part_number',
'TIM':'engine_code;timing_system;tooth_count;length;material;kit_contents',
'LUB':'fluid_spec;capacity;thread;seal;dimensions;viscosity_or_rating_if_applicable',
'CLG':'engine_code;dimensions;connection_diameter;pressure_rating;mount;voltage_if_electric',
'INT':'engine_code;diameters;connector;boost_config;mounting;material',
'FUE':'engine_code;fuel_type;pressure_rating;connector;mounting;flow_or_capacity_if_applicable',
'IGN':'engine_code;thread;reach;heat_range;voltage;connector;resistance_if_applicable',
'ELE':'voltage;amperage;connector_pin_count;connector_keying;mounting;programming_requirement',
'EXH':'engine_code;emissions_market;position;diameter;flange;approval_status;connector',
'TRA':'transmission_code;gear_count;drive_type;dimensions;spline_count;programming_requirement',
'DRV':'drive_type;axle_code;position;spline_count;length;flange;gear_ratio_if_applicable',
'BRK':'axle;side;brake_package;diameter_mm;thickness_mm;bolt_pattern;connector;position',
'STR':'drive_type;steering_type;side;length;thread;mounting;calibration_requirement',
'SUS':'axle;side;body;load_rating;dimensions;suspension_type;mounting',
'WHL':'diameter;width;bolt_pattern;center_bore;offset;load_rating;clearance;tire_spec_if_applicable',
'HVA':'powertrain;refrigerant_spec;voltage;connector;dimensions;mounting',
'BDY':'body_style;facelift;side;position;material;mounting;finish;market',
'LGT':'body_style;facelift;side;market;technology;connector;adaptive_type;module_inclusion',
'GLS':'body_style;side;position;dimensions;tint;heating;camera_sensor_provisions;connector',
'CAB':'body_style;trim;material;color;side;position;connector;airbag_compatibility',
'SAF':'market;position;option_code;connector;calibration_requirement;approval_status',
'HYB':'powertrain_code;voltage;capacity;connector;thermal_spec;service_restriction',
'TRK':'cab;bed_length;wheelbase;position;load_rating;mounting;vehicle_package',
'KIT':'component_scope;quantity;material;thread;dimensions;kit_contents'}
for line in (CAT/'part_seed.txt').read_text().splitlines():
    code,system,names=line.split('|')
    systems.append(dict(system_code=code,system_name=system,priority_hint='pilot candidate' if code in priority else 'expand after validation',attribute_candidates=attrs[code].split(';')))
    for name in names.split(','):
        name=name[0].upper()+name[1:]
        parts.append(dict(seed_id=seed_key('CT',code,name),system_code=code,system_name=system,component_type=name,priority_hint='pilot candidate' if code in priority else 'expand after validation',
                        risk_review='qualified safety/category review' if code in risky else 'normal category review',
                        attribute_candidates=attrs[code],catalog_status='research_required',is_publishable=False,
                        image_search_query=f'{name} automotive representative component licensed manufacturer catalog photo',
                        exact_mpn=None,vehicle_fitment_count=0))
assert len({x['seed_id'] for x in vehicles})==len(vehicles)
assert len({x['seed_id'] for x in parts})==len(parts)
dump_csv(CAT/'vehicles.csv',vehicles);dump_csv(CAT/'component_types.csv',parts);dump_json(CAT/'system_categories.json',systems)
road=[]
for line in (SPEC/'priority_seed.txt').read_text().splitlines():
    n,p,title,action,why,gate=line.split('|')
    road.append(dict(rank=int(n),priority=p,capability=title,implementation=action,rationale=why,success_gate=gate,status='proposed'))
assert [r['rank'] for r in road]==list(range(1,len(road)+1))
dump_csv(ROOT/'ranked_roadmap.csv',road)
dump_json(ROOT/'ranked_roadmap.json',road)
(ROOT/'RANKED_ROADMAP.md').write_text('# Ranked implementation ledger\n\nProposed strategic ranking (not market research scores). P0 = must before launch, P1 = first useful product, P2 = improve retention/operations, P3 = scale, P4 = later experiments. Re-rank after pilot evidence. Some foundational items run in parallel.\n\n'+'\n'.join(f"## {r['rank']}. {r['capability']} — {r['priority']}\n**Action:** {r['implementation']}\n\n**Why:** {r['rationale']}\n\n**Gate:** {r['success_gate']}\n" for r in road),encoding='utf-8')
# Staging-only photo sources. Each follows verified Commons file description and author/license.
photos=[
('Toyota','Camry','2018 Toyota Camry LE front 6.13.18.jpg','2018 Toyota Camry LE, front','Kevauto','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2018','US photo; representative only'),
('Toyota','RAV4','2019 Toyota RAV4 XLE AWD, front 12.31.19.jpg','2019 Toyota RAV4 XLE AWD, front','Kevauto','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2019','US photo; representative only'),
('Honda','Accord','2018 Honda Accord front 3.29.18.jpg','2018 Honda Accord, front','Kevauto','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2018','US photo; representative only'),
('Honda','Civic','2022 Honda Civic EX, front 10.29.21.jpg','2022 Honda Civic EX, front','Kevauto','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2022','Verify market and depicted details'),
('Honda','CR-V','2017 Honda CR-V front 4.11.18.jpg','2017 Honda CR-V, front','Kevauto','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2017','US photo; representative only'),
('Ford','F-150','2019 Ford F150, Front Left, 10-17-2020.jpg','2019 Ford F-150, front left','SsmIntrigue','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2019','Canada photo; US-market conformity unverified'),
('Chevrolet','Silverado 1500','2011 Chevrolet Silverado 1500 LT, Front Right, 05-30-2021.jpg','2011 Chevrolet Silverado 1500 LT, front right','SsmIntrigue','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','2011','Canada photo; US-market conformity unverified'),
('BMW','3 Series','BMW F30 LCI 320i Luxury Mineral Grey (1).jpg','BMW F30 LCI 320i Luxury sedan','Damian B Oh','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/','','Market and model year not asserted'),
]
partphotos=[
('BRK','Brake rotor','RotorParts.jpg','Brake disc rotor and hub example','MZhil','CC BY-SA 4.0','https://creativecommons.org/licenses/by-sa/4.0/'),
('ELE','Alternator','Alternator.jpg','Example automotive alternator; not an exact SKU','Angelsharum','CC BY-SA 3.0','https://creativecommons.org/licenses/by-sa/3.0/'),
('BRK','Brake caliper','Upgraded-Disk-brake.JPG','Installed upgraded disc brake example on Peugeot 106; not a standalone SKU','Luc106','Public domain dedication per source page','https://commons.wikimedia.org/wiki/File:Upgraded-Disk-brake.JPG'),
]
assetrows=[]
for make,model,fn,dep,by,lic,licurl,year,note in photos:
    assetrows.append(dict(entity_type='vehicle_family',entity_seed_id=seed_key('MF',make,model),depiction=dep,pictured_year=year,market_note=note,creator=by,license=lic,license_url=licurl,source_filename=fn,scope='family_reference'))
for system,name,fn,dep,by,lic,licurl in partphotos:
    assetrows.append(dict(entity_type='component_type',entity_seed_id=seed_key('CT',system,name),depiction=dep,pictured_year='',market_note='Representative assembly; not compatibility evidence',creator=by,license=lic,license_url=licurl,source_filename=fn,scope='category_reference'))
ids={v['seed_id'] for v in vehicles}|{p['seed_id'] for p in parts}
for i,a in enumerate(assetrows,1):
    assert a['entity_seed_id'] in ids
    filename=a['source_filename'].replace(' ','_')
    page='https://commons.wikimedia.org/wiki/File:'+urllib.parse.quote(filename,safe='()')
    preview='https://commons.wikimedia.org/wiki/Special:FilePath/'+urllib.parse.quote(filename,safe='()')+'?width=800'
    a.update(asset_seed_id=f'SEED-AS-{i:03d}',source_page=page,preview_url=preview,local_storage_uri=None,
             attribution_text=f"{a['depiction']} — {a['creator']}, {a['license']} (Wikimedia Commons).",
             alt_text=a['depiction'],rights_review_status='source license identified; recheck before publish',
             subject_review_status='representative only; validate exact scope',checked_at='2026-12-21',
             bytes_downloaded=False,publishable=False)
dump_csv(ASSET/'image_manifest.csv',assetrows);dump_json(ASSET/'image_manifest.json',assetrows)
# Add per-entity list of referenced assets; all other rows remain photo search candidates.
for rows in (vehicles,parts):
    for r in rows:
        r['reference_asset_ids']=[a['asset_seed_id'] for a in assetrows if a['entity_seed_id']==r['seed_id']]
for filename,rows in [('vehicles.csv',vehicles),('component_types.csv',parts)]:
    dump_csv(CAT/filename,[dict(r,reference_asset_ids=';'.join(r['reference_asset_ids'])) for r in rows])
dump_json(CAT/'catalog_bundle.json',dict(schema_version='0.1',status='staging_only',market_scope='US-first candidate; verify',vehicles=vehicles,systems=systems,component_types=parts,fitment_assertions=[],exact_parts=[],supplier_offers=[],image_refs=assetrows))
# Empty import specifications, deliberately no invented exact SKU, fitment or stock.
templates={
'vehicle_config_template.csv':'configuration_id,model_family_id,market,model_year,generation,provider_namespace,provider_config_id,body_style,trim,engine_code,powertrain,transmission_code,drive_type,production_start,production_end,emissions_region,qualifiers_json,source_ref,checked_at,review_status',
'exact_part_template.csv':'part_id,component_type_id,manufacturer,brand,mpn,gtin,description,attributes_json,unit_quantity,condition_scope,source_ref,checked_at,review_status',
'fitment_template.csv':'fitment_id,part_id,configuration_id,market,position,required_qualifiers_json,excluded_qualifiers_json,production_start,production_end,modification_assumptions,source_ref,evidence_scope,checked_at,review_status',
'supplier_offer_template.csv':'offer_id,supplier_id,supplier_name,part_id,seller_sku,condition,quantity,stock_status,currency,price,shipping_cost,core_deposit,availability_checked_at,valid_until,eta,return_policy_url,warranty_policy_url,offer_url,permission_ref,source_ref,review_status',
'supplier_registry_template.csv':'supplier_id,display_name,legal_name,website,partner_contact,market,category_scope,source_type,access_method,terms_url,rights_internal,rights_display,rights_cache,rights_redistribute,permission_status,terms_checked_at,feed_cadence,price_type,return_policy_url,warranty_policy_url,review_status',
'service_event_template.csv':'event_id,private_vehicle_ref,tenant_id,actor_role,event_kind,occurred_at,recorded_at,mileage_value,mileage_unit,part_ref,position,work_order_ref,outcome,evidence_ref,visibility,revision_of,review_status',
'source_template.csv':'source_ref,authority,source_url,external_id,external_version,retrieved_at,permission_status,license,permitted_use,checked_by,review_status,source_hash',
'symptom_template.csv':'symptom_id,configuration_scope,component_type_id,symptom,conditions,possible_cause,evidence_ref,evidence_level,diagnostic_question,urgency_guidance,reviewed_by,reviewed_at,review_status'}
for fn,head in templates.items(): (CAT/fn).write_text(head+'\n',encoding='utf-8')
# Portable gallery: original file pages linked; preview URL is generated from known Wikimedia filenames, not tested.
esc=html.escape
html_cards=[]
for a in assetrows:
    html_cards.append(f'''<article><a href="{esc(a['source_page'],quote=True)}"><img loading="lazy" width="800" height="500" src="{esc(a['preview_url'],quote=True)}" alt="{esc(a['alt_text'],quote=True)}"></a><div class="body"><h2>{esc(a['depiction'])}</h2><p>{esc(a['market_note'])}</p><p class="meta">{esc(a['creator'])} · <a href="{esc(a['license_url'],quote=True)}">{esc(a['license'])}</a> · <a href="{esc(a['source_page'],quote=True)}">Original file / rights</a></p><p class="id">{esc(a['entity_seed_id'])}</p></div></article>''')
(ASSET/'reference_gallery.html').write_text('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Automotive source photo gallery</title><style>
*{box-sizing:border-box}body{margin:0;background:#f0f2f4;color:#14212b;font:16px/1.5 system-ui,sans-serif}header,main{max-width:1200px;margin:auto;padding:24px}header{border-bottom:1px solid #bac5cd}h1{font-size:clamp(26px,4vw,42px);margin:4px 0}header p{max-width:850px;color:#45535d}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}article{background:white;border:1px solid #c9d1d7;border-radius:8px;overflow:hidden}img{width:100%;height:auto;aspect-ratio:8/5;object-fit:contain;background:#dbe0e4;display:block}a{color:#12628b}.body{padding:14px}h2{font-size:18px;line-height:1.3;margin:0 0 7px}.meta,.id{font-size:12px;color:#56636e;overflow-wrap:anywhere}p{margin:8px 0}</style></head><body><header><h1>Reference image atlas</h1><p>Selected real reference photographs from Wikimedia Commons. Online preview only; click any image or source link to view its original file and licensing. Images illustrate specifically pictured vehicles or generic parts, not verified fitment. If unavailable, use the source page and asset manifest. Production upload requires checking the live license, subject, and attribution; no image files are downloaded in this package.</p></header><main>'''+''.join(html_cards)+'''</main></body></html>''',encoding='utf-8')
counts=dict(vehicle_families=len(vehicles),makes=len({x['make'] for x in vehicles}),component_types=len(parts),systems=len(systems),image_source_references=len(assetrows),priorities=len(road),fitment_assertions=0,offers=0,asset_bytes=0)
dump_json(ROOT/'counts.json',counts); print(json.dumps(counts,indent=2))
