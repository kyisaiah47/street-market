import {slipText} from "../core/bargain.js";
export {weigh} from "../core/bargain.js";
const algorithm={name:"ECDSA",hash:"SHA-256"};
const bytes=s=>new TextEncoder().encode(slipText(s));
export async function sign(terms,privateKey){
 const sig=await crypto.subtle.sign(algorithm,privateKey,bytes(terms));
 return {...terms,sig:btoa(String.fromCharCode(...new Uint8Array(sig)))};
}
export async function check(s,expected,jwk,cap,now=Date.now()){
 try{
  if(!Number.isSafeInteger(s.until)||s.until<=now||!Number.isSafeInteger(cap)||
   !Number.isSafeInteger(s.money)||s.money<0||s.money>cap||
   !["stall","game","deal","from","to"].every(k=>typeof s[k]==="string"&&s[k]&&s[k]===expected[k])||
   s.from===s.to||expected.money!==s.money||!Array.isArray(s.get)||!s.get.every(x=>typeof x==="string")||
   new Set(s.get).size!==s.get.length||slipText(s)!==slipText({...expected,until:s.until}))return false;
  const key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  return await crypto.subtle.verify(algorithm,key,Uint8Array.from(atob(s.sig),c=>c.charCodeAt(0)),bytes(s));
 }catch{return false}
}
