// UNIVERSAL_PRODUCT_GEOMETRY_V1
import sharp from "sharp";

type Box = { x: number; y: number; width: number; height: number };
export function measureAlphaGeometry(alpha: Uint8Array, width: number, height: number) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height !== alpha.length || alpha.length > 512 * 512) throw new Error("Invalid bounded alpha grid");
    const n = alpha.length;
    const mask = Uint8Array.from(alpha, a => a >= 32 ? 1 : 0);
    let left = width, top = height, right = -1, bottom = -1, occupied = 0;
    for (let i=0;i<n;i++) if(mask[i]) {
        const x=i%width, y=Math.floor(i/width);
        left=Math.min(left,x); right=Math.max(right,x); top=Math.min(top,y); bottom=Math.max(bottom,y); occupied++;
    }
    if (!occupied) throw new Error("Empty product alpha mask");
    const bounds: Box = {x:left,y:top,width:right-left+1,height:bottom-top+1};
    const visited = new Uint8Array(n), queue = new Int32Array(n);
    const components: (Box & {pixels:number})[] = [];
    let holes=0, holePixels=0, foregroundRegions=0;
    for(let i=0;i<n;i++) {
        if(visited[i]) continue;
        const value=mask[i]; let head=0, tail=1, l=width,t=height,r=-1,b=-1,edge=false;
        visited[i]=1; queue[0]=i;
        while(head<tail) {
            const j=queue[head++], x=j%width,y=Math.floor(j/width);
            l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
            if(x===0||y===0||x===width-1||y===height-1) edge=true;
            for(const k of [x>0?j-1:-1,x+1<width?j+1:-1,y>0?j-width:-1,y+1<height?j+width:-1]) {
                if(k>=0&&!visited[k]&&mask[k]===value){visited[k]=1;queue[tail++]=k;}
            }
        }
        if(value){foregroundRegions++; if(tail>=Math.max(4,occupied*0.005)) components.push({x:l,y:t,width:r-l+1,height:b-t+1,pixels:tail});}
        else if(!edge&&tail>=4){holes++;holePixels+=tail;}
    }
    components.sort((a,b)=>b.pixels-a.pixels);
    const baseRuns: {startX:number;endX:number;y:number}[]=[];
    for(let y=bottom;y>=Math.max(top,bottom-Math.ceil(bounds.height*.03));y--){
        let start=-1;
        for(let x=left;x<=right+1;x++){
            if(x<=right&&mask[y*width+x]){if(start<0)start=x;}
            else if(start>=0){if(x-start>=Math.max(2,bounds.width*.025))baseRuns.push({startX:start,endX:x-1,y});start=-1;}
        }
    }
    const normalBox=(b:Box)=>({x:b.x/width,y:b.y/height,width:b.width/width,height:b.height/height});
    return {sampleWidth:width,sampleHeight:height,bounds:normalBox(bounds),aspectRatio:bounds.width/bounds.height,occupancy:occupied/(bounds.width*bounds.height),foregroundRegions,significantRegions:components.length,components:components.slice(0,12).map(c=>({...normalBox(c),fraction:c.pixels/occupied})),enclosedTransparentRegions:holes,enclosedTransparentFraction:holePixels/(bounds.width*bounds.height),baseEdgeCandidates:baseRuns.slice(0,16).map(r=>({startX:r.startX/width,endX:r.endX/width,y:r.y/height})),hasTransparentPixels:occupied<n};
}
export async function analyzeUniversalProductGeometry(cutout?: Buffer) {
    if(!cutout) return {available:false as const,reason:"No segmented source supplied"};
    const meta=await sharp(cutout,{limitInputPixels:25000000}).metadata();
    if(!meta.hasAlpha) return {available:false as const,reason:"Source has no alpha channel"};
    const {data,info}=await sharp(cutout,{limitInputPixels:25000000}).rotate().resize(512,512,{fit:"inside",withoutEnlargement:true}).toColourspace("srgb").ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const alpha=new Uint8Array(info.width*info.height);
    for(let i=0;i<alpha.length;i++) alpha[i]=data[i*info.channels+info.channels-1];
    const geometry=measureAlphaGeometry(alpha,info.width,info.height);
    if(!geometry.hasTransparentPixels) return {available:false as const,reason:"No transparent pixels detected; visible silhouette not established"};
    return {available:true as const,sourceWidth:meta.width,sourceHeight:meta.height,...geometry};
}
