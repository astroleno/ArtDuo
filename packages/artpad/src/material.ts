import { dot, haze, leaf, line, randomSource, turn, type Brush, type Tip } from "./brush";
import { blend } from "./impasto";
import type { Work } from "./index";

// A small, sparse wet layer avoids synchronous canvas reads while dragging.
// Age is measured in strokes so undo, saved documents and live drawing agree.
export function wetPaint(width: number, height: number) {
  const scale = 160 / Math.max(width, height);
  const field = new Map<number, { pigment: string; stroke: number }>();
  let stroke = 0;
  return {
    clear() { field.clear(); stroke = 0; },
    load(brush: Brush): Brush {
      const current = ++stroke;
      let carry = "", load = 0;
      return { ...brush, step(t) {
        const cx = Math.floor(t.x * scale), cy = Math.floor(t.y * scale);
        const radius = Math.min(7, t.radius * t.force * scale * .6);
        const under = field.get(cy * 161 + cx);
        if (under && under.stroke < current && current - under.stroke <= 4) {
          carry = under.pigment;
          load = .42 - (current - under.stroke) * .06;
        }
        const pigment = load > .015 ? blend(t.c, carry, load) : t.c;
        load *= .78;
        brush.step({ ...t, c: pigment });
        for (let j = -Math.floor(radius); j <= radius; j++) {
          const dx = Math.floor(Math.sqrt(radius ** 2 - j ** 2));
          for (let i = -dx; i <= dx; i++) {
            if (cx+i >= 0 && cy+j >= 0 && cx+i <= 160 && cy+j <= 160)
              field.set((cy+j)*161+cx+i, { pigment, stroke:current });
          }
        }
      }};
    },
  };
}

type Style = Exclude<Work, "starry" | "grid">;
type Surface = (x: number, y: number) => string;

// Keep the main gesture and its random sequence independent of the fine
// marks. In particular the lift animation must use the original tip.
export function materialBrush(style: Style, brush: Brush, seed: number, surface: Surface): Brush {
  const random = randomSource(seed ^ 0xbad5eed);
  function deposit(t: Tip) {
    const { mode, colors, c, force, speed, angle, ctx, i, ground } = t;
    const light = colors[4]!, ink = colors[0]!;
    ctx.save();
    const base = !i && brush.start ? brush.start : brush.step;
    base(t);
    ctx.restore();
    const s = i % 2 ? 1 : -1;
    const side = .26 + random() * .45;
    switch (style) {
      case "lilies": {
        // Break up the reflection vertically, keeping the dashes horizontal.
        const mirror = surface(t.x/ctx.canvas.width, (t.y - t.radius * 2.4)/ctx.canvas.height);
        for (let j = 0; j < (mode === 1 ? 2 : 5); j++) {
          const x = (random() - .5) * 1.8, y = side + j * .165;
          const len = (.2 + random() * .58) * (1 + t.depth * .58);
          line(t,x-len,y,x+len*.32,y-.025,.04+random()*.067,
            j % 2 ? blend(c, mirror, .48) : light, .46, s*.075);
        }
        break;
      }
      case "wave":
        if (mode === 1 || i % 3 === 0) turn(t,0,0,angle,1,() => {
          const height = (.44 + speed * .62) * (mode === 2 ? .5 : 1);
          line(t,-.44,-.2,.36,-height,.048,light,.81,.25);
          for (let j = 0; j < 5; j++) {
            const u = random(), r = .024 + (1-u)*.06;
            dot(t,.33+u*.75,-height-.18+u*u*.36-random()*.33,r,r*.66,u,light,.9);
          }
        });
        break;
      case "willow":
        if (mode === 2) line(t,-.7,.67,.5,.66,.034,blend(c,ground,.55),.57,-.1);
        else turn(t,0,0,angle,1,() => {
          const y = side * s * force * .52;
          line(t,-.29,y,.11,y+random()*.041,.013+speed*.018,ground,.62);
          if (i % 5 === 0) leaf(t,0,y,.51+speed*.41,.46*s,.034,c,.09,.56);
        });
        break;
      case "bamboo":
        if (mode === 0 && i % 23 === 0) turn(t,0,0,angle,1,() => {
          line(t,-.03,-.43,.04,.43,.082,ink,.84,.23);
          line(t,.07,-.36,.13,.36,.05,ground,.8,.19);
        });
        if (mode === 1) leaf(t,0,0,1.32*force,angle+s*.38,.076,c,-.11*s,.62);
        if (mode === 2) haze(t,.32*s,side,1.24*force,c,.085);
        break;
      case "mist":
        if (mode === 2) haze(t,side*s,-.27,1.85,blend(light,ground,.28),.14);
        else {
          const y = (.37 - side) * force;
          line(t,-.86,y+.21,.74,y+.17,.05,blend(c,ground,.25),.24,-.34);
          haze(t,0,y+.34,1.1,ground,.12);
        }
        break;
      case "geese":
        if (mode === 1) {
          for (let j = 0; j < 4; j++) {
            const x = (random()-.5)*.43, r = random()*.48+.14;
            line(t,x-r,1+j*.21,x+r,1+j*.21,.045,light,.61-j*.092);
          }
        } else if (!mode) {
          line(t,-.36,.5,0,.61,.03,c,.24,.14);
          line(t,0,.61,.36,.5,.03,c,.24,-.14);
        } else line(t,-.76,.32,.74,.32,.036,light,.66,.08);
        break;
      case "jatte": {
        // Pick a contrast from the scan's own palette, without inventing a hue.
        const rgb = (v:string) => parseInt(v.slice(1),16);
        const distance = (v:string) => [0,8,16].reduce((d,b) =>
          d + (((rgb(v)>>b)&255) - ((rgb(c)>>b)&255)) ** 2, 0);
        const opposite = colors.reduce((a,b) => distance(a) > distance(b) ? a : b);
        for (let j = 0; j < 4; j++) {
          const a = random() * Math.PI * 2, r = random() * .65 + .28;
          dot(t,Math.cos(a)*r,Math.sin(a)*r,.055*force,.088*force,angle+.32,
            j === 0 ? opposite : j === 1 ? ground : c,.87);
        }
        break;
      }
      case "petals":
        if (mode || !(i % 9)) {
          const a = angle + s * side, n = mode === 1 ? 5 : 2;
          for (let j = 0; j < n; j++) {
            const theta = a + j * 2*Math.PI/n;
            leaf(t,0,0,.67*force,theta,.17,blend(light,c,.56),.16,.64);
            line(t,0,0,Math.cos(theta)*force*.56,Math.sin(theta)*force*.56,.021,light,.78,.16);
            dot(t,random()*.26-.13,random()*.21-.1,.039,.049,theta,colors[2]!,.91);
          }
        }
        break;
      case "wheat":
        turn(t,0,0,angle,1,() => {
          const y = side*s*force;
          leaf(t,-.33,y,.72+speed*.46,-.37*s,.047,mode === 2 ? ink : light,.13*s,.69);
          line(t,0,y,.56,y-.24*s,.015,light,.61);
        });
        break;
      case "etch":
        if (mode === 2) dot(t,0,0,.094,.094,0,ink,.87);
        else if (i % (speed > .62 ? 4 : 2) === 0) turn(t,0,0,angle,1,() => {
          const r = force * (.36+side*.74), lean = (mode ? s : 1) * (.23+speed*.61);
          line(t,-lean,-r,lean,r,.023*force,c,.78,.12);
        });
    }
  }
  return { ...brush, start:deposit, step:deposit };
}
