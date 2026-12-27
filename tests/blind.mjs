// One read of each excerpt. Never retry or replace a missing answer in this audit.
import {readFileSync,writeFileSync} from "node:fs";
import {squareUrl} from "../scripts/config.mjs";
const data=JSON.parse(readFileSync("docs/blind.json"));
const src=readFileSync("square/site/reader.js","utf8").replace("./core/plan.js",new URL("../core/plan.js",import.meta.url).href);
const {readNotes,READER}=await import("data:text/javascript,"+encodeURIComponent(src));
const file="docs/blind-results.json";
const axes=["plug","wide","shade"];
const results=[];
if(process.argv.includes("--run")){
 writeFileSync(file,"[]",{flag:"wx"});
 for(let i=0;i<data.length;i+=6){
  const list=data.slice(i,i+6).map(({note},j)=>({name:"Vendor "+(i+j+1),note}));
  let called=false,model=null;
  const read=await readNotes(async(system,user)=>{
   if(called)throw Object.assign(Error("No retry"),{off:true});called=true;
   const r=await fetch(squareUrl+"/v1/chat/completions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({model:READER,messages:[{role:"system",content:system},{role:"user",content:user}]})});
   if(!r.ok)throw Object.assign(Error(String(r.status)),{off:true});
   const a=await r.json();model=a.model;return a.choices[0].message.content;
  },list);
  for(const {name} of list){
   const row=read.got[name];
   const predicted=axes.flatMap(k=>row.questions[k]?["?"+k]:row.needs[k]?[k]:[]);
   results.push({predicted,model,offline:!!row.byWords,why:row.why});
  }
  writeFileSync(file,JSON.stringify(results,null,2)+"\n");
 }
}else results.push(...JSON.parse(readFileSync(file)));
if(data.length!==results.length)throw Error("Incomplete");
let correct=0,missed=0,extra=0,questions=0,asked=0,rightAsk=0,needs=0;
for(const [i,{labels}] of data.entries()){
 const p=results[i].predicted;
 if([...labels].sort().join()===[...p].sort().join())correct++;else console.log(i+1,labels,p);
 for(const k of axes){
  if(labels.includes(k)){needs++;if(!p.includes(k))missed++}
  else if(p.includes(k))extra++;
  if(labels.includes("?"+k)){questions++;if(p.includes("?"+k))rightAsk++}
  if(p.includes("?"+k))asked++;
 }
}
console.log({total:data.length,correct,needs,missed,extra,questions,asked,rightAsk,offline:results.filter(x=>x.offline).length,models:[...new Set(results.map(x=>x.model))]});
