const baseNormalize=d=>({...d,teachers:d?.teachers||[],schedules:d?.schedules||[],exceptions:d?.exceptions||[],holidays:d?.holidays||[]});
export const day=(s,n=0)=>{let d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export function occurrences(data,from,to){let out=[];for(let date=from;date<=to;date=day(date,1)){for(const s of data.schedules){if(date<s.from||date>s.to||!s.days.includes(new Date(date+'T12:00:00Z').getUTCDay()))continue;let key=s.id+'@'+date,e=data.exceptions.find(x=>x.key===key)||{};let x={...s,...e,key,date:e.date||date,originalDate:date};x.status=e.status==='Cancelled'?'Cancelled':data.lectures.some(l=>l.scheduleKey===key)?'Completed':data.holidays.some(h=>h.date===x.date)?'Holiday':'Scheduled';out.push(x)}}return out}
export function range(data,from,to){let starts=data.schedules.map(s=>s.from);let ends=data.schedules.map(s=>s.to);if(!starts.length)return [];return occurrences(data,[from,...starts].sort()[0],[to,...ends].sort().at(-1)).filter(x=>x.date>=from&&x.date<=to).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))}
export const conflict=(a,b)=>a.key!==b.key&&a.date===b.date&&a.start<b.end&&b.start<a.end&&a.status!=='Cancelled'&&b.status!=='Cancelled'&&a.status!=='Holiday'&&b.status!=='Holiday'&&(a.teacherId===b.teacherId||(a.batchId===b.batchId&&a.classId===b.classId)||(subjectKey(a.room)!==''&&subjectKey(a.room)===subjectKey(b.room)));
export function validate(data){let dates=data.schedules.flatMap(s=>[s.from,s.to]);if(!dates.length)return false;let all=occurrences(data,dates.sort()[0],dates.at(-1));return all.some((a,i)=>all.slice(i+1).some(b=>conflict(a,b)))}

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
