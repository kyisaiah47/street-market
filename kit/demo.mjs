import {check,sign} from "./deal.mjs";
const offline=process.argv.includes("--offline");
const terms={game:crypto.randomUUID(),deal:"example",stall:"bread",from:"plug",to:"mid",money:40,get:[]};
let slip,key;
if(offline){
 const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]);
 key=await crypto.subtle.exportKey("jwk",pair.publicKey);
 slip=await sign({...terms,until:Date.now()+60000},pair.privateKey);
}else{
 const site="https://crumb-bakery-ob.kyisaiah47.workers.dev";
 key=await (await fetch(site+"/key.json")).json();
 ({slip}=await (await fetch(site+"/weigh",{method:"POST",body:JSON.stringify({...terms,round:3,met:true})})).json());
}
const results={original:await check(slip,terms,key,40),edited:await check({...slip,money:39},{...terms,money:39},key,40),overBudget:await check(slip,terms,key,39)};
console.log(results);
if(!results.original||results.edited||results.overBudget)process.exitCode=1;
