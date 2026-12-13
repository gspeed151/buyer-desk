import csv, json, html, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from data import *

OUT = os.environ.get("APPRAISAL_OUT", "/mnt/project-files/appraisal-intel/").rstrip("/") + "/"
e = html.escape

def gens():
    out = []
    for (model, body, code, y0, y1, engines, trans, trims, status) in GENERATIONS:
        out.append(dict(make="Nissan", model=model, body=body, generation=code, year_from=y0, year_to=y1,
                        engines=[dict(code=c, desc=d) for c, d in engines], transmissions=trans, trims=trims,
                        status=status))
    return out

db = dict(
    schema_version="1.0", make="Nissan", built=RETRIEVED,
    notes="Seed database for pre-appraisal printouts. Not KBB data. Costs are rough and UNVERIFIED unless a source says otherwise. Recalls must still be checked by VIN.",
    sources={k: dict(title=t, url=u, retrieved=RETRIEVED) for k, (t, u) in SOURCES.items()},
    generations=gens(), issues=ISSUES,
    general_checklist=[dict(section=s, items=i) for s, i in GENERAL_CHECKLIST],
    walkaway_rules=WALKAWAY_RULES,
    market_snapshots=[dict(year=2005, model="Frontier", source="S13", retrieved=RETRIEVED,
        listings=31, sample=20, low=3995, high=13999, avg_of_sample=9531, avg_miles_of_sample=180001,
        kind="National dealer asking prices, all trims and drivetrains. Not KBB, not a buy price.")],
)
json.dump(db, open(OUT + "nissan_appraisal_db.json", "w"), indent=2)

with open(OUT + "nissan_issues.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["id", "make", "models", "year_from", "year_to", "powertrain", "component", "issue", "symptoms",
                "how_to_check", "cost_range", "severity", "ref_type", "ref_id", "sources", "status", "notes"])
    for i in ISSUES:
        w.writerow([i["id"], "Nissan", "; ".join(i["models"]), i["year_from"], i["year_to"], i["powertrain"],
                    i["component"], i["issue"], i["symptoms"], i["check"], i["cost"], i["severity"],
                    i["ref_type"], i["ref_id"], "; ".join(SOURCES[s][1] for s in i["sources"]), i["status"], i["notes"]])
with open(OUT + "nissan_generations.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["make", "model", "body", "generation", "year_from", "year_to", "engines", "transmissions", "trims", "status"])
    for g in gens():
        w.writerow(["Nissan", g["model"], g["body"], g["generation"], g["year_from"], g["year_to"],
                    "; ".join(f'{x["code"]} {x["desc"]}' for x in g["engines"]), "; ".join(g["transmissions"]),
                    "; ".join(g["trims"]), g["status"]])

CSS = """
*{box-sizing:border-box} body{font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a1a;margin:24px;line-height:1.35}
h1{font-size:22px;margin:0 0 4px} h2{font-size:16px;margin:20px 0 6px;border-bottom:2px solid #c3002f;padding-bottom:3px}
.muted{color:#666;font-size:12px} table{border-collapse:collapse;width:100%;font-size:12px;margin:6px 0}
th,td{border:1px solid #ccc;padding:4px 6px;text-align:left;vertical-align:top} th{background:#f2f2f2}
.RED{background:#fde2e2;color:#8a0010;font-weight:700} .AMBER{background:#fff1d6;color:#7a4b00;font-weight:700} .INFO{background:#e6f0fb;color:#0b4a8b;font-weight:700}
.tag{display:inline-block;padding:1px 6px;border-radius:3px;font-size:11px}
.verified{color:#0a6b2e}.partial{color:#7a4b00}.unverified{color:#8a0010}
.box{border:1px solid #999;padding:8px;border-radius:4px}
.hdr{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 12px;font-size:13px}
.hdr div b{display:block;font-size:10px;text-transform:uppercase;color:#666}
.chk li{list-style:none;margin:2px 0;font-size:12px} .chk li:before{content:"\\2610  ";font-size:14px}
.cols{columns:2;column-gap:24px} .cols section{break-inside:avoid}
@media print{body{margin:8mm;font-size:11px} table{font-size:10px} td,th{padding:2px 4px} h1{font-size:17px} .noprint{display:none} h2{margin-top:10px} a{color:inherit;text-decoration:none}}
"""

def src_links(ids):
    return ", ".join(f'<a href="{e(SOURCES[s][1])}">{s}</a>' for s in ids) or "none yet"

# ---------- Readable chart ----------
rows = []
models = []
for g in gens():
    if g["model"] not in models: models.append(g["model"])
parts = [f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>Nissan Appraisal Intel v1</title><style>{CSS}</style></head><body>",
         f"<h1>Nissan Appraisal Intel, v1</h1><div class='muted'>Built {RETRIEVED}. Practice mode. Not KBB data. Severity: "
         "<span class='tag RED'>RED</span> walk-away or price as a major repair, <span class='tag AMBER'>AMBER</span> price it in, "
         "<span class='tag INFO'>INFO</span> know it and check it. Status: <span class='verified'>verified</span>, "
         "<span class='partial'>partial</span>, <span class='unverified'>unverified</span>. Costs are UNVERIFIED shop ranges unless sourced.</div>"]
parts.append("<h2>Known issues by year range</h2><table><tr><th>ID</th><th>Years</th><th>Models</th><th>Powertrain</th><th>Component and issue</th><th>How to check</th><th>Cost</th><th>Sev</th><th>Recall / TSB / warranty</th><th>Status and sources</th></tr>")
for i in sorted(ISSUES, key=lambda x: (x["year_from"], x["models"][0])):
    parts.append(f"<tr><td>{i['id']}</td><td>{i['year_from']} to {i['year_to']}</td><td>{e(', '.join(i['models']))}</td><td>{e(i['powertrain'])}</td>"
                 f"<td><b>{e(i['component'])}</b><br>{e(i['issue'])}<br><i>{e(i['symptoms'])}</i></td><td>{e(i['check'])}</td><td>{e(i['cost'])}</td>"
                 f"<td class='{i['severity']}'>{i['severity']}</td><td>{e(i['ref_type'])}<br>{e(i['ref_id'])}</td>"
                 f"<td class='{i['status']}'>{i['status']}<br>{src_links(i['sources'])}</td></tr>")
parts.append("</table><h2>Model, generation, engine, trim map</h2><table><tr><th>Model</th><th>Gen</th><th>Years</th><th>Engines</th><th>Transmissions</th><th>Trims</th><th>Issues that touch it</th></tr>")
for g in gens():
    hits = [i["id"] for i in ISSUES if g["model"] in i["models"] and i["year_from"] <= g["year_to"] and i["year_to"] >= g["year_from"]]
    parts.append(f"<tr><td>{e(g['model'])}</td><td>{e(g['generation'])}</td><td>{g['year_from']} to {g['year_to']}</td>"
                 f"<td>{e('; '.join(x['code']+' '+x['desc'] for x in g['engines']))}</td><td>{e(', '.join(g['transmissions']))}</td>"
                 f"<td>{e(', '.join(g['trims']))}</td><td>{', '.join(hits) or 'none logged yet'}</td></tr>")
parts.append("</table><p class='muted'>Generation codes, year spans, engines, and trims are unverified seed data. Spot-check with vPIC GetModelsForMakeYear before relying on them.</p>")
parts.append("<h2>Market snapshot (public asking prices, not KBB)</h2><table><tr><th>Vehicle</th><th>Source</th><th>Listings</th><th>Range</th><th>Avg of sample</th><th>Avg miles</th><th>Retrieved</th></tr>")
for m in db["market_snapshots"]:
    parts.append(f"<tr><td>{m['year']} {m['model']}</td><td><a href='{SOURCES[m['source']][1]}'>iSeeCars</a></td><td>{m['listings']} (sample {m['sample']})</td>"
                 f"<td>${m['low']:,} to ${m['high']:,}</td><td>${m['avg_of_sample']:,}</td><td>{m['avg_miles_of_sample']:,}</td><td>{m['retrieved']}</td></tr>")
parts.append("</table><h2>Sources</h2><ol>")
for k, (t, u) in SOURCES.items():
    parts.append(f"<li><b>{k}</b> <a href='{e(u)}'>{e(t)}</a>, retrieved {RETRIEVED}</li>")
parts.append("</ol></body></html>")
open(OUT + "nissan_appraisal_chart.html", "w").write("".join(parts))

# ---------- Printable sheet renderer (shared by template JS and static example) ----------
def sheet(v):
    year, model = v["year"], v["model"]
    hits = [i for i in ISSUES if model in i["models"] and i["year_from"] <= year <= i["year_to"]]
    order = {"RED": 0, "AMBER": 1, "INFO": 2}
    hits.sort(key=lambda i: order[i["severity"]])
    p = [f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>Pre-appraisal {year} Nissan {model}</title><style>{CSS}</style></head><body>",
         f"<h1>Pre-appraisal sheet: {year} Nissan {e(model)} {e(v['trim'])}</h1>",
         f"<div class='muted'>{e(v['banner'])}</div><div class='box hdr' style='margin-top:6px'>",
         f"<div><b>Customer</b>{e(v['customer'])}</div><div><b>VIN</b>{e(v['vin'])}</div><div><b>Appointment</b>{e(v['appt'])}</div><div><b>Miles (stated)</b>{e(v['miles'])}</div>",
         f"<div><b>Year / Make / Model</b>{year} Nissan {e(model)}</div><div><b>Trim / Cab / Drive</b>{e(v['trim'])}</div><div><b>Engine / Trans</b>{e(v['engine'])}</div><div><b>Generation</b>{e(v['gen'])}</div>",
         f"<div style='grid-column:span 2'><b>KBB range (from lead ICO, entered by hand)</b>{e(v['kbb'])}</div>",
         f"<div style='grid-column:span 2'><b>Public market snapshot (not KBB)</b>{v['market']}</div></div>",
         "<h2>Top issues for this vehicle (check these first)</h2><table><tr><th>Sev</th><th>Issue</th><th>How to check</th><th>Ref</th><th>Result</th></tr>"]
    for i in hits:
        p.append(f"<tr><td class='{i['severity']}'>{i['severity']}</td><td><b>{e(i['component'])}</b><br>{e(i['issue'])}<br><span class='muted'>Cost: {e(i['cost'])}</span></td>"
                 f"<td>{e(i['check'])}</td><td>{e(i['ref_id'] or i['ref_type'])}<br><span class='{i['status']}'>{i['status']}</span></td><td style='width:70px'>&#9744; Pass<br>&#9744; Flag<br>&#9744; Walk</td></tr>")
    p.append("</table><p class='muted'>Recalls above are from the NHTSA year/make/model list. Still run this exact VIN at nhtsa.gov/recalls to see what is open.</p>")
    p.append("<h2>General checklist</h2><div class='cols'>")
    for s, items in GENERAL_CHECKLIST:
        p.append(f"<section><b>{e(s)}</b><ul class='chk' style='padding-left:4px'>" + "".join(f"<li>{e(x)}</li>" for x in items) + "</ul></section>")
    p.append("</div><h2>Walk-away rules</h2><ul class='chk'>" + "".join(f"<li>{e(x)}</li>" for x in WALKAWAY_RULES) + "</ul>")
    p.append("<h2>Numbers</h2><div class='box hdr'><div><b>Recon estimate</b>$______</div><div><b>Expected retail</b>$______</div><div><b>Expected wholesale</b>$______</div><div><b>Max buy</b>$______</div>"
             "<div style='grid-column:span 4'><b>Verdict</b>&#9744; Buy &nbsp; &#9744; Pass &nbsp; &#9744; Walk &nbsp; &#9744; Send to desk &nbsp;&nbsp; Notes: ____________________________________________</div></div>")
    p.append(f"<p class='muted'>Sources: {src_links(sorted({s for i in hits for s in i['sources']} | ({'S13'} if v.get('market_src') else set())))}. Built from Nissan Appraisal Intel v1, {RETRIEVED}.</p></body></html>")
    return "".join(p)

ex = dict(year=2005, model="Frontier", trim="SE Crew Cab 4x4 (example)", engine="VQ40DE 4.0L V6 / 5AT",
          gen="D40 (2005 to 2021)", customer="Jordan Sample (FICTIONAL)", vin="1N6AD07W_5C______ (fictional partial)",
          appt="Sat 10:30 AM (example)", miles="182,000 (example)",
          kbb="$_______ to $_______  (copy from the lead's ICO; not filled in this example)",
          market="31 used 2005 Frontiers listed nationally on iSeeCars, $3,995 to $13,999 asking; 20-listing sample avg $9,531 at about 180,000 miles. Retrieved 2026-12-06.",
          market_src=True,
          banner="PRACTICE EXAMPLE. Fictional customer and VIN. Not KBB data. Costs are rough and unverified unless sourced.")
open(OUT + "example_2005_nissan_frontier_sheet.html", "w").write(sheet(ex))

# ---------- Interactive template ----------
tpl = """<!DOCTYPE html><html><head><meta charset='utf-8'><title>Pre-appraisal sheet generator</title><style>%CSS%
.form{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:14px}.form label{font-size:11px;color:#555}.form input,.form select{width:100%;padding:5px}
button{padding:8px 14px;margin-right:6px}</style></head><body>
<div class='noprint'><h1>Pre-appraisal sheet generator (Nissan v1)</h1>
<div class='muted'>Type a VIN and press Decode (uses NHTSA vPIC, free, no key), or pick year and model by hand. Customer name is printed only and never saved. Practice mode: use fictional names until the store approves AI use.</div>
<div class='form'>
<div><label>VIN</label><input id=vin maxlength=17></div><div><label>&nbsp;</label><button onclick=decode()>Decode VIN</button></div>
<div><label>Year</label><input id=year type=number></div><div><label>Model</label><select id=model></select></div>
<div><label>Trim / cab / drive</label><input id=trim></div><div><label>Engine / trans</label><input id=engine></div>
<div><label>Customer (print only)</label><input id=cust autocomplete=off></div><div><label>Stated miles</label><input id=miles></div>
<div><label>KBB ICO low</label><input id=klo></div><div><label>KBB ICO high</label><input id=khi></div><div><label>Appointment</label><input id=appt></div>
<div><label>&nbsp;</label><button onclick=render()>Build sheet</button><button onclick=print()>Print</button></div>
</div><div id=msg class=muted></div></div><div id=sheet></div>
<script>
const DB=%DB%;
const yr=(c)=>{const m="ABCDEFGHJKLMNPRSTVWXY123456789";const i=m.indexOf(c);return i<0?null:i;};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const models=[...new Set(DB.generations.map(g=>g.model))];
document.getElementById('model').innerHTML=models.map(m=>`<option>${m}</option>`).join('');
async function decode(){const v=document.getElementById('vin').value.trim().toUpperCase();const msg=document.getElementById('msg');
 if(v.length!==17||/[IOQ]/.test(v)){msg.textContent='VIN must be 17 characters with no I, O, or Q.';return;}
 msg.textContent='Decoding with NHTSA vPIC...';
 try{const r=await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${v}?format=json`);const d=(await r.json()).Results[0];
  if(d.Make&&d.Make.toUpperCase()!=='NISSAN'){msg.textContent=`vPIC says ${d.Make}. This sheet only has Nissan data so far.`;}
  else msg.textContent=`vPIC: ${d.ModelYear} ${d.Make} ${d.Model} ${d.Trim||''} ${d.BodyClass||''} ${d.DriveType||''} ${d.DisplacementL||''}L ${d.EngineCylinders||''}cyl. Plant ${d.PlantCity||'?'}. ${d.ErrorCode!=='0'?'Note: '+d.ErrorText:''}`;
  document.getElementById('year').value=d.ModelYear;const m=models.find(x=>x.toLowerCase()===String(d.Model).toLowerCase());if(m)document.getElementById('model').value=m;
  document.getElementById('trim').value=[d.Trim,d.Series,d.BodyCabType,d.DriveType].filter(Boolean).join(' ');
  document.getElementById('engine').value=[d.DisplacementL?d.DisplacementL+'L':'',d.EngineCylinders?d.EngineCylinders+'cyl':'',d.EngineModel,d.TransmissionStyle].filter(Boolean).join(' ');
 }catch(e){msg.textContent='vPIC did not answer. Fill year and model by hand. (Position 10 year code: '+v[9]+')';}
 render();}
function render(){const g=id=>document.getElementById(id).value;const year=+g('year'),model=g('model');
 const gen=DB.generations.find(x=>x.model===model&&year>=x.year_from&&year<=x.year_to);
 const ord={RED:0,AMBER:1,INFO:2};const hits=DB.issues.filter(i=>i.models.includes(model)&&year>=i.year_from&&year<=i.year_to).sort((a,b)=>ord[a.severity]-ord[b.severity]);
 const mk=DB.market_snapshots.find(m=>m.year===year&&m.model===model);
 let h=`<h1>Pre-appraisal sheet: ${year} Nissan ${esc(model)} ${esc(g('trim'))}</h1><div class=muted>Not KBB data except the range you typed. Costs are rough and unverified unless sourced. Built from Nissan Appraisal Intel v${DB.schema_version}, ${DB.built}.</div>
 <div class='box hdr' style='margin-top:6px'><div><b>Customer</b>${esc(g('cust'))}</div><div><b>VIN</b>${esc(g('vin'))}</div><div><b>Appointment</b>${esc(g('appt'))}</div><div><b>Miles (stated)</b>${esc(g('miles'))}</div>
 <div><b>Year / Make / Model</b>${year} Nissan ${esc(model)}</div><div><b>Trim</b>${esc(g('trim'))}</div><div><b>Engine / Trans</b>${esc(g('engine'))}</div><div><b>Generation</b>${gen?gen.generation+' ('+gen.year_from+' to '+gen.year_to+')':'not in database'}</div>
 <div style='grid-column:span 2'><b>KBB range (from lead ICO)</b>${g('klo')||g('khi')?'$'+esc(g('klo'))+' to $'+esc(g('khi')):'not entered'}</div>
 <div style='grid-column:span 2'><b>Public market snapshot (not KBB)</b>${mk?`${mk.listings} listings, $${mk.low.toLocaleString()} to $${mk.high.toLocaleString()} asking, retrieved ${mk.retrieved}`:'none on file'}</div></div>
 <h2>Top issues for this vehicle</h2>`;
 h+=hits.length?`<table><tr><th>Sev</th><th>Issue</th><th>How to check</th><th>Ref</th><th>Result</th></tr>`+hits.map(i=>`<tr><td class=${i.severity}>${i.severity}</td><td><b>${esc(i.component)}</b><br>${esc(i.issue)}<br><span class=muted>Cost: ${esc(i.cost)}</span></td><td>${esc(i.check)}</td><td>${esc(i.ref_id||i.ref_type)}<br><span class=${i.status}>${i.status}</span></td><td>&#9744; Pass<br>&#9744; Flag<br>&#9744; Walk</td></tr>`).join('')+'</table>':'<p>No issues logged for this year and model yet. Add them using the cataloging process.</p>';
 h+=`<p class=muted>Always run this exact VIN at nhtsa.gov/recalls for open recalls.</p><h2>General checklist</h2><div class=cols>`+DB.general_checklist.map(s=>`<section><b>${esc(s.section)}</b><ul class=chk style='padding-left:4px'>${s.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')+`</div>
 <h2>Walk-away rules</h2><ul class=chk>${DB.walkaway_rules.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
 <h2>Numbers</h2><div class='box hdr'><div><b>Recon estimate</b>$______</div><div><b>Expected retail</b>$______</div><div><b>Expected wholesale</b>$______</div><div><b>Max buy</b>$______</div><div style='grid-column:span 4'><b>Verdict</b>&#9744; Buy &#9744; Pass &#9744; Walk &#9744; Send to desk</div></div>`;
 document.getElementById('sheet').innerHTML=h;}
</script></body></html>"""
open(OUT + "pre_appraisal_sheet_generator.html", "w").write(tpl.replace("%CSS%", CSS).replace("%DB%", json.dumps(db)))
print("ok", len(ISSUES), "issues", len(GENERATIONS), "generations")
