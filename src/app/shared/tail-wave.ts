import { Directive, ElementRef, OnDestroy, inject } from '@angular/core';

/** Durada de l'ona (s). */
const DURATION = 1.2;
/** Gir màxim de la punta (graus). */
const AMPLITUDE = 12;
/** Retard de la punta respecte de la base (radiants d'ona): més = més ondulat. */
const LAG = 2.4;
/** Punt des d'on gira la cua: el rínxol de la J (en unitats del viewBox del logo). */
const PIVOT = [125, 1010];
/** Distància a la qual ja es mou del tot (la punta queda més lluny). */
const REACH = 220;

type Cmd = { c: 'M' | 'L' | 'C' | 'Z'; p: number[] };
/** Gir (radiants) de cada punt (x, y) de la cua. */
type Pose = (x: number, y: number) => number;

/** Temps (s) que triga a esvair-se la postura vella quan es torna a clicar a mitja ona. */
const RESTART_S = 0.3;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Gir de cada punt de l'ona en el moment t (segons des del clic). L'ona arrenca des de zero
 * i s'apaga fins a zero: no salta en començar i acaba al lloc de sortida.
 */
const waveAt = (t: number, sign: number): Pose => {
  const k = Math.min(1, t / DURATION);
  const fade = smooth(0, 0.2, k) * (1 - k) ** 2;
  const phase = k * Math.PI * 2 * 2;
  return (x, y) => {
    const w = weight(x, y);
    if (!w) return 0;
    const s = Math.min(1, Math.hypot(x - PIVOT[0], y - PIVOT[1]) / REACH);
    return sign * ((AMPLITUDE * Math.PI) / 180) * fade * s * w * Math.sin(phase - s * LAG);
  };
};

/**
 * Quant es mou cada punt (0 = gens, 1 = del tot). La part de baix del rínxol de la J
 * (a l'esquerra i a sota) queda quieta; la resta de la cua ondeja.
 */
const weight = (x: number, y: number): number => 1 - smooth(195, 175, x) * smooth(997, 1010, y);

/** Passa un "d" (m, l, h, v, c, z, relatius o absoluts) a ordres absolutes M, L, C i Z. */
const parse = (d: string): Cmd[] => {
  const tk = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const out: Cmd[] = [];
  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  const n = () => parseFloat(tk[i++]);
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++];
    const rel = cmd === cmd.toLowerCase();
    switch (cmd.toLowerCase()) {
      case 'm': {
        const a = n();
        const b = n();
        x = rel ? x + a : a;
        y = rel ? y + b : b;
        sx = x;
        sy = y;
        out.push({ c: 'M', p: [x, y] });
        cmd = rel ? 'l' : 'L';
        break;
      }
      case 'l': {
        const a = n();
        const b = n();
        x = rel ? x + a : a;
        y = rel ? y + b : b;
        out.push({ c: 'L', p: [x, y] });
        break;
      }
      case 'h':
        x = rel ? x + n() : n();
        out.push({ c: 'L', p: [x, y] });
        break;
      case 'v':
        y = rel ? y + n() : n();
        out.push({ c: 'L', p: [x, y] });
        break;
      case 'c': {
        const p = [n(), n(), n(), n(), n(), n()];
        if (rel) for (let k = 0; k < 6; k++) p[k] += k % 2 ? y : x;
        out.push({ c: 'C', p });
        x = p[4];
        y = p[5];
        break;
      }
      case 'z':
        x = sx;
        y = sy;
        out.push({ c: 'Z', p: [] });
        break;
      default:
        return out;
    }
  }
  return out;
};

/** Punts al llarg del contorn (també dins de les corbes). */
const sample = (cmds: Cmd[]): number[][] => {
  const out: number[][] = [];
  let x = 0;
  let y = 0;
  for (const { c, p } of cmds) {
    if (c === 'C') {
      for (let t = 0.1; t <= 1.001; t += 0.1) {
        const u = 1 - t;
        out.push([
          u * u * u * x + 3 * u * u * t * p[0] + 3 * u * t * t * p[2] + t * t * t * p[4],
          u * u * u * y + 3 * u * u * t * p[1] + 3 * u * t * t * p[3] + t * t * t * p[5],
        ]);
      }
      [x, y] = [p[4], p[5]];
    } else if (c !== 'Z') {
      [x, y] = p;
      out.push([x, y]);
    }
  }
  return out;
};

/** Fins on arriba (en unitats del logo) la vora d'una peça que toca la cua. */
const EDGE = 14;

/**
 * Ona de la cua del logo: cada punt del camí gira al voltant del rínxol de la J,
 * i com més lluny és, més tard i més fort. El tros de baix del rínxol no es mou.
 * Es posa a l'<svg> del logo i es crida play(); en acabar, el dibuix torna a ser l'original.
 * - La cua: els camins dins de <g data-wave>.
 * - Les peces del costat ([data-follow="above|below"]): només la vora que toca la cua
 *   es mou igual que ella, així l'espai entre totes dues es manté.
 */
@Directive({ selector: '[appTailWave]', exportAs: 'tailWave' })
export class TailWave implements OnDestroy {
  private readonly host = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement;
  /** "anchors": per cada punt, el punt de la cua que en marca el moviment (null = quiet). */
  private paths: { el: SVGPathElement; d: string; cmds: Cmd[]; anchors: (number[] | null)[] }[] = [];
  private raf = 0;
  private start = 0;
  /** Postura de quan s'ha tornat a clicar a mitja ona; null si no n'hi ha. */
  private carry: Pose | null = null;
  /** Cap on va primer la punta: 1 = amunt (un sol clic), -1 = avall (clic a mitja ona). */
  private sign = 1;

  play(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (this.raf) {
      // Ja s'està movent: la postura d'ara es guarda i s'esvaeix mentre l'ona nova arrenca,
      // així torna a començar sense cap salt.
      this.carry = this.poseAt((performance.now() - this.start) / 1000);
      this.start = performance.now();
      // Clic a mitja ona: la punta baixa primer, així clicant sense parar es queda a baix.
      this.sign = -1;
      return;
    }
    // Un sol clic: la punta puja primer i després fa l'ona.
    this.sign = 1;
    if (!this.paths.length) {
      const read = (el: SVGPathElement) => {
        const d = el.getAttribute('d') ?? '';
        return { el, d, cmds: parse(d) };
      };
      const points = (cmds: Cmd[]) => cmds.flatMap((c) => c.p.flatMap((v, k) => (k % 2 ? [] : [[v, c.p[k + 1]]])));

      // Cada punt de la cua es mou segons la seva posició.
      const tail = Array.from(this.host.querySelectorAll<SVGPathElement>('[data-wave] path')).map((el) => {
        const p = read(el);
        return { ...p, anchors: points(p.cmds) as (number[] | null)[] };
      });

      // Contorn de la cua (amb les corbes), per trobar el punt més proper a cada vora.
      const outline = tail.flatMap(({ cmds }) => sample(cmds));
      const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
      // Punt de la cua més proper, amb la inclinació del contorn en aquell lloc.
      const nearest = (q: number[]) => {
        let i = 0;
        outline.forEach((o, k) => dist(o, q) < dist(outline[i], q) && (i = k));
        const a = outline[Math.max(0, i - 1)];
        const b = outline[Math.min(outline.length - 1, i + 1)];
        const slope = Math.abs(b[0] - a[0]) > 1e-6 ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
        return [outline[i][0], outline[i][1], Math.max(-3, Math.min(3, slope))];
      };

      // A les altres peces, la vora que toca la cua només puja o baixa: tant com puja o baixa
      // la cua just a sobre o a sota (punt proper + inclinació). La resta de la peça no es mou.
      const followers = Array.from(this.host.querySelectorAll<SVGPathElement>('path[data-follow]')).map((el) => {
        const p = read(el);
        const pts = points(p.cmds);
        const ys = pts.map((q) => q[1]);
        // Peça de dalt: la vora és la de baix. Peça de baix: la de dalt.
        const above = el.dataset['follow'] === 'above';
        const edge = above ? Math.max(...ys) - EDGE : Math.min(...ys) + EDGE;
        const onEdge = (y: number) => (above ? y > edge : y < edge);
        return { ...p, anchors: pts.map((q) => (onEdge(q[1]) ? nearest(q) : null)) };
      });
      this.paths = [...tail, ...followers];
    }
    this.start = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.raf);
  }

  /**
   * Gir de cada punt en el moment t: l'ona d'ara més la postura que hi havia
   * en tornar a clicar ("carry"), que s'esvaeix en RESTART_S segons.
   */
  private poseAt(t: number): Pose {
    const wave = waveAt(t, this.sign);
    const carry = this.carry;
    const keep = 1 - smooth(0, RESTART_S, t);
    if (!carry || keep <= 0) return wave;
    return (x, y) => wave(x, y) + carry(x, y) * keep;
  }

  private readonly frame = (now: number): void => {
    const t = (now - this.start) / 1000;
    if (t >= RESTART_S) this.carry = null;
    if (t >= DURATION) {
      for (const p of this.paths) p.el.setAttribute('d', p.d);
      this.raf = 0;
      return;
    }
    const pose = this.poseAt(t);

    /** Desplaçament del punt (x, y) de la cua en aquest moment: gira al voltant del rínxol. */
    const shift = (x: number, y: number): number[] => {
      const a = pose(x, y);
      if (!a) return [0, 0];
      const dx = x - PIVOT[0];
      const dy = y - PIVOT[1];
      return [dx * Math.cos(a) - dy * Math.sin(a) - dx, dx * Math.sin(a) + dy * Math.cos(a) - dy];
    };

    for (const { el, cmds, anchors } of this.paths) {
      let d = '';
      let n = 0;
      for (const { c, p } of cmds) {
        d += c;
        for (let k = 0; k < p.length; k += 2) {
          const at = anchors[n++];
          let [ox, oy] = at ? shift(at[0], at[1]) : [0, 0];
          // Peces de la J i la F (at[2] = inclinació): res de lateral. Si la cua es mou de costat,
          // la vora de sota es veu pujar o baixar segons la inclinació, i això és el que es copia.
          if (at && at.length > 2) [ox, oy] = [0, oy - at[2] * ox];
          d += `${k ? ' ' : ''}${(p[k] + ox).toFixed(2)},${(p[k + 1] + oy).toFixed(2)}`;
        }
      }
      el.setAttribute('d', d);
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
