// 2022 map p5, rotated clockwise. All occupancies and obstacles are hypothetical.
export function example(){
 const pitches=[19,18,17,16,15,20,21,22,23,24].map((n,i)=>({
 id:String(n), name:String(n), x:90-i%5*20,y:i<5?27:73,plug:n===20,
 closed:n===16, block:n===16?"Tree":"", shade:0
 }));
 pitches.push({id:"lane",name:"Lane",x:50,y:50,closed:true,block:"Fire lane"});
 const stalls=["Seasonal","Daily A","Daily B","Daily C","Daily D","Daily E","Daily F","Daily G","Daily H"].map((name,i)=>({
 id:"d"+i,name,note:i===0?"Stay here":i===1?"Need power":"Any pitch",needs:{plug:i===1,shade:0},stay:i===0,apart:[],why:[]
 }));
 return {dewitt:true,step:2,sample:false,pitches,stalls,text:stalls.map(s=>s.name+": "+s.note).join("\n"),now:Object.fromEntries(stalls.map((s,i)=>[s.id,pitches.filter(p=>!p.closed)[i].id]))};
}
