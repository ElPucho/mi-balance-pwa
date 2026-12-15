import type {AppData,Movement} from "./types.ts";
import {parseAmount,dateForMonth} from "./finance.ts";
import {seriesForMovement} from "./planning.ts";

export function calculateEntry(input:string){
 const parts=input.trim().split(/([+-])/);
 if(parts.length===1)return parseAmount(input);
 if(parts.length%2===0)return 0;
 let total=0;
 for(let i=0;i<parts.length;i+=2){
   const value=parseAmount(parts[i].trim());
   if(value<=0||!Number.isSafeInteger(value))return 0;
   total+=parts[i-1]==="-"?-value:value;
 }
 return Number.isSafeInteger(total)?total:0;
}
export function selectedChanges(data:AppData,ids:string[],action:"delete"|"copy"|"amount",target:string,amount:number,now:string):AppData{
 const rows=data.movements.filter(m=>ids.includes(m.id));
 const closed=new Set(data.closings.map(c=>c.month));
 if(!rows.length||rows.length!==ids.length||new Set(rows.map(m=>m.date.slice(0,7))).size!==1)throw Error("Revisa la selección.");
 if(action==="copy"){
   if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(target)||closed.has(target)||rows[0].date.startsWith(target))throw Error("Elige otro mes abierto.");
   const copies=rows.map((m):Movement=>({id:crypto.randomUUID(),date:dateForMonth(m.date,target),kind:m.kind,categoryId:m.categoryId,status:"planned",concept:m.concept,notes:m.notes,amountCents:m.amountCents,createdAt:now,updatedAt:now}));
   return {...data,movements:[...data.movements,...copies]};
 }
 if(action==="amount"&&(!Number.isInteger(amount)||amount<=0||amount>2147483647))throw Error("Revisa el importe.");
 const blocked=new Set(data.closings.flatMap(c=>(c.snapshot.carriedForecasts??[]).map(r=>r.targetMovementId)));
 for(const m of rows)if(closed.has(m.date.slice(0,7))||m.fundingPlanId||blocked.has(m.id)||data.movements.some(x=>x.forecastId===m.id))throw Error("Desmarca meses cerrados, planes, arrastres o previsiones con movimientos aplicados.");
 if(action==="amount")return {...data,movements:data.movements.map(m=>ids.includes(m.id)?{...m,amountCents:amount,updatedAt:now}:m)};
 let settings=data.settings;
 for(const m of rows){
   const series=seriesForMovement(settings,m);
   if(series)settings={...settings,updatedAt:now,recurringSeries:settings.recurringSeries?.map(s=>s.id===series.id?{...s,skipMonths:[...new Set([...s.skipMonths,m.date.slice(0,7)])]}:s)};
 }
 return {...data,settings,movements:data.movements.filter(m=>!ids.includes(m.id))};
}
