/* ============================================================================
   THRIVE 2027 GOALS — shared by business-development.html and client-engagement.html
   CONFIDENTIAL & PROPRIETARY — (c) 2026 Thrive Peer Recovery Services.

   Added 12/14/26 so BD and Client Engagement work from one set of 2027 goals
   and one list of partner reviews, instead of each page keeping its own copy.

   Built on the CEO's "Thrive 2027 Referral Growth Plan" (12/14/26).

   Stored in the shared Supabase appdata table (run "2027 Goals Seed.sql" once):
     goals_2027       { year, headline[] (referrals + revenue: monthly goals and
                        actuals by source), readiness[], strategies[] (the five
                        strategies: owner, monthly status, monthly targets and
                        actuals), measures[] (leading measures under each
                        strategy, fa = strategy id), updatedAt, updatedBy }
     partner_reviews  { rows[], updatedAt, updatedBy }

   Both pages read and write the same two keys. A save never sends the whole
   blob from memory: it re-reads the key, applies only the change just made,
   then writes (see store()). So BD editing a partner row while the director
   enters a weekly value doesn't overwrite either change.

   No client-level data goes in either key. Partner reviews are aggregate only
   (42 CFR Part 2): no client names, no identifiers.

   Exposes window.ThriveGoals. Each page calls ThriveGoals.init({url, apikey,
   headers}) with its own Supabase URL and sign-in header function.
   ============================================================================ */
(function(){
'use strict';
const G = {};
G.KEYS = { goals:'goals_2027', partners:'partner_reviews' };
G.who = '';

// ---------------------------------------------------------------------------
// Defaults, used only until the appdata row exists (the seed SQL writes the
// same content). Built from the CEO's "Thrive 2027 Referral Growth Plan"
// (12/14/26): two headline goals, five strategies, owners and monthly
// targets. Under each strategy sit the leading measures from the Director of
// Client Engagement role proposal and BD's partner work. Targets and owners
// left blank are the ones the plan says each strategy owner sets.
// ---------------------------------------------------------------------------
G.YEAR = 2027;
G.MONTHS = Array.from({length:12}, (_,i)=>G.YEAR+'-'+String(i+1).padStart(2,'0'));
G.MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
G.SOURCES = [['self','Self-referrals'],['treatment','Treatment providers'],['courts','Courts'],['jails','Jails'],['other','Community and other']];
G.STRATEGY_STATUSES = ['On track','At risk','Behind'];
G.OWNERS = ['Client Engagement','BD','Shared','Clinical','Community','Linkage','Operations','Marketing'];
G.DEFAULT_GOALS = {
  year: 2027,
  source: 'Thrive 2027 Referral Growth Plan (CEO, 12/14/26)',
  headline: [
    { id:'referrals', name:'Community referrals', money:false, start:529, end:969, fullYear:8988, rule:'Rises by 40 a month',
      goals: Array.from({length:12}, (_,i)=>529+40*i), actuals:{} },
    { id:'revenue', name:'Revenue', money:true, start:404250, end:691405, fullYear:6434499, rule:'Grows 5% a month',
      goals: Array.from({length:12}, (_,i)=>Math.round(404250*Math.pow(1.05,i))), actuals:{} }
  ],
  readiness: [
    { id:'r_owners', text:'Name an owner for each of the five strategies', auto:'owners', done:false },
    { id:'r_targets', text:'Set a monthly target for each measure', auto:'targets', done:false },
    { id:'r_intake', text:'Make sure intake records the referral source and how each referral heard about Thrive', done:false, by:'' },
    { id:'r_providers', text:'List every current and past provider, court and jail contact, and schedule meetings for Q1', done:false, by:'' }
  ],
  strategies: [
    { id:'s1', n:1, name:'Follow up with non-engaged referrals', what:'Contact every referral that has not engaged, quickly and more than once', sources:'All sources', suggested:'Director of Client Engagement', owner:'', note:'Follow-up mainly turns existing referrals into admissions, so it shows in revenue more than in referral counts.', status:{},
      measures:[ { id:'s1_contacted', name:'Non-engaged referrals contacted', targets:{}, actuals:{} }, { id:'s1_reengaged', name:'Non-engaged referrals re-engaged into services', targets:{}, actuals:{} } ] },
    { id:'s2', n:2, name:'Every staff member is an ambassador', what:'Prepare every staff member to share what Thrive offers and how to refer', sources:'Self-referrals, community', suggested:'', owner:'', note:'Can only be measured if intake asks every new referral how they heard about Thrive.', needsHowHeard:true, status:{},
      measures:[ { id:'s2_oriented', name:'Staff completing ambassador orientation', targets:{}, actuals:{} }, { id:'s2_credited', name:'Referrals credited to staff outreach', targets:{}, actuals:{} } ] },
    { id:'s3', n:3, name:'Meet with all current and past providers', what:'Meet with each current and past referral partner, confirm a point of contact and renew the pipeline', sources:'Treatment providers, courts, jails', suggested:'BD (VP of Engagement and Relations), with Client Engagement', owner:'', note:'Meetings and confirmed contacts are counted from BD Leads: log the meeting as activity and tick “Point of contact confirmed”.', status:{},
      measures:[ { id:'s3_meetings', name:'Provider meetings held', auto:'leadMeetings', targets:{}, actuals:{} }, { id:'s3_poc', name:'Providers with a confirmed point of contact', auto:'leadPoc', targets:{}, actuals:{} }, { id:'s3_pastrefs', name:'Referrals from re-engaged past providers', targets:{}, actuals:{} } ] },
    { id:'s4', n:4, name:'Open new markets opportunistically', what:'Enter new areas or partnerships as openings come up', sources:'All sources', suggested:'BD', owner:'', note:'New partners are counted from BD Leads when a lead moves to Active Partner.', status:{},
      measures:[ { id:'s4_opened', name:'New markets or referral partners opened', auto:'leadNewPartners', targets:{}, actuals:{} }, { id:'s4_refs', name:'Referrals from new markets', targets:{}, actuals:{} } ] },
    { id:'s5', n:5, name:'Enhanced marketing and awareness', what:'Raise community awareness of Thrive and our services', sources:'Self-referrals', suggested:'', owner:'', note:'Can only be measured if intake asks every new referral how they heard about Thrive. Website form contacts land in the BD hub’s Contacts tab.', needsHowHeard:true, status:{},
      measures:[ { id:'s5_inquiries', name:'Inbound inquiries from marketing', targets:{}, actuals:{} }, { id:'s5_selfrefs', name:'Self-referrals attributed to marketing', targets:{}, actuals:{} } ] }
  ],
  // Leading measures: what moves each strategy. From the Director of Client
  // Engagement role proposal (SLG deck: Pimsy, Klipfolio, outreach log, 11/30/26).
  measures: [
    { id:'conv90', fa:'s1', headline:true, name:'Community Services referrals that become clients within 90 days', owner:'Client Engagement', unit:'%', dir:'up', baseline:'38.8', baselineNote:'Jan–Aug 2026', target:'44', cadence:'Weekly', source:'Pimsy + Klipfolio', vals:[] },
    { id:'first48', fa:'s1', name:'First attempt within 48 hours', owner:'Client Engagement', unit:'%', dir:'up', baseline:'36', baselineNote:'2026; median 3–4 days', target:'80', cadence:'Daily', source:'Pimsy outreach log', vals:[] },
    { id:'cbSameDay', fa:'s1', name:'Callbacks returned the same day', owner:'Client Engagement', unit:'%', dir:'up', baseline:'', baselineNote:'Not measured yet', target:'100', cadence:'Daily', source:'Outreach log', vals:[] },
    { id:'noAttempt7', fa:'s1', name:'Referrals with no attempt after 7 days, per month', owner:'Client Engagement', unit:'', dir:'down', baseline:'12', baselineNote:'about 150 a year', target:'0', cadence:'Daily', source:'Pimsy outreach log', vals:[] },
    { id:'reachedLive', fa:'s1', name:'Called referrals reached live', owner:'Client Engagement', unit:'%', dir:'up', baseline:'25', baselineNote:'2026', target:'40', cadence:'Weekly', source:'Outreach log', vals:[] },
    { id:'refToIntake', fa:'s1', name:'Referral to intake, median days', owner:'Operations', unit:' days', dir:'down', baseline:'4.5', baselineNote:'median 4–5 days', target:'7', cadence:'Weekly', source:'Pimsy + Klipfolio', vals:[] },
    { id:'intakeToVisit', fa:'s1', name:'Intake to first peer visit, median days', owner:'Community', unit:' days', dir:'down', baseline:'', baselineNote:'Set in Q1 2027', target:'', cadence:'Weekly', source:'Klipfolio (H0038)', vals:[] },
    { id:'linkToComm', fa:'s1', name:'Linkage → Community conversion', owner:'Linkage', unit:'%', dir:'up', baseline:'14', baselineNote:'2025–26', target:'40', cadence:'Monthly', source:'Pimsy + Klipfolio', vals:[] },
    { id:'onCall', fa:'s1', name:'Calling hours covered by an on-call intake clinician', owner:'Clinical', unit:'%', dir:'up', baseline:'', baselineNote:'Not measured yet', target:'100', cadence:'Weekly', source:'Clinical schedule', vals:[] },
    { id:'billedPer', fa:'s1', name:'Billed services per engaged client, first 90 days', owner:'Community', unit:'', dir:'up', baseline:'5.4', baselineNote:'2026', target:'6.3', cadence:'Monthly', source:'Klipfolio', vals:[] },
    { id:'howHeard', fa:'s2', name:'New referrals with “how they heard about Thrive” recorded', owner:'Operations', unit:'%', dir:'up', baseline:'', baselineNote:'Not captured yet', target:'100', cadence:'Monthly', source:'Pimsy intake', vals:[] },
    { id:'namedPartner', fa:'s3', name:'Referrals with a named partner', owner:'Shared', unit:'%', dir:'up', baseline:'76', baselineNote:'2026', target:'90', cadence:'Monthly', source:'Pimsy referral source', vals:[] },
    { id:'uhConv', fa:'s3', name:'UH referrals that become clients', owner:'Shared', unit:'%', dir:'up', baseline:'7', baselineNote:'2025–26', target:'15', cadence:'Monthly', source:'Pimsy + Klipfolio', vals:[] },
    { id:'dormantBack', fa:'s3', name:'Dormant agencies sending referrals again', owner:'BD', unit:'', dir:'up', baseline:'0', baselineNote:'of 56 with no referrals in 2025–26 ($1.63M billed historically)', target:'', cadence:'Monthly', source:'Pimsy referral source', vals:[] },
    { id:'clientsFromBD', fa:'s3', name:'Clients from BD partners (referrals that became clients)', owner:'Shared', unit:'', dir:'up', baseline:'', baselineNote:'Set from Q4 2026', target:'', cadence:'Quarterly', source:'Pimsy + Klipfolio', vals:[] }
  ]
};

G.QUADRANTS = ['Core partners','Develop','Review','Screen and educate','Contract track','Fallen off'];
G.REVIEW_STATUSES = ['Planned','Meeting set','Change agreed','Working','Moved','Closed'];
// match = words that pick this partner's rows out of the Klip referral-source
// snapshot (bd_klip_insights). Separate several with "|". Whole words only.
G.DEFAULT_PARTNERS = { rows: [
  { id:'pr_uh', name:'UH, all sites', match:'UH|University Hospitals', quadrant:'Develop', numbers:'3,284 referred; 14% engaged all time; deck 7%', breaks:'Motivation fades after discharge; cold call from a stranger', ours:'Hospital PRS makes the follow-up call and pre-screens', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' },
  { id:'pr_mtc', name:'Mt Carmel', match:'Mt Carmel', quadrant:'Core partners', numbers:'1,655 referred; 27% engaged all time; deck 58%', breaks:'', ours:'', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' },
  { id:'pr_wl', name:'Windsor Laurelwood', match:'Windsor Laurelwood', quadrant:'Develop', numbers:'1,110 referred; 47% engaged all time; deck 40%', breaks:'Gap between discharge and first community visit', ours:'First visit booked before discharge', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' },
  { id:'pr_srv', name:'SunRise Vista', match:'SunRise Vista', quadrant:'Develop', numbers:'635 referred; 43% engaged all time; deck 36%', breaks:'Gap between discharge and first community visit', ours:'First visit booked before discharge', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' },
  { id:'pr_bcl', name:'Buckeye Community Linkage', match:'Buckeye Community Linkage Program', quadrant:'Develop', numbers:'2,450 referred; 86% engaged all time; deck 25% into Community', breaks:'Handoff into Community', ours:'', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' },
  { id:'pr_tl', name:'Thrive Linkage (internal)', match:'Thrive Linkage', quadrant:'Develop', numbers:'505 referred; 16% engaged all time; deck 14%', breaks:'Handoff between two Thrive programs', ours:'Named peer before transfer; first visit booked before Linkage closes', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' },
  { id:'pr_adc', name:'Cuyahoga County ADC', match:'Cuyahoga County ADC', quadrant:'Core partners', numbers:'353 referred; 86% engaged all time; deck 71%', breaks:'Works today', ours:'Outcome updates; ask about unmet needs', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'' }
]};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
const esc = v => String(v==null?'':v).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const todayIso = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fmtDate = iso => { if(!iso) return ''; const p=String(iso).slice(0,10).split('-'); return (+p[1])+'/'+(+p[2])+'/'+p[0].slice(2); };
const num = x => (x===''||x==null||isNaN(Number(x))) ? null : Number(x);
const fmtNum = (x,unit) => { const n=num(x); if(n==null) return '—'; const s=Math.abs(n)>=1000 ? n.toLocaleString('en-US') : String(+n.toFixed(2)); return s+(unit||''); };
G.esc = esc; G.clone = clone; G.todayIso = todayIso; G.fmtDate = fmtDate;
G.newId = p => (p||'id')+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// ---------------------------------------------------------------------------
// Supabase access (appdata only). headers() is the page's own sign-in header
// function, so reads and writes always carry the user's session token.
// ---------------------------------------------------------------------------
let CFG = null;
G.init = function(cfg){ CFG = cfg; injectCss(); };
async function fetchKey(key){
  const r = await fetch(`${CFG.url}/rest/v1/appdata?key=eq.${encodeURIComponent(key)}&select=value`, { headers: await CFG.headers() });
  if(!r.ok) throw new Error(await r.text());
  const rows = await r.json();
  if(!rows.length || rows[0].value==null) return null;
  const v = rows[0].value;
  return typeof v==='string' ? JSON.parse(v) : v;
}
async function writeKey(key, value){
  const r = await fetch(`${CFG.url}/rest/v1/appdata?on_conflict=key`, {
    method:'POST',
    headers: await CFG.headers({ 'Content-Type':'application/json', 'Prefer':'resolution=merge-duplicates' }),
    body: JSON.stringify([{ key, value: JSON.stringify(value) }])
  });
  if(!r.ok) throw new Error(await r.text());
}
G.fetchKey = fetchKey;

// A store keeps one appdata key in memory and saves changes as small
// functions ("mutators") replayed on a fresh read. commit(fn) applies fn
// locally at once, then saves shortly after. Status: 'saving' | 'saved' |
// 'error' | 'dirty', sent to every onStatus listener.
G.store = function(key, fallback){
  const st = { key, data:null, queue:[], timer:null, saving:false, listeners:[], loaded:false, lastError:'' };
  const emit = (s, e) => { st.lastError = e ? String(e.message||e) : ''; st.listeners.forEach(fn=>{ try{ fn(s, st); }catch(_){} }); };
  st.onStatus = fn => st.listeners.push(fn);
  st.pending = () => st.queue.length>0 || st.saving;
  // value = what the page already read in its bulk appdata load (or undefined to fetch)
  st.load = async (value) => {
    const v = value===undefined ? await fetchKey(key) : value;
    if(st.pending() && st.loaded) return st.data; // keep unsaved local edits
    st.data = v ? (typeof v==='string' ? JSON.parse(v) : v) : clone(fallback);
    st.missing = !v; st.loaded = true;
    return st.data;
  };
  st.commit = (fn, opts) => {
    if(!st.data) st.data = clone(fallback);
    fn(st.data);
    st.queue.push(fn);
    emit('dirty');
    clearTimeout(st.timer);
    st.timer = setTimeout(st.flush, (opts && opts.now) ? 0 : 900);
  };
  st.flush = async () => {
    clearTimeout(st.timer);
    if(st.saving){ st.timer = setTimeout(st.flush, 400); return; }
    if(!st.queue.length) return;
    const q = st.queue; st.queue = []; st.saving = true; emit('saving');
    try{
      let fresh = await fetchKey(key);
      if(!fresh) fresh = clone(fallback);
      q.forEach(fn => fn(fresh));
      fresh.updatedAt = new Date().toISOString();
      fresh.updatedBy = G.who || '';
      await writeKey(key, fresh);
      st.missing = false;
      st.data = fresh;
      st.queue.forEach(fn => fn(st.data)); // edits made while this save was in flight
      st.saving = false;
      emit(st.queue.length ? 'dirty' : 'saved');
    }catch(e){
      console.warn('[ThriveGoals save '+key+']', e);
      st.queue = q.concat(st.queue);
      st.saving = false;
      emit('error', e);
      return;
    }
    if(st.queue.length) st.timer = setTimeout(st.flush, 900);
  };
  return st;
};

// ---------------------------------------------------------------------------
// Measure logic
// ---------------------------------------------------------------------------
G.sortedVals = m => (m.vals||[]).slice().sort((a,b)=>String(a.p).localeCompare(String(b.p)));
G.latest = (m, auto) => {
  if(m.auto && auto && auto[m.auto]) return auto[m.auto];
  const v = G.sortedVals(m); return v.length ? v[v.length-1] : null;
};
G.status = (m, auto) => {
  const l = G.latest(m, auto), t = num(m.target), b = num(m.baseline);
  if(t==null) return { key:'notarget', label:'Target not set' };
  if(!l || num(l.v)==null) return { key:'nodata', label:'No data yet' };
  const v = num(l.v);
  if(m.dir==='down' ? v<=t : v>=t) return { key:'met', label:'Met' };
  if(b!=null && (m.dir==='down' ? v<b : v>b)) return { key:'moving', label:'Moving' };
  return { key:'behind', label:'Behind' };
};
G.progress = (m, auto) => {
  const l = G.latest(m, auto); const t=num(m.target), b=num(m.baseline), v=l?num(l.v):null;
  if(t==null || b==null || v==null) return null;
  if(t===b) return (m.dir==='down' ? v<=t : v>=t) ? 1 : 0;
  return Math.max(0, Math.min(1, (v-b)/(t-b)));
};
// ---------------------------------------------------------------------------
// Klip referral-source snapshot (bd_klip_insights) for a partner row.
// ---------------------------------------------------------------------------
const norm = s => String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
G.klipRowsFor = function(partner, klipRows){
  const pats = String(partner.match || partner.name || '').split('|').map(norm).filter(Boolean);
  if(!pats.length) return [];
  const res = pats.map(p => new RegExp('(^| )'+p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'( |$)'));
  return (klipRows||[]).filter(r => { const n=norm(r.org); return res.some(re=>re.test(n)); });
};
G.klipSummary = function(partner, klipRows){
  const rows = G.klipRowsFor(partner, klipRows);
  if(!rows.length) return null;
  const sum = k => rows.reduce((s,r)=>s+(Number(r[k])||0),0);
  const allTime=sum('allTime'), converted=sum('converted');
  return { sources:rows.length, allTime, converted, rate: allTime? converted/allTime : 0, charge:sum('charge'), rev2026:sum('rev2026'), y2025:sum('y2025'), y2026:sum('y2026') };
};

// ---------------------------------------------------------------------------
// Growth plan helpers
// ---------------------------------------------------------------------------
G.currentMonth = () => { const t=todayIso().slice(0,7); return t<G.MONTHS[0] ? G.MONTHS[0] : t>G.MONTHS[11] ? G.MONTHS[11] : t; };
G.monthLabel = mk => G.MONTH_LABELS[Number(mk.slice(5,7))-1]+' '+mk.slice(0,4);
// Actual for a headline goal in a month: the total if typed, else the sum of the sources.
G.headlineActual = (h, mk) => {
  const a = (h.actuals||{})[mk]; if(!a) return null;
  if(num(a.total)!=null) return num(a.total);
  const vals = G.SOURCES.map(([k])=>num((a.bySource||{})[k])).filter(x=>x!=null);
  return vals.length ? vals.reduce((s,x)=>s+x,0) : null;
};
G.headlineYtd = (h, mk) => {
  let act=0, goal=0, months=0;
  G.MONTHS.forEach((m,i)=>{ if(m>mk) return; const a=G.headlineActual(h,m); if(a!=null){ act+=a; goal+=h.goals[i]; months++; } });
  return { act, goal, months };
};
// Counts taken from BD Leads, by month, for strategy measures marked auto.
//   leadMeetings     activity entries logged as a provider meeting
//   leadPoc          leads with "point of contact confirmed" on or before month end (running total)
//   leadNewPartners  leads that moved to Active Partner that month
G.autoValues = function(ctx){
  const leads = (ctx && ctx.leads) || [];
  const cur = todayIso().slice(0,7);
  const out = { leadMeetings:{}, leadPoc:{}, leadNewPartners:{} };
  G.MONTHS.forEach(mk => {
    if(mk>cur) return;
    let meet=0, poc=0, newp=0;
    leads.forEach(l => {
      (l.activity||[]).forEach(a => { if(a.meeting && String(a.date||'').slice(0,7)===mk) meet++; });
      if(l.pocConfirmed && String(l.pocConfirmed).slice(0,7)<=mk) poc++;
      if((l.statusHistory||[]).some(h => h.to==='Active Partner' && String(h.date||'').slice(0,7)===mk)) newp++;
    });
    out.leadMeetings[mk]=meet; out.leadPoc[mk]=poc; out.leadNewPartners[mk]=newp;
  });
  return out;
};
G.measureActual = (sm, mk, auto) => {
  if(sm.auto) { const t=auto && auto[sm.auto]; return t && t[mk]!=null ? t[mk] : null; }
  return num((sm.actuals||{})[mk]);
};
G.readiness = function(D){
  const owners = D.strategies.filter(s=>String(s.owner||'').trim()).length;
  const ms = []; D.strategies.forEach(s=>s.measures.forEach(m=>ms.push(m)));
  const full = ms.filter(m => G.MONTHS.every(mk => num((m.targets||{})[mk])!=null)).length;
  return D.readiness.map(r => {
    if(r.auto==='owners') return Object.assign({}, r, { done: owners===D.strategies.length, detail: owners+' of '+D.strategies.length+' named' });
    if(r.auto==='targets') return Object.assign({}, r, { done: full===ms.length, detail: full+' of '+ms.length+' measures have all 12 months' });
    return r;
  });
};
G.strategyStatus = (s, mk) => ((s.status||{})[mk]||{}).status || '';

// ---------------------------------------------------------------------------
// Rendering: the 2027 growth plan (headline goals, readiness, five strategies
// with their monthly measures, and the leading measures under each).
//   el     container element
//   store  G.store for goals_2027
//   opts   { mine:['s1','s3'], mineLabel:'Yours', auto:G.autoValues(...), note }
// ---------------------------------------------------------------------------
const UI = new WeakMap();
const STAT_CLS = { 'On track':'met', 'At risk':'notarget', 'Behind':'behind' };
const money = n => '$'+Math.round(n).toLocaleString('en-US');
const fmtH = (h, n) => n==null ? '—' : (h.money ? money(n) : Math.round(n).toLocaleString('en-US'));
G.renderGrowthPlan = function(el, store, opts){
  opts = opts || {};
  if(!el || !store.data) return;
  const D = store.data;
  if(!D.headline || !D.strategies){ el.innerHTML='<div class="tg-empty">The saved 2027 goals are in an older format. Run “2027 Goals Seed.sql” again to load the CEO’s growth plan.</div>'; return; }
  const ui = UI.get(el) || { month:G.currentMonth(), open:null, editing:null, support:{} };
  UI.set(el, ui);
  if(el.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const mk = ui.month, mi = G.MONTHS.indexOf(mk), auto = opts.auto || {};
  const mine = opts.mine || [];
  const ed = opts.editable!==false;

  // A. headline goals
  const tiles = D.headline.map(h => {
    const goal = h.goals[mi], act = G.headlineActual(h, mk), ytd = G.headlineYtd(h, mk);
    const st = act==null ? 'nodata' : act>=goal ? 'met' : 'behind';
    return `<div class="gp-tile">
      <div class="tg-hl-lbl">${esc(h.name)} · ${esc(G.monthLabel(mk))}</div>
      <div class="gp-big"><b>${fmtH(h, act)}</b><span>actual</span><span class="tg-arrow">vs</span><b>${fmtH(h, goal)}</b><span>goal</span>
        <span class="tg-pill tg-${st}">${{met:'At or above goal',behind:'Below goal',nodata:'No actual yet'}[st]}</span></div>
      <div class="tg-note">Year to date (${ytd.months} month${ytd.months===1?'':'s'} reported): <b>${fmtH(h, ytd.act)}</b> of <b>${fmtH(h, ytd.goal)}</b> goal · Full year goal <b>${fmtH(h, h.fullYear)}</b> · ${esc(h.rule)}</div>
      ${chart(h, mk)}
    </div>`;
  }).join('');

  // B. entry for the month
  const entry = ed ? `<details class="gp-entry" data-entry="1"${ui.entryOpen?' open':''}><summary>Enter ${esc(G.monthLabel(mk))} actuals (referrals and revenue by source)</summary>
    <div class="gp-entry-grid">${D.headline.map(h => { const a=(h.actuals||{})[mk]||{}; return `<div><div class="tg-lbl">${esc(h.name)}</div>
      ${G.SOURCES.map(([k,l])=>`<label class="gp-src">${esc(l)}<input type="number" step="any" min="0" data-gp="hl" data-h="${h.id}" data-f="${k}" value="${esc((a.bySource||{})[k])}"></label>`).join('')}
      <label class="gp-src gp-total">Total<input type="number" step="any" min="0" data-gp="hl" data-h="${h.id}" data-f="total" value="${esc(a.total)}" placeholder="${(()=>{ const t=G.headlineActual(Object.assign({},h,{actuals:{[mk]:Object.assign({},a,{total:''})}}),mk); return t==null?'':'sum: '+t.toLocaleString('en-US'); })()}" title="Leave blank to use the sum of the sources"></label>
      ${a.by?`<div class="tg-note">Last entered by ${esc(a.by)} ${fmtDate(a.at)}</div>`:''}</div>`; }).join('')}</div>
    <div class="tg-note">Counts only, no client names or identifiers (HIPAA, 42 CFR Part 2). Same figures as the 2027 Revenue and Referral KPI Tracker.</div></details>` : '';

  // C. readiness
  const ready = G.readiness(D);
  const readyHtml = `<div class="gp-ready"><div class="tg-hl-lbl">Before January</div>${ready.map(r=>`<label class="gp-check${r.done?' done':''}">
      <input type="checkbox" ${r.auto?'disabled':''} data-gp="ready" data-r="${r.id}"${r.done?' checked':''}><span>${esc(r.text)}${r.detail?` <span class="tg-note">· ${esc(r.detail)}</span>`:''}${r.auto?' <span class="tg-auto">auto</span>':''}</span></label>`).join('')}</div>`;

  // D. strategies
  const order = D.strategies.slice().sort((a,b)=>(mine.includes(b.id)-mine.includes(a.id)) || a.n-b.n);
  const intakeReady = (ready.find(r=>r.id==='r_intake')||{}).done;
  const strategies = order.map(s => {
    const stObj = (s.status||{})[mk]||{};
    const lead = (D.measures||[]).filter(m=>m.fa===s.id);
    const open = ui.support[s.id]!==undefined ? ui.support[s.id] : mine.includes(s.id);
    const rows = s.measures.map(sm => {
      const t = num((sm.targets||{})[mk]); const a = G.measureActual(sm, mk, auto);
      let ytdA=0, ytdT=0; G.MONTHS.forEach(m2=>{ if(m2>mk) return; const x=G.measureActual(sm,m2,auto); if(x!=null) ytdA+=x; const y=num((sm.targets||{})[m2]); if(y!=null) ytdT+=y; });
      const st = t==null ? 'notarget' : a==null ? 'nodata' : a>=t ? 'met' : 'behind';
      return `<tr><td data-l="Measure">${esc(sm.name)}${sm.auto?' <span class="tg-auto" title="Counted from BD Leads">auto · Leads</span>':''}</td>
        <td data-l="${esc(G.monthLabel(mk))} target">${ed?`<input type="number" step="any" min="0" data-gp="mt" data-s="${s.id}" data-m="${sm.id}" value="${t==null?'':t}" aria-label="Target">`:(t==null?'—':t)}
          ${ed && t!=null && mi<11?`<button type="button" class="gp-fill" data-fill="${s.id}|${sm.id}" title="Use this target for every later month">→ rest of year</button>`:''}</td>
        <td data-l="${esc(G.monthLabel(mk))} actual">${sm.auto||!ed ? `<b>${a==null?'—':a}</b>` : `<input type="number" step="any" min="0" data-gp="ma" data-s="${s.id}" data-m="${sm.id}" value="${a==null?'':a}" aria-label="Actual">`}</td>
        <td data-l="Year to date">${ytdA.toLocaleString('en-US')}${ytdT?` <span class="tg-note">of ${ytdT.toLocaleString('en-US')}</span>`:''}</td>
        <td data-l=""><span class="tg-pill tg-${st}">${{met:'Met',behind:'Below',nodata:'No actual',notarget:'No target'}[st]}</span></td></tr>`;
    }).join('');
    return `<div class="gp-strat${mine.includes(s.id)?' gp-mine':''}">
      <div class="gp-strat-hd"><div><div class="gp-n">Strategy ${s.n}${mine.includes(s.id)?` <span class="gp-yours">${esc(opts.mineLabel||'Yours')}</span>`:''}</div>
        <h4>${esc(s.name)}</h4><div class="tg-note">${esc(s.what)} · Moves: ${esc(s.sources)}</div></div>
        <div class="gp-owner"><label class="tg-lbl">Owner${ed?'':''}<input type="text" data-gp="owner" data-s="${s.id}" value="${esc(s.owner)}" placeholder="${esc(s.suggested?'Suggested: '+s.suggested:'Not named yet')}" ${ed?'':'disabled'}></label>
          <label class="tg-lbl">${esc(G.monthLabel(mk))} status<select data-gp="status" data-s="${s.id}" ${ed?'':'disabled'}><option value="">Not marked</option>${G.STRATEGY_STATUSES.map(o=>`<option${o===stObj.status?' selected':''}>${o}</option>`).join('')}</select></label>
          ${stObj.status?`<span class="tg-pill tg-${STAT_CLS[stObj.status]}">${esc(stObj.status)}</span>`:''}</div></div>
      ${s.needsHowHeard && !intakeReady ? `<div class="gp-warn">Not measurable yet: intake has to ask every new referral how they heard about Thrive (see “Before January”).</div>` : ''}
      <div class="tg-scroll"><table class="tg-table tg-stack gp-mt"><thead><tr><th>Monthly measure</th><th>${esc(G.monthLabel(mk))} target</th><th>${esc(G.monthLabel(mk))} actual</th><th>Year to date</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      ${(stObj.status==='At risk'||stObj.status==='Behind'||stObj.note)?`<label class="tg-lbl gp-plan">Corrective plan / note for ${esc(G.monthLabel(mk))}<textarea data-gp="statusNote" data-s="${s.id}" ${ed?'':'disabled'}>${esc(stObj.note)}</textarea></label>`:''}
      <div class="tg-note">${esc(s.note||'')}</div>
      ${lead.length?`<details class="gp-lead" data-support="${s.id}"${open?' open':''}><summary>Leading measures (${lead.length}) · what moves this strategy</summary>${lead.map(m=>measureRow(m, auto, ui, opts)).join('')}</details>`:''}
    </div>`;
  }).join('');

  el.innerHTML = `<div class="gp-bar"><label class="tg-lbl">Month <select data-gp="month">${G.MONTHS.map(m=>`<option value="${m}"${m===mk?' selected':''}>${G.monthLabel(m)}</option>`).join('')}</select></label>
      <span class="tg-note">${esc(D.source||'')}</span></div>
    <div class="gp-tiles">${tiles}</div>${entry}${readyHtml}
    <div class="gp-strats">${strategies}</div>
    <div class="tg-foot">${esc(opts.note||'One 2027 growth plan for the ecosystem: BD and Client Engagement read and edit these same rows.')} Leadership reviews it monthly; strategies that are behind get a corrective plan before the next review.${D.updatedAt?` Last change ${fmtDate(D.updatedAt)}${D.updatedBy?' by '+esc(D.updatedBy):''}.`:''}</div>`;

  if(!el.dataset.gpWired){
    el.dataset.gpWired='1';
    // Redraw, then put the cursor back where it was (Tab after an entry lands on the next field).
    const rerender = () => {
      const a = document.activeElement; let sel = null;
      if(a && el.contains(a) && a.dataset){ sel = Object.keys(a.dataset).map(k=>'[data-'+k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+'="'+String(a.dataset[k]).replace(/"/g,'\\"')+'"]').join(''); a.blur(); }
      G.renderGrowthPlan(el, store, opts); if(opts.onChange) opts.onChange();
      if(sel){ const n = el.querySelector(sel); if(n) n.focus(); }
    };
    el.addEventListener('change', e => {
      const t=e.target, k=t.dataset.gp; if(!k) return;
      const mk=ui.month, v=t.value, who=G.who||'', at=new Date().toISOString();
      const S = d => d.strategies.find(x=>x.id===t.dataset.s);
      if(k==='month'){ ui.month=v; return rerender(); }
      if(k==='hl') store.commit(d => { const h=d.headline.find(x=>x.id===t.dataset.h); h.actuals=h.actuals||{}; const a=h.actuals[mk]=h.actuals[mk]||{bySource:{}}; a.bySource=a.bySource||{};
        if(t.dataset.f==='total') a.total=v; else a.bySource[t.dataset.f]=v; a.by=who; a.at=at; });
      if(k==='owner') store.commit(d => { S(d).owner=v; });
      if(k==='status') store.commit(d => { const s=S(d); s.status=s.status||{}; s.status[mk]=Object.assign(s.status[mk]||{}, { status:v, by:who, at }); });
      if(k==='statusNote') store.commit(d => { const s=S(d); s.status=s.status||{}; s.status[mk]=Object.assign(s.status[mk]||{}, { note:v, by:who, at }); });
      if(k==='mt'||k==='ma') store.commit(d => { const m=S(d).measures.find(x=>x.id===t.dataset.m); const f=k==='mt'?'targets':'actuals'; m[f]=m[f]||{}; if(v==='') delete m[f][mk]; else m[f][mk]=v; });
      if(k==='ready') store.commit(d => { const r=d.readiness.find(x=>x.id===t.dataset.r); r.done=t.checked; r.by=t.checked?who:''; r.at=at; });
      store.flush();
      setTimeout(rerender, 0);
    });
    el.addEventListener('toggle', e => { const d=e.target; if(!d.dataset) return; if(d.dataset.support) ui.support[d.dataset.support]=d.open; if(d.dataset.entry) ui.entryOpen=d.open; }, true);
    el.addEventListener('click', e => {
      const b=e.target.closest('button'); if(!b || !el.contains(b)) return;
      if(b.dataset.fill){ const [sid,mid]=b.dataset.fill.split('|'), mk=ui.month;
        store.commit(d => { const m=d.strategies.find(x=>x.id===sid).measures.find(x=>x.id===mid); const t=m.targets[mk]; G.MONTHS.forEach(m2=>{ if(m2>mk) m.targets[m2]=t; }); }, { now:true });
        return rerender(); }
      onMeasureClick(b, store, ui, rerender);
    });
  }
};
function chart(h, mk){
  const W=300, H=64, pad=2, n=12, bw=(W-pad*2)/n;
  const acts = G.MONTHS.map(m=>G.headlineActual(h,m));
  const max = Math.max(...h.goals, ...acts.filter(x=>x!=null)) * 1.05;
  const y = v => H-4-(v/max)*(H-10);
  const line = h.goals.map((g,i)=>(pad+bw*i+bw/2).toFixed(1)+','+y(g).toFixed(1)).join(' ');
  const bars = acts.map((a,i)=> a==null ? '' : `<rect x="${(pad+bw*i+2).toFixed(1)}" y="${y(a).toFixed(1)}" width="${(bw-4).toFixed(1)}" height="${(H-4-y(a)).toFixed(1)}" rx="1.5" fill="${a>=h.goals[i]?'#2d8c30':'#3c50a0'}" opacity="${G.MONTHS[i]===mk?1:.7}"><title>${G.MONTH_LABELS[i]}: ${fmtH(h,a)} of ${fmtH(h,h.goals[i])}</title></rect>`).join('');
  const sel = G.MONTHS.indexOf(mk);
  return `<svg class="gp-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(h.name)} by month: actual bars against the goal line">
    <rect x="${(pad+bw*sel).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}" fill="#f0c814" opacity=".18"/>${bars}
    <polyline points="${line}" fill="none" stroke="#a52d6d" stroke-width="1.6" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>
    <div class="gp-axis">${G.MONTH_LABELS.map(m=>`<span>${m[0]}</span>`).join('')}</div>`;
}

function measureRow(m, auto, ui, opts){
  const st = G.status(m, auto), l = G.latest(m, auto), pr = G.progress(m, auto);
  const vals = G.sortedVals(m);
  const isOpen = ui.open===m.id, isEdit = ui.editing===m.id;
  const editable = opts.editable!==false;
  const spark = sparkline(m, auto);
  const actions = editable ? `<div class="tg-actions">
      ${m.auto ? '<span class="tg-auto" title="Counted automatically">auto</span>' : `<button type="button" data-act="add" data-id="${esc(m.id)}">${isOpen?'Close':'Add value'}</button>`}
      <button type="button" data-act="edit" data-id="${esc(m.id)}">${isEdit?'Close':'Edit'}</button></div>` : '';
  let extra = '';
  if(isOpen && editable && !m.auto){
    extra += `<div class="tg-form"><label>Value${m.unit&&m.unit.trim()==='%'?' (%)':''} <input type="number" step="any" id="tgv_${esc(m.id)}"></label>
      <label>As of <input type="date" id="tgd_${esc(m.id)}" value="${todayIso()}"></label>
      <button type="button" class="tg-primary" data-act="saveval" data-id="${esc(m.id)}">Save value</button>
      ${vals.length?`<div class="tg-hist">${vals.slice(-8).reverse().map(v=>`<span>${fmtDate(v.p)}: <b>${fmtNum(v.v,m.unit)}</b>${v.by?' · '+esc(v.by):''} <button type="button" class="tg-x" title="Remove this value" data-act="delval" data-id="${esc(m.id)}" data-p="${esc(v.p)}" data-at="${esc(v.at||'')}">✕</button></span>`).join('')}</div>`:''}</div>`;
  }
  if(isEdit && editable){
    extra += `<div class="tg-form tg-edit">
      <label>Baseline <input type="number" step="any" id="tgb_${esc(m.id)}" value="${esc(m.baseline)}"></label>
      <label class="tg-wide">Baseline note <input type="text" id="tgbn_${esc(m.id)}" value="${esc(m.baselineNote)}"></label>
      <label>2027 target <input type="number" step="any" id="tgt_${esc(m.id)}" value="${esc(m.target)}"></label>
      <label>Owner <select id="tgo_${esc(m.id)}">${G.OWNERS.map(o=>`<option${o===m.owner?' selected':''}>${esc(o)}</option>`).join('')}</select></label>
      <label>Reviewed <select id="tgc_${esc(m.id)}">${['Daily','Weekly','Monthly','Quarterly'].map(o=>`<option${o===m.cadence?' selected':''}>${o}</option>`).join('')}</select></label>
      <label class="tg-wide">Source <input type="text" id="tgs_${esc(m.id)}" value="${esc(m.source)}"></label>
      <button type="button" class="tg-primary" data-act="savedef" data-id="${esc(m.id)}">Save</button></div>`;
  }
  return `<div class="tg-row${m.headline?' tg-is-headline':''}">
    <div class="tg-name"><div>${esc(m.name)}</div><div class="tg-meta"><span class="tg-owner tg-o-${esc(String(m.owner).toLowerCase().replace(/[^a-z]/g,''))}">${esc(m.owner)}</span> ${esc(m.cadence||'')} · ${esc(m.source||'')}</div></div>
    <div class="tg-num"><div class="tg-lbl">Baseline</div><b>${fmtNum(m.baseline,m.unit)}</b><div class="tg-note">${esc(m.baselineNote||'')}</div></div>
    <div class="tg-num"><div class="tg-lbl">Latest</div><b>${l?fmtNum(l.v,m.unit):'—'}</b><div class="tg-note">${l&&l.p?fmtDate(l.p):''}${m.auto&&l?' · from Leads':''} ${spark}</div></div>
    <div class="tg-num"><div class="tg-lbl">2027 target</div><b>${fmtNum(m.target,m.unit)}</b>${pr!=null?`<div class="tg-bar" title="${Math.round(pr*100)}% of the way from baseline to target"><i style="width:${Math.round(pr*100)}%"></i></div>`:''}</div>
    <div class="tg-st"><span class="tg-pill tg-${st.key}">${esc(st.label)}</span></div>
    ${actions}
    ${extra?`<div class="tg-extra">${extra}</div>`:''}
  </div>`;
}
function sparkline(m, auto){
  const v = G.sortedVals(m).map(x=>num(x.v)).filter(x=>x!=null);
  if(v.length<2) return '';
  const t = num(m.target);
  const lo=Math.min(...v, t==null?Infinity:t), hi=Math.max(...v, t==null?-Infinity:t), r=hi-lo||1, W=64, H=18;
  const pts=v.map((a,i)=>(i/(v.length-1)*W).toFixed(1)+','+(H-2-(a-lo)/r*(H-4)).toFixed(1)).join(' ');
  const ty = t==null?null:(H-2-(t-lo)/r*(H-4)).toFixed(1);
  return `<svg class="tg-spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${ty!=null?`<line x1="0" x2="${W}" y1="${ty}" y2="${ty}" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="3 3"/>`:''}<polyline points="${pts}" fill="none" stroke="#3c50a0" stroke-width="2"/></svg>`;
}
function onMeasureClick(b, store, ui, rerender){
  const id = b.dataset.id; const act = b.dataset.act; if(!act) return;
  if(act==='add'){ ui.open = ui.open===id ? null : id; ui.editing=null; return rerender(); }
  if(act==='edit'){ ui.editing = ui.editing===id ? null : id; ui.open=null; return rerender(); }
  if(act==='saveval'){
    const v = document.getElementById('tgv_'+id).value, p = document.getElementById('tgd_'+id).value || todayIso();
    if(v===''){ alert('Enter a value first.'); return; }
    const rec = { p, v:String(v), by:G.who||'', at:new Date().toISOString() };
    store.commit(d => { const m=d.measures.find(x=>x.id===id); if(m){ m.vals=(m.vals||[]).filter(x=>x.p!==p); m.vals.push(rec); } }, { now:true });
    ui.open = null; return rerender();
  }
  if(act==='delval'){
    if(!confirm('Remove the '+fmtDate(b.dataset.p)+' value?')) return;
    const p=b.dataset.p;
    store.commit(d => { const m=d.measures.find(x=>x.id===id); if(m) m.vals=(m.vals||[]).filter(x=>x.p!==p); }, { now:true });
    return rerender();
  }
  if(act==='savedef'){
    const g = k => document.getElementById(k+id).value;
    const patch = { baseline:g('tgb_').trim(), baselineNote:g('tgbn_').trim(), target:g('tgt_').trim(), owner:g('tgo_'), cadence:g('tgc_'), source:g('tgs_').trim() };
    store.commit(d => { const m=d.measures.find(x=>x.id===id); if(m) Object.assign(m, patch); }, { now:true });
    ui.editing = null; return rerender();
  }
}

// ---------------------------------------------------------------------------
// Rendering: partner reviews (shared BD + Client Engagement table)
//   opts { klip: rows, klipDate, leads: [], side: 'bd'|'engagement', onChange }
// ---------------------------------------------------------------------------
G.renderPartners = function(el, store, opts){
  opts = opts || {};
  if(!el || !store.data) return;
  if(el.contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const rows = store.data.rows || [];
  const today = todayIso();
  const body = rows.map(r => {
    const k = G.klipSummary(r, opts.klip);
    const lead = (opts.leads||[]).find(l => G.klipRowsFor(r, [{org:l.org}]).length);
    const nextLate = r.next && r.next < today && r.status!=='Closed';
    const dueLate = r.due && r.due < today && !['Moved','Closed'].includes(r.status);
    const f = (key, label, type, w) => `<td data-l="${esc(label)}"${w?` style="width:${w}"`:''}>${
      type==='area' ? `<textarea data-pr="${esc(r.id)}" data-k="${key}" aria-label="${esc(label)}">${esc(r[key])}</textarea>`
      : type==='quad' ? `<select data-pr="${esc(r.id)}" data-k="${key}" aria-label="${esc(label)}">${G.QUADRANTS.map(o=>`<option${o===r[key]?' selected':''}>${esc(o)}</option>`).join('')}</select>`
      : type==='status' ? `<select data-pr="${esc(r.id)}" data-k="${key}" aria-label="${esc(label)}">${G.REVIEW_STATUSES.map(o=>`<option${o===r[key]?' selected':''}>${esc(o)}</option>`).join('')}</select>`
      : `<input type="${type||'text'}" data-pr="${esc(r.id)}" data-k="${key}" value="${esc(r[key])}" aria-label="${esc(label)}">`}</td>`;
    return `<tr>
      <td data-l="Partner" style="width:13%"><input type="text" data-pr="${esc(r.id)}" data-k="name" value="${esc(r.name)}" aria-label="Partner" class="tg-strong">
        <div class="tg-note">${k ? `Klip: <b>${k.allTime.toLocaleString()}</b> referred · <b>${Math.round(k.rate*100)}%</b> engaged · <b>$${Math.round(k.charge).toLocaleString()}</b> billed${k.sources>1?' · '+k.sources+' sources':''}` : 'No Klip match'}${lead?`<br>Lead: ${esc(lead.status||'New')}${lead.owner?' · '+esc(lead.owner):''}`:''}</div>
        <details class="tg-match"><summary>match</summary><input type="text" data-pr="${esc(r.id)}" data-k="match" value="${esc(r.match)}" aria-label="Klip match words" placeholder="e.g. UH|University Hospitals"></details></td>
      ${f('quadrant','Quadrant','quad','9%')}
      ${f('numbers','Workbook / deck numbers','area')}
      ${f('breaks','Where it breaks','area')}
      ${f('ours','Thrive’s change','area')}
      ${f('theirs','Partner’s change','area')}
      <td data-l="Owners" style="width:9%"><input type="text" data-pr="${esc(r.id)}" data-k="bdOwner" value="${esc(r.bdOwner)}" placeholder="BD owner" aria-label="BD owner"><input type="text" data-pr="${esc(r.id)}" data-k="owner" value="${esc(r.owner)}" placeholder="Change owner" aria-label="Change owner" style="margin-top:4px"></td>
      <td data-l="Dates" style="width:10%"><label class="tg-mini">Change due${dueLate?' <b class="tg-late">late</b>':''}<input type="date" data-pr="${esc(r.id)}" data-k="due" value="${esc(r.due)}"></label><label class="tg-mini">Next meeting${nextLate?' <b class="tg-late">past</b>':''}<input type="date" data-pr="${esc(r.id)}" data-k="next" value="${esc(r.next)}"></label></td>
      ${f('status','Status','status','9%')}
      <td style="width:34px"><button type="button" class="tg-x" data-prdel="${esc(r.id)}" aria-label="Delete ${esc(r.name)}">✕</button></td>
    </tr>`;
  }).join('');
  el.innerHTML = `<div class="tg-scroll"><table class="tg-table tg-stack"><thead><tr>
      <th>Partner</th><th>Quadrant</th><th>Workbook / deck numbers</th><th>Where it breaks</th><th>Thrive’s change</th><th>Partner’s change</th><th>Owners</th><th>Dates</th><th>Status</th><th></th></tr></thead>
      <tbody>${body || '<tr><td colspan="10" class="tg-empty">No partner reviews yet.</td></tr>'}</tbody></table></div>
    <div class="tg-row-actions"><button type="button" data-pradd="1">Add partner</button></div>
    <div class="tg-foot">Aggregate counts only. Discussing an individual client needs consent under 42 CFR Part 2 and the right agreement with that partner. Klip numbers come from the referral-source snapshot${opts.klipDate?' through '+esc(opts.klipDate):''}; “match” sets which Klip sources count toward the partner. BD and Client Engagement edit this same list.</div>`;
  if(!el.dataset.prWired){
    el.dataset.prWired = '1';
    const timers = {};
    el.addEventListener('input', e => {
      const t = e.target; if(!t.dataset.pr) return;
      const id=t.dataset.pr, k=t.dataset.k, v=t.value;
      store.commit(d => { const r=(d.rows||[]).find(x=>x.id===id); if(r){ r[k]=v; r.updatedBy=G.who||''; r.updatedAt=new Date().toISOString(); } });
      if(t.tagName==='SELECT' || t.type==='date'){ clearTimeout(timers[id]); if(opts.onChange) opts.onChange(); }
    });
    el.addEventListener('focusout', () => { setTimeout(()=>{ if(!el.contains(document.activeElement)) { G.renderPartners(el, store, opts); if(opts.onChange) opts.onChange(); } }, 0); });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if(!b) return;
      if(b.dataset.pradd){ G.addPartner(store, {}); G.renderPartners(el, store, opts); if(opts.onChange) opts.onChange(); const inp=el.querySelector('tbody tr:last-child input'); if(inp) inp.focus(); }
      if(b.dataset.prdel){ const r=(store.data.rows||[]).find(x=>x.id===b.dataset.prdel); if(!r || !confirm('Remove the partner review for '+(r.name||'this partner')+'?')) return;
        store.commit(d => { d.rows=(d.rows||[]).filter(x=>x.id!==b.dataset.prdel); }, { now:true }); G.renderPartners(el, store, opts); if(opts.onChange) opts.onChange(); }
    });
  }
};
G.addPartner = function(store, fields){
  const row = Object.assign({ id:G.newId('pr'), name:'', match:'', quadrant:'Develop', numbers:'', breaks:'', ours:'', theirs:'', owner:'', due:'', next:'', bdOwner:'', status:'Planned', notes:'', createdBy:G.who||'', createdAt:new Date().toISOString() }, fields||{});
  store.commit(d => { d.rows = d.rows || []; d.rows.push(JSON.parse(JSON.stringify(row))); }, { now:true });
  return row;
};
G.partnerFor = function(store, orgName){
  const rows = (store && store.data && store.data.rows) || [];
  return rows.find(r => G.klipRowsFor(r, [{org:orgName}]).length || norm(r.name)===norm(orgName)) || null;
};
G.upcoming = function(store, days){
  const rows = (store && store.data && store.data.rows) || [];
  const t = todayIso(); const lim = new Date(); lim.setDate(lim.getDate()+(days||7));
  const limIso = lim.getFullYear()+'-'+String(lim.getMonth()+1).padStart(2,'0')+'-'+String(lim.getDate()).padStart(2,'0');
  const out = [];
  rows.forEach(r => {
    if(r.status==='Closed') return;
    if(r.next && r.next<=limIso) out.push({ kind:'meeting', date:r.next, late:r.next<t, row:r });
    if(r.due && r.due<=limIso && !['Moved'].includes(r.status)) out.push({ kind:'change', date:r.due, late:r.due<t, row:r });
  });
  return out.sort((a,b)=>a.date.localeCompare(b.date));
};

// ---------------------------------------------------------------------------
// Styles. Uses the ecosystem's CSS variables (--thrive-blue, --rule, ...),
// so the scorecard looks the same in every hub that includes this file.
// ---------------------------------------------------------------------------
function injectCss(){
  if(document.getElementById('thrive-goals-css')) return;
  const s = document.createElement('style'); s.id='thrive-goals-css';
  s.textContent = `
.tg-top{display:flex;flex-wrap:wrap;gap:14px;align-items:stretch;padding:14px 16px;border-bottom:1px solid var(--rule,#e6dfd2)}
.tg-headline{flex:1 1 420px;background:#eef0f8;border-radius:8px;padding:12px 14px;border-left:4px solid var(--thrive-yellow,#f0c814)}
.tg-hl-lbl{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--thrive-blue,#3c50a0);font-weight:700}
.tg-hl-name{font-family:'Fraunces',Georgia,serif;font-size:17px;color:var(--ink,#1a2861);margin:2px 0 6px;line-height:1.3}
.tg-hl-row{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;font-size:13px;color:var(--ink-soft,#3e4a78)}
.tg-hl-row b{font-family:'Fraunces',Georgia,serif;font-size:20px;color:var(--ink,#1a2861);font-weight:500}
.tg-arrow{color:var(--muted,#8089a8)}
.tg-counts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.tg-count{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:84px}
.tg-count b{font-family:'Fraunces',Georgia,serif;font-size:22px;font-weight:500;color:var(--ink,#1a2861)}
.tg-toggle{display:flex;gap:0;align-self:center;border:1px solid var(--rule-strong,#cdc4b2);border-radius:6px;overflow:hidden}
.tg-toggle button{border:0;background:transparent;padding:7px 12px;font:600 12px 'IBM Plex Sans',system-ui,sans-serif;color:var(--ink-soft,#3e4a78);cursor:pointer}
.tg-toggle button.on{background:var(--thrive-blue,#3c50a0);color:#fff}
.tg-pill{display:inline-block;font-size:10.5px;font-weight:700;padding:2px 9px;border-radius:10px;white-space:nowrap;letter-spacing:.02em}
.tg-met{background:var(--good-bg,#dcf0dc);color:var(--good,#2d8c30)} .tg-moving{background:#e9ecf7;color:var(--thrive-blue,#3c50a0)}
.tg-behind{background:var(--bad-bg,#f4dae8);color:var(--bad,#a52d6d)} .tg-nodata{background:#eee9dc;color:var(--ink-soft,#3e4a78)}
.tg-notarget{background:var(--warn-bg,#fbf0c4);color:var(--warn,#a07e0a)}
.tg-fa-hd{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--thrive-blue,#3c50a0);font-weight:700;padding:10px 16px 8px;background:#faf6ee;border-bottom:1px solid var(--rule,#e6dfd2)}
.tg-fa-lead{letter-spacing:.04em;text-transform:none;color:var(--muted,#8089a8);font-weight:500}
.tg-row{display:grid;grid-template-columns:minmax(0,2.3fr) repeat(3,minmax(0,1fr)) 108px 150px;gap:10px;align-items:start;padding:11px 16px;border-bottom:1px solid var(--rule,#e6dfd2);font-size:13px}
.tg-row.tg-is-headline{background:#fffdf3}
.tg-name>div:first-child{font-weight:600;color:var(--ink,#1a2861);line-height:1.35}
.tg-meta{font-size:11px;color:var(--muted,#8089a8);margin-top:3px}
.tg-owner{display:inline-block;font-size:10px;font-weight:700;border-radius:4px;padding:1px 6px;background:#eee9dc;color:var(--ink-soft,#3e4a78);margin-right:4px}
.tg-o-bd{background:#fbf0c4;color:#7a5f00} .tg-o-shared{background:#e9ecf7;color:var(--thrive-blue,#3c50a0)} .tg-o-clientengagement{background:#dcf0dc;color:#1f6e22}
.tg-lbl{font-size:9.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted,#8089a8);font-weight:600}
.tg-num b{font-family:'Fraunces',Georgia,serif;font-size:18px;font-weight:500;color:var(--ink,#1a2861)}
.tg-note{font-size:11px;color:var(--muted,#8089a8);line-height:1.35;margin-top:2px}
.tg-bar{height:6px;background:#eee9dc;border-radius:4px;margin-top:6px;overflow:hidden}.tg-bar i{display:block;height:100%;background:var(--thrive-blue,#3c50a0);border-radius:4px}
.tg-spark{vertical-align:middle;margin-left:4px}
.tg-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.tg-actions button,.tg-row-actions button,.tg-form button{background:transparent;border:1px solid var(--rule-strong,#cdc4b2);border-radius:5px;padding:5px 10px;font:600 11.5px 'IBM Plex Sans',system-ui,sans-serif;color:var(--ink-soft,#3e4a78);cursor:pointer;min-height:30px}
.tg-actions button:hover,.tg-row-actions button:hover{background:#f1ead9;color:var(--ink,#1a2861)}
.tg-form button.tg-primary{background:var(--thrive-blue,#3c50a0);border-color:var(--thrive-blue,#3c50a0);color:#fff}
.tg-auto{font-size:10.5px;color:var(--muted,#8089a8);border:1px dashed var(--rule-strong,#cdc4b2);border-radius:5px;padding:4px 8px}
.tg-extra{grid-column:1/-1}
.tg-form{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;background:#faf6ee;border-radius:6px;padding:10px 12px}
.tg-form label{display:flex;flex-direction:column;gap:3px;font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--ink-soft,#3e4a78)}
.tg-form label.tg-wide{flex:1 1 220px}
.tg-form input,.tg-form select,.tg-table input,.tg-table select,.tg-table textarea{font:13px 'IBM Plex Sans',system-ui,sans-serif;border:1px solid var(--rule-strong,#cdc4b2);border-radius:5px;padding:6px 8px;background:#fdfbf6;color:var(--ink,#1a2861);width:100%;min-width:0}
.tg-form input[type=number]{width:110px}
.tg-hist{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--ink-soft,#3e4a78)}
.tg-x{background:transparent;border:0;color:var(--muted,#8089a8);cursor:pointer;font-size:12px;padding:2px 6px}
.tg-x:hover{color:var(--bad,#a52d6d)}
.tg-foot{font-size:11.5px;color:var(--muted,#8089a8);padding:10px 16px;line-height:1.5}
.tg-empty{padding:22px;text-align:center;color:var(--muted,#8089a8)}
.tg-scroll{overflow-x:auto}
.tg-table{width:100%;border-collapse:collapse;font-size:13px}
.tg-table th{text-align:left;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-soft,#3e4a78);font-weight:600;padding:9px 6px;border-bottom:1px solid var(--rule-strong,#cdc4b2);background:#faf6ee;white-space:nowrap}
.tg-table td{padding:7px 6px;border-bottom:1px solid var(--rule,#e6dfd2);vertical-align:top}
.tg-table textarea{min-height:58px;resize:vertical}
.tg-strong{font-weight:600}
.tg-mini{display:block;font-size:10px;color:var(--muted,#8089a8);font-weight:600;margin-bottom:4px}
.tg-late{color:var(--bad,#a52d6d)}
.tg-match summary{font-size:10.5px;color:var(--muted,#8089a8);cursor:pointer;margin-top:4px}
.tg-row-actions{padding:10px 16px 0}
button:focus-visible,.tg-table input:focus-visible,.tg-table select:focus-visible,.tg-table textarea:focus-visible{outline:3px solid var(--thrive-yellow,#f0c814);outline-offset:1px}
.gp-bar{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid var(--rule,#e6dfd2)}
.gp-bar select{margin-left:6px;font:13px 'IBM Plex Sans',sans-serif;border:1px solid var(--rule-strong,#cdc4b2);border-radius:5px;padding:5px 8px;background:#fdfbf6;color:var(--ink,#1a2861)}
.gp-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:14px;padding:14px 16px}
.gp-tile{background:#eef0f8;border-radius:8px;padding:12px 14px;border-left:4px solid var(--thrive-yellow,#f0c814)}
.gp-big{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:baseline;margin:4px 0 6px;font-size:12px;color:var(--ink-soft,#3e4a78)}
.gp-big b{font-family:'Fraunces',Georgia,serif;font-size:24px;font-weight:500;color:var(--ink,#1a2861)}
.gp-chart{width:100%;height:64px;margin-top:8px;display:block}
.gp-axis{display:grid;grid-template-columns:repeat(12,1fr);font:9.5px 'IBM Plex Mono',monospace;color:var(--muted,#8089a8);text-align:center}
.gp-entry{margin:0 16px 12px;background:#faf6ee;border-radius:8px;padding:10px 14px}
.gp-entry summary{cursor:pointer;font-weight:600;font-size:13px;color:var(--thrive-blue,#3c50a0)}
.gp-entry-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px;margin:10px 0}
.gp-src{display:grid;grid-template-columns:minmax(0,1fr) 140px;gap:8px;align-items:center;font-size:12.5px;color:var(--ink-soft,#3e4a78);padding:3px 0}
.gp-total{font-weight:700;color:var(--ink,#1a2861);border-top:1px solid var(--rule,#e6dfd2);margin-top:4px;padding-top:6px}
.gp-src input,.gp-owner input,.gp-owner select,.gp-plan textarea{font:13px 'IBM Plex Sans',sans-serif;border:1px solid var(--rule-strong,#cdc4b2);border-radius:5px;padding:6px 8px;background:#fdfbf6;color:var(--ink,#1a2861);width:100%}
.gp-ready{margin:0 16px 14px;padding:10px 14px;border:1px dashed var(--rule-strong,#cdc4b2);border-radius:8px}
.gp-check{display:flex;gap:9px;align-items:flex-start;padding:4px 0;font-size:13px;cursor:pointer}
.gp-check input{width:17px;height:17px;margin-top:2px;flex:none;accent-color:var(--thrive-blue,#3c50a0)}
.gp-check.done>span{color:var(--muted,#8089a8);text-decoration:line-through}
.gp-strats{display:flex;flex-direction:column;gap:14px;padding:0 16px 6px}
.gp-strat{border:1px solid var(--rule,#e6dfd2);border-radius:8px;padding:12px 14px;background:#fff}
.gp-strat.gp-mine{border-left:4px solid var(--thrive-blue,#3c50a0)}
.gp-strat-hd{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:flex-start;margin-bottom:8px}
.gp-strat-hd h4{font-family:'Fraunces',Georgia,serif;font-weight:500;font-size:17px;margin:1px 0 2px;color:var(--ink,#1a2861)}
.gp-n{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--thrive-blue,#3c50a0);font-weight:700}
.gp-yours{background:var(--thrive-blue,#3c50a0);color:#fff;border-radius:8px;padding:1px 7px;letter-spacing:.04em;margin-left:4px}
.gp-owner{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;flex:0 1 460px}
.gp-owner label{display:flex;flex-direction:column;gap:3px;flex:1 1 180px}
.gp-warn{background:var(--warn-bg,#fbf0c4);color:var(--warn,#a07e0a);border-radius:6px;padding:6px 10px;font-size:12px;margin-bottom:8px}
.gp-mt input{max-width:120px}
.gp-fill{display:block;margin-top:3px;background:transparent;border:0;color:var(--thrive-blue,#3c50a0);font:600 10.5px 'IBM Plex Sans',sans-serif;cursor:pointer;padding:2px 0}
.gp-plan{display:flex;flex-direction:column;gap:3px;margin-top:8px}
.gp-lead{margin-top:8px;border-top:1px solid var(--rule,#e6dfd2);padding-top:6px}
.gp-lead summary{cursor:pointer;font-size:12.5px;font-weight:600;color:var(--ink-soft,#3e4a78);padding:4px 0}
.gp-lead .tg-row{padding-left:0;padding-right:0}
@media (max-width:900px){
  .tg-row{grid-template-columns:repeat(3,minmax(0,1fr))}
  .tg-name{grid-column:1/-1} .tg-st{grid-column:1/2} .tg-actions{grid-column:2/-1}
  .tg-stack thead{display:none} .tg-stack tr{display:grid;padding:10px 0;border-bottom:1px solid var(--rule,#e6dfd2)}
  .tg-stack td{display:block;border:0;width:auto !important;padding:3px 0} .tg-stack td[data-l]::before{content:attr(data-l);display:block;font-size:10px;color:var(--muted,#8089a8);font-weight:600;text-transform:uppercase;letter-spacing:.06em}
}`;
  document.head.appendChild(s);
}

window.ThriveGoals = G;
})();
