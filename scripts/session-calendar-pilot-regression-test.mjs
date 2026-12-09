import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { load } from 'cheerio';
import { sessionCalendarInfo, sessionCalendarText, writeSessionCalendarFolder } from './session-calendar-pilot.mjs';

const root = process.cwd();
const rows = JSON.parse(fs.readFileSync(path.join(root, 'data/events_catalog.json'))).events;
const reference = [
  ['event-qissa-bi-qissa-swap-a-story', '2026-09-24', '2026-12-31', [4], '17:00:00', '18:30:00', 60, 30],
  ['event-hegra-childrens-tour', '2026-11-27', '2027-01-16', [5, 6], '09:00:00', '11:00:00', 90, 32]
];
let eligible = 0, rejected = 0, fileChecks = 0, linkChecks = 0, parentChecks = 0, rolloverChecks = 0;
const uniqueKeys = new Set();
const futureByEvent = {};
const outputPaths = new Set();
const toIcs = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const read = name => fs.readFileSync(path.join(root, 'dist', name), 'utf8');
function decoded(raw) {
  assert.ok(raw.endsWith('\r\n'), 'calendar must end in CRLF');
  assert.ok(!/(?<!\r)\n|\r(?!\n)/.test(raw), 'no bare CR/LF');
  for (const line of raw.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'line must fit 75 bytes');
  assert.ok(!raw.includes('\uFFFD'), 'Unicode must survive folding');
  const unfolded = raw.replace(/\r\n[ \t]/g, '');
  assert.ok(unfolded.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.equal(unfolded.match(/BEGIN:VEVENT\r\n/g)?.length, 1);
  assert.equal(unfolded.match(/END:VEVENT\r\n/g)?.length, 1);
  const map = new Map();
  for (const line of unfolded.split('\r\n')) {
    const i = line.indexOf(':');
    if (i > 0 && !['BEGIN', 'END'].includes(line.slice(0,i))) {
      const k = line.slice(0,i);
      assert.ok(!map.has(k), 'duplicate field ' + k);
      map.set(k,line.slice(i+1));
    }
  }
  return map;
}
for (const [id,first,last,days,english,arabic,duration,expectedCount] of reference) {
  const event = rows.find(row => row.id === id);
  if (!event) throw new Error('Pilot event missing; retire or revise evidence before using the pilot');
  const expected = new Map();
  for (let t=Date.parse(first+'T00:00:00Z'); t <= Date.parse(last+'T00:00:00Z'); t+=86400000) {
    const day=new Date(t);
    if (!days.includes(day.getUTCDay())) continue;
    for (const [lang,clock] of [['en',english],['ar',arabic]]) {
      const date=day.toISOString().slice(0,10);
      const start=date+'T'+clock+'+03:00';
      expected.set(id+'-'+date+'-'+lang,[start,toIcs(Date.parse(start)+duration*60000)]);
    }
  }
  assert.equal(expected.size, expectedCount);
  assert.equal(event.sessions.length, expectedCount, 'no source rows removed or extra');
  for (const session of event.sessions) {
    const exp = expected.get(session.id); assert.ok(exp, 'source recurrence identity');
    const info = sessionCalendarInfo(event,session); assert.ok(info,session.id);
    assert.equal(info.start,exp[0]); assert.equal(toIcs(info.end),exp[1]);
    assert.ok(!uniqueKeys.has(info.key)); uniqueKeys.add(info.key); eligible++;
    // Stable despite reorder/title changes.
    assert.equal(sessionCalendarInfo({...event,sessions:[...event.sessions].reverse(),title:'renamed'},session).key,info.key);
    const mutations = [
      [{...event,source_url:'https://example.com'},session],
      [event,{...session,source_url:'https://example.com'}],
      [event,{...session,session_type:'attendance-window'}],
      [event,{...session,inferred:true}],
      [event,{...session,source:'event-start-end'}],
      [event,{...session,id:session.id+'-changed'}],
      [event,{...session,starts_at:session.starts_at.slice(0,10)}],
      [event,{...session,ends_at:session.starts_at}],
      [event,{...session,ends_at:session.ends_at.replace('+03:00','Z')}],
      [{...event,sessions:[...event.sessions,session]},session],
      [{...event,starts_at:session.ends_at},session],
      [{...event,ends_at:session.starts_at},session]
    ];
    for(const [e,s] of mutations){assert.equal(sessionCalendarInfo(e,s),null);rejected++;}
    const raw = sessionCalendarText(info,'2026-12-09T18:00:00Z','https://eventme.live/events/'+id+'.html#session-'+session.id);
    const doc=decoded(raw);
    assert.equal(doc.get('DTSTART'),toIcs(info.start));assert.equal(doc.get('DTEND'),exp[1]);
    assert.equal(doc.get('UID'),'session-'+info.key+'@eventme.live');
    assert.match(doc.get('DESCRIPTION'),/not a booking/);
    assert.ok(doc.get('DESCRIPTION').includes(info.source));
    assert.ok(doc.get('SUMMARY').includes(info.lang==='en'?'English':'Arabic'));
    outputPaths.add('events/session-calendars/'+info.key+'.ics');
    if(process.argv.includes('--dist-check')){
      const stored=decoded(read('events/session-calendars/'+info.key+'.ics'));
      for(const k of ['UID','DTSTART','DTEND','SUMMARY','LOCATION','DESCRIPTION','URL'])assert.equal(stored.get(k),doc.get(k),k);
      assert.ok(/^\d{8}T\d{6}Z$/.test(stored.get('DTSTAMP')));fileChecks++;
    }
  }
  if(process.argv.includes('--dist-check')){
    const parent=read('events/'+id+'.ics');
    assert.equal((parent.match(/BEGIN:VEVENT/g)||[]).length,1);
    assert.ok(parent.includes('UID:'+id+'@eventme.live'));
    assert.ok(parent.includes('DTSTART;VALUE=DATE:'+first.replaceAll('-','')));
    assert.ok(!parent.includes('UID:session-'));parentChecks++;
    const stamp=decoded(read('events/session-calendars/'+sessionCalendarInfo(event,event.sessions[0]).key+'.ics')).get('DTSTAMP');
    const buildTime=Date.parse(stamp.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z'));
    const future = event.sessions.filter(s=>Date.parse(s.starts_at)>=buildTime);
    futureByEvent[id]=future.length;
    const linkSets=[];
    for(const locale of ['ar','en']){
      const file=(locale==='en'?'en/':'')+'events/'+id+'.html';
      const html=read(file),$=load(html);
      const expectedIds=new Set(future.map(s=>s.id));
      const seen=new Set();
      assert.equal($('[data-session-item]').length,event.sessions.length);
      for(const link of $('[data-session-calendar]').toArray()){
        const a=$(link),anchor=a.closest('[data-session-item]').attr('id');
        assert.ok(anchor?.startsWith('session-'));
        const sessionId=anchor.slice(8); assert.ok(expectedIds.has(sessionId)); assert.ok(!seen.has(sessionId));
        seen.add(sessionId);
        const s=event.sessions.find(s=>s.id===sessionId),info=sessionCalendarInfo(event,s);
        assert.equal(new URL(a.attr('href'),'https://eventme.live/'+file).pathname,'/events/session-calendars/'+info.key+'.ics');
        assert.equal(a.text().trim(),locale==='ar'?'أضف هذه الجلسة للتقويم (ليس حجزًا)':'Add this session to calendar (not a booking)');
        linkChecks++;
      }
      assert.deepEqual([...seen].sort(),[...expectedIds].sort());linkSets.push([...seen].sort());
      // Run the actual generated agenda script with a tiny DOM and advancing clock.
      // This exercises the build-time and runtime guard without a browser install.
      const script = $('script').toArray().map(n=>$(n).html()||'').find(t=>t.includes('var selectedDay =') && t.includes('[data-session-calendar]'));
      assert.ok(script,'agenda runtime script');
      const startMs=Date.parse(future[0].starts_at), endMs=Date.parse(future[0].ends_at);
      let now=startMs-1, tick;
      const link={hidden:false}, status={textContent:''}, title={textContent:'session'};
      const attrs={'data-start':future[0].starts_at,'data-end':future[0].ends_at,'data-day':future[0].starts_at.slice(0,10)};
      const item={hidden:false,classList:{add(){},remove(){}},getAttribute:k=>attrs[k]||'',
        querySelector:k=>k==='[data-session-calendar]'?link:k==='[data-session-status]'?status:k==='b'?title:null};
      const root={querySelectorAll:k=>k==='[data-session-item]'?[item]:[],querySelector:()=>null};
      const Clock=class extends Date{constructor(...xs){super(...(xs.length?xs:[now]));}static now(){return now}};
      vm.runInNewContext(script,{document:{querySelector:k=>k==='[data-event-agenda]'?root:null},Date:Clock,Intl,
         setInterval:fn=>{tick=fn},clearInterval:()=>{},window:{}});
      assert.equal(link.hidden,false);rolloverChecks++;
      now=startMs;tick();assert.equal(link.hidden,false);rolloverChecks++;
      now=startMs+1;tick();assert.equal(link.hidden,true);rolloverChecks++;
      now=endMs+1;tick();assert.equal(link.hidden,true);rolloverChecks++;

    }
    assert.deepEqual(linkSets[0],linkSets[1]);
  }
}
for(const event of rows.filter(e=>!reference.some(r=>r[0]===e.id)))for(const s of event.sessions||[]){assert.equal(sessionCalendarInfo(event,s),null);rejected++;}
if(process.argv.includes('--dist-check')){
  const newFiles=fs.readdirSync(path.join(root,'dist/events/session-calendars')).filter(n=>n.endsWith('.ics')).map(n=>'events/session-calendars/'+n);
  assert.deepEqual(newFiles.sort(),[...outputPaths].sort());
  for(const n of ['events.ics','feeds/all.ics','feeds/city-alula.ics']){
    const txt=read(n);assert.ok(!txt.includes('UID:session-'));parentChecks++;
  }
}

const folder=fs.mkdtempSync(path.join(os.tmpdir(),'eventlive-session-calendar-'));
let reconciliationChecks=0;
try{
  const e=rows.find(r=>r.id===reference[0][0]);
  const only={...e,sessions:[e.sessions[0]]};
  const info=sessionCalendarInfo(only,only.sessions[0]);
  const stale='f'.repeat(64)+'.ics';
  fs.writeFileSync(path.join(folder,stale),'stale');
  fs.writeFileSync(path.join(folder,'unrelated.txt'),'keep');
  const canonicalFor=(event,session)=>'https://eventme.live/events/'+event.id+'.html#session-'+session.id;
  assert.equal(writeSessionCalendarFolder(folder,[only],'2026-12-09T18:00:00Z',canonicalFor),1);reconciliationChecks++;
  assert.equal(fs.existsSync(path.join(folder,stale)),false);reconciliationChecks++;
  assert.equal(fs.existsSync(path.join(folder,info.key+'.ics')),true);reconciliationChecks++;
  assert.equal(writeSessionCalendarFolder(folder,[],'2026-12-10T18:00:00Z',canonicalFor),0);reconciliationChecks++;
  assert.equal(fs.existsSync(path.join(folder,info.key+'.ics')),false);reconciliationChecks++;
  assert.equal(fs.readFileSync(path.join(folder,'unrelated.txt'),'utf8'),'keep');reconciliationChecks++;
}finally{fs.rmSync(folder,{recursive:true,force:true});}
console.log(JSON.stringify({status:'PASS',eligible,rejected,uniqueUIDs:uniqueKeys.size,fileChecks,linkChecks,parentChecks,rolloverChecks,reconciliationChecks,futureByEvent}));
