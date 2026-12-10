// UNIVERSAL_ADAPTIVE_LAYOUT_V1
// Square-canvas planning. The scene compositor remains the authority for physical support.
export type Region = {x:number;y:number;width:number;height:number};
type Preferences = {x:number;y:number;prominence:number;aspectRatio:number;rotation:number;copy?:Region;headlineSize:number;supportingSize:number;typography:boolean};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const number=(v:unknown,f:number)=>valid(v)?v:f;
const round=(v:number)=>Math.round(v*1e6)/1e6;
export function normalizeTypeSizes(headline:unknown,supporting:unknown){
    const headlineSize=clamp(number(headline,.065),.032,.10);
    const supportingSize=clamp(number(supporting,.035),.023,Math.min(.055,headlineSize-.004));
    return {headlineSize,supportingSize};
}
export function freeCopyRegions(product:Region, preferred?:Region):Region[]{
    const m=.03001,g=.046;
    const l=clamp(product.x-g,m,1-m),r=clamp(product.x+product.width+g,m,1-m),t=clamp(product.y-g,m,1-m),b=clamp(product.y+product.height+g,m,1-m);
    const spaces=[{x:m,y:m,width:l-m,height:1-2*m},{x:r,y:m,width:1-m-r,height:1-2*m},{x:m,y:m,width:1-2*m,height:t-m},{x:m,y:b,width:1-2*m,height:1-m-b}];
    const p=preferred??{x:.5,y:.25,width:.4,height:.5};
    const out:Region[]=[];
    for(const s of spaces){
        if(s.width<.18001||s.height<.12001)continue;
        for(const full of [false,true]){
            const width=clamp(full?s.width:number(p.width,.4),.18,Math.min(.90,s.width));
            const height=clamp(full?s.height:number(p.height,.5),.12,Math.min(.84,s.height));
            const x=clamp(full?s.x+(s.width-width)/2:number(p.x,s.x),s.x,s.x+s.width-width);
            const y=clamp(full?s.y+(s.height-height)/2:number(p.y,s.y),s.y,s.y+s.height-height);
            out.push({x:round(x),y:round(y),width:round(width),height:round(height)});
        }
    }
    const score=(r:Region)=>Math.abs(r.x-number(p.x,.5))+Math.abs(r.y-number(p.y,.25))+.5*Math.abs(r.width-number(p.width,.4))+.5*Math.abs(r.height-number(p.height,.5))-.15*r.width*r.height;
    return out.sort((a,b)=>score(a)-score(b));
}
export function solveAdaptiveLayout(p:Preferences){
    if(!valid(p.aspectRatio)||p.aspectRatio<=0||!valid(p.rotation)||Math.abs(p.rotation)>90)throw new Error('Adaptive layout: unavailable product geometry');
    // A rotated bounding rectangle is conservative for irregular silhouettes.
    const rad=Math.abs(p.rotation)*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
    const rw=p.aspectRatio*c+s,rh=p.aspectRatio*s+c;
    const wRatio=rw/Math.max(rw,rh),hRatio=rh/Math.max(rw,rh);
    const target=clamp(number(p.prominence,.55),.12,.92),px=clamp(number(p.x,.5),.04,.96),py=clamp(number(p.y,.5),.04,.96);
    const sizes=normalizeTypeSizes(p.headlineSize,p.supportingSize);
    // AUTONOMOUS_COMPOSITION_V3A
    let best:{centerX:number;centerY:number;prominence:number;product:Region;copyRegion:Region;score:number}|undefined;
    for(let i=0;i<=8;i++){
        const prominence=target-(target-Math.max(.12,target*.8))*i/8;
        const width=prominence*wRatio,height=prominence*hRatio;
        const centers=(preferred:number, extent:number)=>{
            const low=.04+extent/2;
            const high=.96-extent/2;
            if(low>high)return [];
            const anchor=clamp(preferred,low,high);
            const candidates=[anchor,low,high];
            for(let i=1;i<12;i++){
                candidates.push(low+(high-low)*i/12);
            }
            return [...new Set(candidates)].sort(
                (a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred)
            );
        };
        for(const x of centers(px,width))for(const y of centers(py,height)){
            const product={x:x-width/2,y:y-height/2,width,height};
            if(product.x<.04||product.y<.04||product.x+width>.96||product.y+height>.96)continue;
            const regions=p.typography?freeCopyRegions(product,p.copy):[{x:.04,y:.04,width:.3,height:.2}];
            for(const copyRegion of regions){
                const pref=p.copy;
                const distance=pref&&p.typography?Math.abs(copyRegion.x-number(pref.x,.5))+Math.abs(copyRegion.y-number(pref.y,.25))+.5*Math.abs(copyRegion.width-number(pref.width,.4))+.5*Math.abs(copyRegion.height-number(pref.height,.5)):0;
                const score=4*(target-prominence)+Math.abs(x-px)+Math.abs(y-py)+.45*distance;
                if(!best||score<best.score)best={centerX:x,centerY:y,prominence,product,copyRegion,score};
            }
        }
    }
    if(!best)throw new Error('Adaptive layout: no feasible product and copy arrangement');
    return {...best,...sizes,requestedProminence:target};
}
