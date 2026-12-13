import { divide, initialCells, works, type Point, type Stroke, type Work, type Cell } from "./index";

import { layStroke, type Pen } from "./brush";
import { bamboo, geese, mist, willow } from "./ink";
import { etch, jatte, petals, starry, wheat } from "./pigment";
import { lilies, wave } from "./water";
import { oilField } from "./oil-flow";
import { materialBrush, wetPaint } from "./material";
import { impasto } from "./impasto";
import { layGrid } from "./grid";
import { captureMotif, type Motif } from "./motifs";

// Visible painted fields of the mounted scans, excluding borders and silk.
const fields: Partial<Record<Work,Cell>> = {
  willow:[.054,.059,.948,.936], bamboo:[0,.056,1,.958], mist:[.021,.175,.981,.81],
  wheat:[.03,.036,.97,.963], etch:[.046,.039,.954,.956], grid:[.023,.021,.982,.977],
};

const brushes = {bamboo, geese, mist, willow, etch, jatte, petals, starry, wheat, lilies, wave};

type Context = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const hex = (pixels: ArrayLike<number>, i: number) => "#" + [0,1,2].map(n => pixels[i+n]!.toString(16).padStart(2, "0")).join("");

// Each palette entry is an actual pixel from this edition of the work.
export function palette(original: HTMLImageElement, work: Work) {
  const probe = document.createElement("canvas");
  probe.width = probe.height = 96;
  const ctx = probe.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(original, 0, 0, 96, 96);
  const data = ctx.getImageData(0,0,96,96).data;
  return works[work].palette.map(target => {
    const rgb = [0,2,4].map(n => parseInt(target.slice(n, n+2), 16));
    let index = 0, distance = Infinity;
    for (let i=0; i<data.length; i+=4) {
      const d = (rgb[0]! - data[i]!) ** 2 + (rgb[1]! - data[i+1]!) ** 2 + (rgb[2]! - data[i+2]!) ** 2;
      if (d < distance) { index = i; distance = d; }
    }
    return hex(data, index);
  });
}

function dab(ctx: Context, x: number, y: number, w: number, h: number, angle: number, opacity: number) {
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, angle, 0, tau);
  ctx.fill();
}

function mark(ctx: Context, work: Work, mode: number, color: string, sequence: number, colors: string[]) {
  let seed = sequence + 89;
  const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
  ctx.lineCap = "round";
  ctx.fillStyle = ctx.strokeStyle = color;
  if (work === "starry") {
    // Short, overlapping flecks follow the local tangent of a spiral or current.
    if (mode === 0 && sequence > 0) {
      // Advect streaks through the curl rather than stamping a ring at each point.
      const phase = sequence * .33;
      for (let i=0; i<23; i++) {
        const offset = (rand() - .5) * 1.06;
        const wave = phase + offset;
        const angle = Math.cos(wave) * .45;
        const x = rand() * .46 - .23;
        const y = offset + .32*Math.sin(wave) + x*angle;
        ctx.fillStyle = i % 5 === 1 ? colors[2]! : i % 5 === 2 ? colors[4]! : color;
        dab(ctx,x,y,.105+rand()*.27,.018+rand()*.029,angle,.45+rand()*.39);
      }
      return;
    }
    const wind = mode === 2;
    for (let i = 0; i < (wind ? 18 : 84); i++) {
      const t = i / 84;
      const a = t * tau * (mode ? 3 : 2.1) + sequence * .23;
      const r = mode === 1 ? .24 + (i % 3) * .29 + rand() * .11 : .1 + t * .96 + rand() * .18;
      ctx.fillStyle = i % 6 === 1 ? colors[2]! : i % 5 === 2 ? colors[4]! : color;
      if (wind) {
        const x = rand() * 1.1 - .55;
        dab(ctx, x, (rand() - .5) * .65 + .1 * Math.sin(sequence/2), .18 + rand()*.34, .018 + rand()*.036, x*.14, .78);
      } else {
        dab(ctx, Math.cos(a)*r, Math.sin(a)*r, .06 + rand()*.17, .022 + rand()*.06, a+1.49, .8);
      }
    }
    if (mode === 1) { ctx.fillStyle = color; dab(ctx,0,0,.34,.34,0,1); ctx.fillStyle = "#fffbd1"; dab(ctx,0,0,.18,.18,0,.85); }
  } else if (work === "lilies") {
    if (mode === 0) {
      for (let i=1; i<=5; i++) {
        const a = rand() * tau;
        ctx.beginPath();
        ctx.globalAlpha = .94 - i*.12;
        ctx.lineWidth = .038 + rand()*.05;
        ctx.ellipse(0,0,i*.28,i*.093,0,a,a+tau*.87);
        ctx.stroke();
      }
    } else if (mode === 1) {
      for (let i=0; i<30; i++) {
        dab(ctx,(rand()-.5)*1.5,(rand()-.5)*1.1,.15+rand()*.55,.04+rand()*.26,rand()*.4-.2,.09);
      }
    } else {
      ctx.fillStyle = colors[0]!;
      dab(ctx,0,.23,1,.28,-.08,.72);
      for (let i=0; i<16; i++) {
        const a = Math.PI + rand()*Math.PI;
        ctx.fillStyle = i % 4 === 1 ? colors[4]! : color;
        dab(ctx, Math.cos(a)*.37, Math.sin(a)*.27,.34+rand()*.17,.08+rand()*.06,a,.82);
      }
      ctx.fillStyle = "#f8ce61"; dab(ctx,0,-.05,.15,.09,0,.94);
    }
  } else if (mode === 0) {
    // Each crest splits into smaller curling tips.
    const sprout = (length: number, depth: number) => {
      ctx.lineWidth = length*.17;
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.quadraticCurveTo(length*.23, -length, length*.85, -length*.8); ctx.stroke();
      ctx.translate(length*.85,-length*.8);
      if (!depth) { dab(ctx,0,0,.064,.084,0,.95); return; }
      for (const angle of [-.57,.76]) {
        ctx.save();
        ctx.rotate(angle + rand()*.53);
        sprout(length*(.48+rand()*.24),depth-1);
        ctx.restore();
      }
    };
    ctx.translate(-.7,.45);
    sprout(.8, 3);
  } else if (mode === 1) {
    for (let i=0; i<32; i++) {
      const r = .015+rand()**3*.091;
      dab(ctx,rand()*1.7-.85,-1*rand()**2*1.4+.26,r,r*1.17,.5,.9);
    }
  } else {
    for (let i=-2; i<=2; i++) {
      ctx.lineWidth = i === 0 ? .12 : .05;
      ctx.beginPath(); ctx.moveTo(-.56,i*.15);
      ctx.quadraticCurveTo(.05,i*.16-.09,.56,i*.15); ctx.stroke();
    }
  }
}

function sampleTexture(original: HTMLImageElement, [x,y]: Point, radius: number) {
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = Math.round(radius * 2);
  const ctx = stamp.getContext("2d")!;
  ctx.drawImage(original, radius - x*original.naturalWidth, radius - y*original.naturalHeight);
  const feather = ctx.createRadialGradient(radius,radius,radius*.45,radius,radius,radius);
  feather.addColorStop(0,"#000"); feather.addColorStop(1,"transparent");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = feather; ctx.fillRect(0,0,stamp.width,stamp.height);
  return stamp;
}

export function createPainter(canvas: HTMLCanvasElement, original: HTMLImageElement, work: Work, paper = false) {
  const w = canvas.width = paper ? 1600 : original.naturalWidth;
  const h = canvas.height = paper ? 1200 : original.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  const sources = new Map<Work, { image: HTMLImageElement; aspect: number; colors: string[] }>();
  function addSource(id: Work, image: HTMLImageElement) {
    if (!sources.has(id)) {
      sources.set(id,{ image, aspect:image.naturalWidth/image.naturalHeight, colors:palette(image,id) });
    }
  }
  addSource(work, original);
  const source = (id: Work) => sources.get(id)!;
  const colors = source(work).colors;
  const field = paper ? undefined : fields[work];
  // The existing divisions belong only to Mondrian's original scan.
  const freshCells = (): Cell[] => work === "grid" && !paper ? initialCells() : [field ?? [0,0,1,1]];
  let cells = freshCells();
  const textures = new WeakMap<Motif, HTMLCanvasElement>();
  function texture(patch: Motif) {
    let stamp = textures.get(patch);
    if (!stamp) {
      const image = source(patch[3] ?? work).image;
      stamp = sampleTexture(image, [patch[0],patch[1]], patch[2]*image.naturalWidth);
      textures.set(patch, stamp);
    }
    return stamp;
  }
  function capture(point: Point, size: number, id = work): Motif {
    const [x,y,r] = captureMotif(point,size,source(id).aspect,fields[id]);
    return [x,y,r,id];
  }

  const probe = document.createElement("canvas");
  probe.width = probe.height = 128;
  const flat = probe.getContext("2d")!;
  if (paper) { flat.fillStyle = "#fff"; flat.fillRect(0,0,128,128); }
  else flat.drawImage(original,0,0,128,128);
  const ground = flat.getImageData(0,0,128,128).data;
  const wet = wetPaint(w, h);
  const flow = oilField(w, h, ground, work === "starry", paper);
  const index = (v:number) => Math.min(127,Math.max(0,Math.floor(v*128)));
  const surface = (x:number,y:number) => hex(ground,4*(index(x)+index(y)*128));

  let pending: (()=>void)[] = [], frame = 0, next = 0;
  function cancel() {
    if (frame) cancelAnimationFrame(frame);
    pending=[]; next=frame=0;
    canvas.dataset.growing="false";
  }
  function settle() {
    while(next<pending.length) pending[next++]!();
    cancel();
  }
  function finish(pen:Pen) {
    pending=pen.lift?.() ?? [];
    if(!pending.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { settle(); return; }
    canvas.dataset.growing="true";
    const startTime=performance.now();
    function grow(time:number) {
      const limit=Math.min(pending.length,Math.ceil((time-startTime)/20));
      while(next<limit)pending[next++]!();
      if(next===pending.length)cancel();
      else frame=requestAnimationFrame(grow);
    }
    frame=requestAnimationFrame(grow);
  }
  function start(stroke: Stroke): Pen | undefined {
    settle();
    const bounds = stroke.version ? field : undefined;
    if (bounds) {
      const [x,y]=stroke.points[0]!;
      if(x<bounds[0] || x>bounds[2] || y<bounds[1] || y>bounds[3]) return;
    }
    const patches = stroke.motifs?.length ? stroke.motifs.map(texture) : undefined;
    if (stroke.version && !stroke.sample && !patches) {
      const style = stroke.style ?? work;
      const pigments = source(style).colors;
      if (stroke.version === 4 && style !== "grid") {
        const brush = style === "starry" || (style === "wheat" && stroke.mode === 1)
          ? wet.load(impasto(flow, style === "wheat", stroke.mode))
          : materialBrush(style, brushes[style], stroke.seed ?? 1, surface);
        return layStroke(ctx, stroke, pigments, brush, surface, bounds);
      }
      if (stroke.version === 3 && (style === "starry" || (style === "wheat" && stroke.mode === 1))) {
        return layStroke(ctx, stroke, pigments, impasto(flow, style === "wheat", stroke.mode), surface, bounds);
      }
      return style === "grid"
        ? layGrid(ctx,cells,stroke,pigments)
        : layStroke(ctx,stroke,pigments,brushes[style],surface,bounds);
    }
    // Original release and texture stamps stay pixel-compatible with archived work.
    const { mode, size, color, sample } = stroke;
    const radius = size * w / 1000;
    let last = stroke.points[0]!;
    if (work === "grid" && !sample && !patches) {
      const cell = divide(cells, last, mode, size / 4200);
      if (!cell) return;
      const [l,t,r,b] = cell;
      ctx.save();
      ctx.fillStyle = mode ? "#18191c" : color;
      ctx.fillRect(l*w,t*h,(r-l)*w,(b-t)*h);
      ctx.restore();
      return { move: (_p: Point) => {} };
    }
    const stamp = sample && sampleTexture(original, sample, radius*1.45);
    const spacing = patches ? (patches.length > 1 ? 2.15 : .52)
      : stamp ? .39 : work === "starry" ? [.28,1.75,.39][mode]
      : work === "lilies" ? [1.35,.3,1.66][mode]
      : work === "wave" ? [.72,.46,.37][mode] : undefined;
    if (!spacing) return;
    const step = Math.max(3, spacing*radius);
    let count = 0, untilNext = step;
    function print(x: number, y: number, angle: number) {
      ctx.save();
      if(bounds){
        const [l,t,r,b]=bounds;
        ctx.beginPath();ctx.rect(l*w,t*h,(r-l)*w,(b-t)*h);ctx.clip();
      }
      ctx.translate(x,y);
      if (patches) {
        const r = radius * 1.45;
        ctx.drawImage(patches[count % patches.length]!, -r, -r, 2*r, 2*r);
      } else if (stamp) ctx.drawImage(stamp,-stamp.width/2,-stamp.height/2);
      else {
        ctx.scale(radius, radius);
        if (work !== "lilies") ctx.rotate(angle);
        mark(ctx, work, mode, color, count, colors);
      }
      ctx.restore();
      count++;
    }
    print(last[0]*w,last[1]*h,0);
    return { impressions: () => count, move(p: Point) {
      const dx = (p[0]-last[0])*w, dy = (p[1]-last[1])*h;
      const distance = Math.hypot(dx,dy);
      while (untilNext <= distance) {
        print(last[0]*w+dx*untilNext/distance, last[1]*h+dy*untilNext/distance, Math.atan2(dy,dx));
        untilNext += step;
      }
      untilNext -= distance;
      last = p;
    }};
  }
  function replay(strokes: Stroke[]) {
    cancel();
    flow.clear();
    wet.clear();
    cells = freshCells();
    if (paper) { ctx.fillStyle = "#fff"; ctx.fillRect(0,0,w,h); }
    else ctx.drawImage(original,0,0);
    let legacyRipples = false;
    for (const stroke of strokes) {
      // Rasterize the old stroked ellipses before adding new filled marks, as
      // happens when reopening an old drawing and continuing in a later frame.
      if (legacyRipples && stroke.version) {
        ctx.getImageData(0, 0, 1, 1);
        legacyRipples = false;
      }
      if (work === "lilies" && !stroke.version && !stroke.sample && !stroke.mode) legacyRipples = true;
      const pen = start(stroke);
      if (!pen) continue;
      for (let i=1; i<stroke.points.length; i++) pen.move(stroke.points[i]!);
      pen.lift?.().forEach(lay=>lay());
    }
  }
  function pick([x,y]: Point) {
    settle();
    return hex(ctx.getImageData(Math.min(w-1,Math.floor(x*w)), Math.min(h-1,Math.floor(y*h)),1,1).data,0);
  }
  return { colors, aspect:w/h, source, hasSource: (id: Work) => sources.has(id), addSource, capture, start, replay, pick, finish, settle, cancel };
}
