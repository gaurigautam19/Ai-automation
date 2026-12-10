// PROFESSIONAL_GRAPHIC_DESIGN_V1
// AUTONOMOUS_GRAPHIC_DESIGN_V5D
import { assertAdvertisingCopy } from "./advertising-copy-validator";
import type { Region } from "./universal-adaptive-layout";
export type AdvertisingGraphics = {
    backgroundText?: { text:string; region:Region; color:string; opacity:number };
    accent?: { shape:"ELLIPSE"|"RECTANGLE"; region:Region; color:string; opacity:number };
    callouts: string[];
};
const record=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
const norm=(v:string)=>v.normalize("NFC").trim().replace(/\s+/gu," ").toLowerCase();
function region(v:unknown):Region|undefined {
    const {x,y,width,height}=record(v);
    if(!finite(x)||!finite(y)||!finite(width)||!finite(height)||x<.03||y<.03||width<.08||height<.05||x+width>.970001||y+height>.970001)return;
    return {x,y,width,height};
}
function style(v:Record<string,unknown>){
    const r=region(v.region),color=v.color,opacity=v.opacity;
    if(!r||typeof color!=="string"||!/^#[0-9a-f]{6}$/i.test(color)||!finite(opacity)||opacity<=0||opacity>1)return;
    return {region:r,color,opacity};
}
export function resolveAdvertisingGraphics(raw:unknown, enabled:boolean, title:string, description:string, existing:string[]):AdvertisingGraphics {
    const o=record(raw), out:AdvertisingGraphics={callouts:[]};
    if(!enabled)return out;
    const used=existing.filter(Boolean).map(norm);
    function verified(v:unknown, source:string, desc:string, maxWords:number):v is string {
        if(typeof v!=="string"||v.length>70||v.trim().split(/\s+/u).length>maxWords)return false;
        try{assertAdvertisingCopy({headline:v,subheadline:"",cta:""},source,desc);}catch{return false;}
        const s=norm(v);return !used.some(u=>u.includes(s)||s.includes(u));
    }
    if(Array.isArray(o.callouts)) for(const v of o.callouts.slice(0,2)){
        if(verified(v,title,description,8)){out.callouts.push(v.trim());used.push(norm(v));}
    }
    const t=record(o.backgroundText),ts=style(t);
    // Decorative text is a short product descriptor, not a benefit or numerical claim.
    if(ts&&verified(t.text,title,"",3)&&!/[\p{N}%+]/u.test(t.text))out.backgroundText={...ts,text:t.text.trim()};
    const a=record(o.accent),as=style(a);
    if(as&&(a.shape==="ELLIPSE"||a.shape==="RECTANGLE"))out.accent={...as,shape:a.shape};
    return out;
}
