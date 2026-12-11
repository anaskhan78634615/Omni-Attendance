const baseNormalize=d=>({...d,teachers:d?.teachers||[],schedules:d?.schedules||[],exceptions:d?.exceptions||[],holidays:d?.holidays||[]});
export const day=(s,n=0)=>{let d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const weekday=date=>new Date(date+'T12:00:00Z').getUTCDay();
const applies=(s,date)=>date>=s.from&&(!s.to||date<=s.to)&&s.days.includes(weekday(date));
const versions=s=>[...(s.history||[]).map(h=>({...h,id:s.id})),s];
const templates=data=>data.schedules.flatMap(versions);
function occurrence(data,s,date){const key=s.id+'@'+date,e=data.exceptions.find(x=>x.key===key)||{},x={...s,...e,key,date:e.date||date,originalDate:date};x.status=e.status==='Cancelled'?'Cancelled':data.lectures.some(l=>l.scheduleKey===key)?'Completed':data.holidays.some(h=>h.date===x.date)?'Holiday':'Scheduled';return x}
export function occurrences(data,from,to){let out=[];for(let date=from;date<=to;date=day(date,1))for(const s of templates(data))if(applies(s,date))out.push(occurrence(data,s,date));return out}
export function range(data,from,to){const out=new Map(occurrences(data,from,to).map(x=>[x.key,x]));for(const e of data.exceptions){const i=e.key.lastIndexOf('@'),date=e.key.slice(i+1),s=templates(data).find(s=>s.id===e.key.slice(0,i)&&applies(s,date));if(s&&applies(s,date)&&e.date>=from&&e.date<=to)out.set(e.key,occurrence(data,s,date))}return [...out.values()].filter(x=>x.date>=from&&x.date<=to&&(!x.deletedOn||x.date<x.deletedOn||x.status==='Completed')).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))}
const overlaps=(a,b)=>a.start<b.end&&b.start<a.end&&(a.teacherId===b.teacherId||(a.batchId===b.batchId&&a.classId===b.classId));
export const conflict=(a,b)=>a.key!==b.key&&a.date===b.date&&overlaps(a,b)&&!['Cancelled','Holiday'].includes(a.status)&&!['Cancelled','Holiday'].includes(b.status);
export function validate(data,focus){const schedules=templates(data).map(s=>s.deletedOn?{...s,to:[s.to,day(s.deletedOn,-1)].filter(Boolean).sort()[0]}:s);for(let i=0;i<schedules.length;i++)for(let j=i+1;j<schedules.length;j++){const a=schedules[i],b=schedules[j];if(a.id===b.id|| (focus&&a.id!==focus&&b.id!==focus))continue;if(!overlaps(a,b))continue;const from=[a.from,b.from].sort().at(-1),to=[a.to,b.to].filter(Boolean).sort()[0];for(let n=0;n<7;n++){let date=day(from,n);if(to&&date>to)break;if(applies(a,date)&&applies(b,date))return true}}
// Exceptions may move a lecture outside its original weekday or date range.
for(const date of new Set(data.exceptions.map(e=>e.date).filter(Boolean))){const list=range(data,date,date);if(list.some((a,i)=>list.slice(i+1).some(b=>conflict(a,b)&&(!focus||a.id===focus||b.id===focus))))return true}return false}

export const subjectKey = s => String(s??'').trim().replace(/\s+/g,' ').toLowerCase();
export function normalize(raw){
 const d=structuredClone(baseNormalize(raw)); const ids=new Map(), names=new Map(), classes=new Map();
 d.subjects=(d.subjects||[]).filter(s=>{classes.set(s.id,s.classId);const k=subjectKey(s.name);if(k&&names.has(k)){ids.set(s.id,names.get(k));return false}names.set(k,s.id);ids.set(s.id,s.id);delete s.classId;return true});
 const remap=id=>ids.get(id)||id;
 for(const t of d.topics||[]){if(!t.classId&&classes.get(t.subjectId))t.classId=classes.get(t.subjectId);t.subjectId=remap(t.subjectId)}
 for(const k of ['lectures','schedules','exceptions'])for(const r of d[k]||[])if(r.subjectId)r.subjectId=remap(r.subjectId);
 for(const t of d.teachers)t.subjects=[...new Set((t.subjects||[]).map(remap))];
 // Preserve class context before merging legacy batch IDs.
 const batchClasses=new Map((d.batches||[]).map(b=>[b.id,b.classId]));
 for(const k of ['students','lectures','schedules','exceptions'])for(const r of d[k]||[])if(!r.classId&&batchClasses.get(r.batchId))r.classId=batchClasses.get(r.batchId);
 for(const [master,field] of [['classes','classId'],['batches','batchId']]){
   const seen=new Map(), map=new Map();
   d[master]=(d[master]||[]).filter(r=>{const key=subjectKey(r.name);if(key&&seen.has(key)){map.set(r.id,seen.get(key));return false}if(key)seen.set(key,r.id);if(master==='batches')delete r.classId;return true});
   for(const k of ['students','topics','lectures','schedules','exceptions','teachers','batches'])for(const r of d[k]||[]){if(map.has(r[field]))r[field]=map.get(r[field]);const plural=field+'s';if(Array.isArray(r[plural]))r[plural]=[...new Set(r[plural].map(id=>map.get(id)||id))]}
 }
 return d;
}

// Archive the template to retain historical occurrence keys and attendance.
export function deleteSchedule(data,id,date){return {...data,schedules:data.schedules.map(s=>s.id===id?{...s,deletedOn:date}:s)}}

// Keep one master record and stable occurrence keys; retain earlier timetable versions.
export function upsertSchedule(data,fields,editId,newId,date){
 const old=editId?data.schedules.find(s=>s.id===editId&&!s.deletedOn):null;
 if(editId&&!old)throw Error('Schedule no longer exists');
 const effective=old?day(date,1):date;
 const history=old?[...(old.history||[])]:[];
 if(old&&old.from<effective){const {history:ignored,...snapshot}=old;history.push({...snapshot,to:[old.to,day(effective,-1)].filter(Boolean).sort()[0]});}
 const v={...fields,id:old?.id||newId,from:effective,to:null,history};
 const next={...data,schedules:old?data.schedules.map(s=>s.id===editId?v:s):[...data.schedules,v]};
 if(validate(next,v.id))throw Error('Teacher or class/batch schedule conflict');
 return next;
}

// Master timetable is independent of occurrence dates and historical versions.
export function weeklyMaster(data,asOf){
 return data.schedules.filter(s=>!s.deletedOn&&(!s.to||s.to>=asOf)).flatMap(s=>[...new Set((s.days||[]).map(Number))].filter(w=>Number.isInteger(w)&&w>=0&&w<=6).map(w=>({...s,weekday:w,status:'Active',master:true}))).sort((a,b)=>((a.weekday+6)%7)-((b.weekday+6)%7)||a.start.localeCompare(b.start));
}
// Resolve a real occurrence only when a dated action is requested.
export function masterOccurrence(data,row,asOf){
 const start=row.from&&row.from>asOf?row.from:asOf;
 for(let n=0;n<7;n++){const date=day(start,n);if(weekday(date)!==row.weekday)continue;return range(data,date,date).find(x=>x.id===row.id&&x.originalDate===date)||null;}
 return null;
}

// Dashboard: use the current weekly master for today, preserving dated overrides.
export function todaySchedule(data,date){
 const dated=range(data,date,date), out=new Map(dated.map(x=>[x.key,x]));
 const active=new Map(weeklyMaster(data,date).filter(x=>x.weekday===weekday(date)).map(x=>[x.id,x]));
 for(const x of dated){
  if(x.originalDate===date&&!active.has(x.id)&&x.status!=='Completed'&&!data.exceptions.some(e=>e.key===x.key))out.delete(x.key);
 }
 for(const s of active.values()){
  const key=s.id+'@'+date;
  if(out.get(key)?.status==='Completed')continue;
  const x=occurrence(data,s,date);
  if(x.date===date)out.set(key,x);else out.delete(key);
 }
 return [...out.values()].sort((a,b)=>a.start.localeCompare(b.start));
}
