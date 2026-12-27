import {check,sign} from "../kit/deal.mjs";
import assert from "node:assert/strict";
const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
const key=await crypto.subtle.exportKey("jwk",pair.publicKey);
for(let i=0;i<250;i++){
 const t={game:"demo",deal:String(i),stall:"bread",from:"plug",to:"mid",money:i%41,get:[],until:Date.now()+60000};
 const s=await sign(t,pair.privateKey), cap=t.money;
 assert.ok(await check(s,t,key,cap));
 assert.ok(!await check(s,t,key,cap-1));
 assert.ok(!await check(s,t,key,cap,t.until));
 assert.ok(!await check(s,{...t,deal:"different"},key,cap));
 assert.ok(!await check({...s,to:"gate"},{...t,to:"gate"},key,cap));
}
console.log("250 valid, 1000 invalid checks passed");
