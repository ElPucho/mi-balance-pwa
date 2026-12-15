"use client";
import {createContext,useContext,useEffect,useRef,useState, type ReactNode} from "react";
import {Eye,EyeOff,Cloud,CloudOff,RefreshCw,CloudAlert} from "lucide-react";
import {formatMoney,moveMonth} from "../lib/finance";
import {activeStorageScope,listCloudActions} from "../lib/storage";
import type {CloudState} from "../lib/types";

type Options = {theme:string;size:string;density:string;grouping:"date"|"category";start:"home"|"movements"|"analysis";privacy:boolean;gestures:boolean;motion:boolean;folded:string[]};
const initial:Options={theme:"system",size:"normal",density:"standard",grouping:"date",start:"home",privacy:false,gestures:true,motion:true,folded:[]};
export {initial as defaultOptions};
export function readOptions():Options {
  try{return {...initial,...JSON.parse(localStorage.getItem("balance-ui-1")??"{}")}} catch{return initial}
}
export const Experience=createContext({prefs:initial,change:(_patch:Partial<Options>)=>{void _patch}});
export function useMoney(){
  return useContext(Experience).prefs.privacy ? ()=>"•••• €" : formatMoney;
}
export function Appearance(){
 const {prefs,change}=useContext(Experience);
 const menus = [
 ["theme","Tema",{system:"Sistema",light:"Claro",dark:"Oscuro"}],
 ["size","Texto",{normal:"Normal",large:"Grande",xl:"Extra grande"}],
 ["density","Densidad",{compact:"Compacta",standard:"Estándar",wide:"Amplia"}],
 ["grouping","Organizar movimientos",{date:"Fecha",category:"Grupo"}],
 ["start","Al abrir",{home:"Inicio",movements:"Movimientos",analysis:"Análisis"}]
 ] as const;
 return <section className="section-card options"><h2>Apariencia y comportamiento</h2><p>Preferencias de este dispositivo</p>
 {menus.map(([id,label,items])=><label key={id} className="field"><span>{label}</span><select value={prefs[id]} onChange={e=>change({[id]:e.target.value})}>{Object.entries(items).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>)}
 {([["privacy","Ocultar importes en el resumen y las listas"],["gestures","Gestos de navegación"],["motion","Animaciones"]] as const).map(([key,title])=><label className="toggle-row" key={key}><span>{title}</span><input type="checkbox" checked={prefs[key]} onChange={e=>change({[key]:e.target.checked})}/><i/></label>)}
 <small>Los formularios de edición y las exportaciones muestran los valores reales.</small></section>
}
export function Tools({cloud,sync}:{cloud:CloudState;sync:()=>void}){
 const {prefs,change}=useContext(Experience);
 const [open,setOpen]=useState(false),[count,setCount]=useState(0),[online,setOnline]=useState(true);
 const ref=useRef<HTMLDivElement>(null);
 const [last,setLast]=useState("");
 useEffect(()=>{
  let live=true;
  const scope=activeStorageScope();
  const update=()=>{setOnline(navigator.onLine);if(cloud.mode!=="disabled")void listCloudActions(scope).then(q=>{if(live && scope===activeStorageScope())setCount(q.length)}).catch(()=>{})};
  const frame=requestAnimationFrame(()=>{
    update();
    try{
      const key="sync-date-"+scope;
      if(cloud.mode==="synced")localStorage.setItem(key,new Date().toLocaleString("es-ES"));
      setLast(localStorage.getItem(key)??"");
    }catch{}
  });
  const outside=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))setOpen(false)};
  window.addEventListener("offline",update);window.addEventListener("online",update);document.addEventListener("pointerdown",outside);
  return ()=>{live=false;cancelAnimationFrame(frame);window.removeEventListener("offline",update);window.removeEventListener("online",update);document.removeEventListener("pointerdown",outside)}
 },[cloud]);
 const state=cloud.mode==="disabled"?"Local":!online||cloud.mode==="offline"?"Sin conexión":cloud.mode==="error"?"Error":cloud.mode==="syncing"||cloud.mode==="checking"?"Sincronizando":count?"Pendiente":"Sincronizado";
 const Icon=state==="Error"?CloudAlert:state==="Sin conexión"||state==="Local"?CloudOff:state==="Sincronizando"?RefreshCw:Cloud;
 return <div ref={ref} className="tools" onKeyDown={e=>{if(e.key==="Escape")setOpen(false)}}>
 <button aria-label={prefs.privacy?"Mostrar importes":"Ocultar importes"} onClick={()=>change({privacy:!prefs.privacy})}>{prefs.privacy?<EyeOff size={19}/>:<Eye size={19}/>}</button>
 <button aria-label={state} data-sync={state} aria-expanded={open} onClick={()=>setOpen(!open)}><Icon size={20}/></button>
 {open&&<div className="sync-panel section-card"><strong role="status">{state}</strong>{cloud.mode==="disabled"?<p>Guardado en este dispositivo.</p>:<><p>Última sincronización: {last||"Sin confirmar"}</p><p>Cambios pendientes: {count}</p>{cloud.message&&<p>{cloud.message}</p>}<button className="secondary-button full" disabled={!online||cloud.mode==="syncing"} onClick={sync}>Sincronizar ahora</button></>}</div>}</div>
}
export function useGestures(enabled:boolean,month:string,select:(m:string)=>void,sync:()=>void){
 const start=useRef<{x:number;y:number;top:boolean}|null>(null);
 return {
 onTouchStart:(e:React.TouchEvent)=>{
  const t=e.touches[0];
  start.current=enabled && e.touches.length===1 && t.clientX>22 && t.clientX<innerWidth-22 && !(e.target as Element).closest("button,input,textarea,select,summary,.filter-scroll,.chart-card,.recharts-wrapper,.row-action,[role=dialog],.widget-editor")?{x:t.clientX,y:t.clientY,top:window.scrollY<=0}:null
 },
 onTouchCancel:()=>{start.current=null},
 onTouchEnd:(e:React.TouchEvent)=>{
  const s=start.current;start.current=null;if(!s||!enabled)return;
  const x=e.changedTouches[0].clientX-s.x,y=e.changedTouches[0].clientY-s.y;
  if(Math.abs(x)>75 && Math.abs(x)>2*Math.abs(y))select(moveMonth(month,x<0?1:-1));
  else if(s.top&&y>110&&Math.abs(x)<40)sync()
 }}
}
export function RowActions({children,edit,copy,remove,label}:{children:ReactNode;edit:()=>void;copy:()=>void;remove:()=>void;label:string}){
 const {prefs}=useContext(Experience);
 const [menu,setMenu]=useState(false);
 const pos=useRef({x:0,y:0,active:false,block:false,timer:0});
 function cancel(){clearTimeout(pos.current.timer);pos.current.active=false}
 useEffect(()=>()=>cancel(),[]);
 return <div className="row-action"><div className="row-line"><div
 onPointerDown={e=>{cancel();const p=pos.current;p.block=false;if(!prefs.gestures)return;p.x=e.clientX;p.y=e.clientY;p.active=true;p.timer=window.setTimeout(()=>{p.block=true;setMenu(true)},550)}}
 onPointerMove={e=>{const p=pos.current;if(Math.abs(e.clientY-p.y)>15)cancel();if(Math.abs(e.clientX-p.x)>10)clearTimeout(p.timer)}}
 onPointerCancel={cancel} onPointerUp={e=>{const p=pos.current;const dx=e.clientX-p.x;if(p.active&&!p.block&&Math.abs(dx)>65){p.block=true;if(dx>0)edit();else remove()}cancel()}}
 onClickCapture={e=>{if(pos.current.block&&e.detail){e.stopPropagation();pos.current.block=false}}}>{children}</div>
 <button aria-label={"Acciones de "+label} aria-expanded={menu} onClick={()=>setMenu(!menu)}>•••</button></div>
 {menu&&<div className="action-line"><button onClick={edit}>Editar</button><button onClick={copy}>Copiar</button><button onClick={remove}>Eliminar</button></div>}</div>
}
export function useSheetFocus(open:boolean){
 useEffect(()=>{
  if(!open)return;
  const dialog=document.querySelector<HTMLElement>(".sheet[aria-modal=true]");
  if(!dialog)return;
  const previous=document.activeElement as HTMLElement;
  const items=()=>Array.from(dialog.querySelectorAll<HTMLElement>("button,input,select,textarea,summary")).filter(el=>el.offsetWidth&&!el.matches(":disabled"));
  if(!dialog.contains(previous))items()[0]?.focus();
  function key(e:KeyboardEvent){
   if(e.key==="Escape")dialog?.querySelector<HTMLButtonElement>(".sheet-heading button")?.click();
   if(e.key!=="Tab")return;
   const targets=items(),first=targets[0],last=targets.at(-1);
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
  const fit=()=>{const v=window.visualViewport;if(v&&dialog){dialog.style.maxHeight=Math.max(150,v.height-18)+"px";dialog.style.marginBottom=Math.max(0,innerHeight-v.height-v.offsetTop)+"px"}};
  fit();window.visualViewport?.addEventListener("resize",fit);document.addEventListener("keydown",key);
  return ()=>{window.visualViewport?.removeEventListener("resize",fit);document.removeEventListener("keydown",key);previous?.focus({preventScroll:true})}
 },[open])
}
