import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { CvEntry } from '../data/profile';

export interface TimelineStorySource {
  /** Etiqueta del tipus d'entrada (p. ex. "Feina", "Estudis"). */
  label: string;
  icon: string;
  entries: CvEntry[];
}

interface StoryItem {
  year: number;
  /** Mes d'inici (any * 12 + mes): situa l'entrada al regle. */
  month: number;
  label: string;
  icon: string;
  entry: CvEntry;
  ongoing: boolean;
  /** Títol partit en paraules i lletres; "i" compta seguit tot el títol, perquè entrin a ritme fix. */
  words: { c: string; i: number }[][];
}

const splitTitle = (title: string): StoryItem['words'] => {
  let i = 0;
  return title.split(' ').map((w) => [...w].map((c) => ({ c, i: i++ })));
};

const monthIndex = (ym: string): number => {
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + (m - 1);
};

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Part de cada tram on la targeta es queda quieta (al principi i al final). */
const HOLD = 0.18;
/** Separació (px) entre mesos al regle. */
const MONTH_PX = 9;

/**
 * Història amb scroll: la secció es queda enganxada a la pantalla i el scroll
 * fa recular el temps, de més recent a més antic.
 * - Les targetes esperen al fons i vénen cap endavant; les passades surten cap a l'esquerra.
 * - L'any gegant gira com un comptador de xifres.
 * - Un regle de mesos (canvas) corre per sota amb l'agulla al mig.
 *
 * Tot surt d'un sol número, "p" (0 = primera entrada, n - 1 = última).
 */
@Component({
  selector: 'app-timeline-story',
  host: { class: 'block block-tl-story' },
  template: `
    <!-- Llista per a lectors de pantalla: l'escenari és només visual. -->
    <ol class="visually-hidden" [attr.aria-label]="label()">
      @for (item of items(); track $index) {
        <li>
          {{ item.entry.period }}. {{ item.entry.title }}, {{ item.entry.place }}.
          {{ item.entry.description }} {{ item.entry.tasks?.join('. ') }}
          @if (item.entry.url) {
            <a [href]="item.entry.url" target="_blank" rel="noopener">Visita la web</a>
          }
        </li>
      }
    </ol>

    <section #root class="tl-story" aria-hidden="true" [style.--steps]="items().length">
      <div class="tl-story__stage">
        <div class="tl-story__year">
          @for (col of [0, 1, 2, 3]; track col) {
            <span class="tl-story__digit">
              <span class="tl-story__strip">
                @for (n of digits; track n) {
                  <span>{{ n }}</span>
                }
              </span>
            </span>
          }
        </div>

        <div #deck class="tl-story__deck">
          @for (item of items(); track $index) {
            <article class="tl-story__card">
              <div class="tl-story__media">
                <i class="bi tl-story__ph" [class]="'bi-' + item.icon"></i>
                @if (item.entry.image) {
                  <img
                    class="tl-story__image"
                    [src]="item.entry.image"
                    alt=""
                    loading="lazy"
                    draggable="false"
                    (error)="$any($event.target).hidden = true"
                  />
                }
              </div>
              <footer class="tl-story__foot">
                @if (item.entry.logo) {
                  <img class="tl-story__logo" [src]="item.entry.logo" alt="" loading="lazy" />
                }
                <span class="tl-story__place">{{ item.entry.place }}</span>
                <span class="tl-story__when">{{ item.year }}</span>
              </footer>
            </article>
          }
        </div>

        <!-- Text de l'entrada activa: es torna a crear a cada canvi i les lletres entren de nou. -->
        <div class="tl-story__info">
          <!-- "track item": cada entrada és un objecte diferent, i així es crea de nou sencera. -->
          @for (item of current(); track item) {
            <p class="tl-story__kind">
              <i class="bi" [class]="'bi-' + item.icon"></i>{{ item.label }}
              <span class="tl-story__period">
                @if (item.ongoing) {
                  <i class="tl-story__live"></i>
                }
                {{ item.entry.period }}
              </span>
            </p>
            <h3 class="tl-story__title">
              @for (word of item.words; track $index) {
                <span class="tl-story__word">
                  @for (ch of word; track ch.i) {
                    <span class="tl-story__char" [style.--i]="ch.i">{{ ch.c }}</span>
                  }
                </span>
              }
            </h3>
            <p class="tl-story__sub">{{ item.entry.place }}</p>
            @if (item.entry.description) {
              <p class="tl-story__text">{{ item.entry.description }}</p>
            }
            @if (item.entry.tasks?.length) {
              <ul class="tl-story__tasks">
                @for (task of item.entry.tasks; track $index; let t = $index) {
                  <li [style.--i]="t">{{ task }}</li>
                }
              </ul>
            }
            @if (item.entry.tags?.length) {
              <ul class="tl-story__tags">
                @for (tag of item.entry.tags; track tag; let t = $index) {
                  <li [style.--i]="t">{{ tag }}</li>
                }
              </ul>
            }
            @if (item.entry.url) {
              <a class="tl-story__link" [href]="item.entry.url" target="_blank" rel="noopener" tabindex="-1">
                Visita la web <i class="bi bi-arrow-up-right"></i>
              </a>
            }
          }
        </div>

        <div class="tl-story__count">
          <b>{{ pad(active() + 1) }}</b><span>/ {{ pad(items().length) }}</span>
        </div>

        <canvas #ruler class="tl-story__ruler"></canvas>

        <p class="tl-story__hint" [class.is-gone]="hintGone()">
          <i class="bi bi-arrow-down"></i> Segueix baixant
        </p>
      </div>
    </section>
  `,
})
export class TimelineStory {
  readonly sources = input.required<TimelineStorySource[]>();
  readonly label = input('Trajectòria');

  protected readonly digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

  /** Entrades de feina i estudis barrejades, de la més recent a la més antiga. */
  protected readonly items = computed<StoryItem[]>(() => {
    const all = this.sources().flatMap((s) =>
      s.entries.map((entry) => {
        const fallbackYear = entry.period.match(/\d{4}/)?.[0] ?? '1970';
        const month = monthIndex(entry.start ?? `${fallbackYear}-01`);
        return {
          year: Math.floor(month / 12),
          month,
          label: s.label,
          icon: s.icon,
          entry,
          ongoing: !!entry.start && !entry.end,
          words: splitTitle(entry.title),
        };
      }),
    );
    return all.sort((a, b) => b.month - a.month || Number(b.ongoing) - Number(a.ongoing));
  });

  protected readonly active = signal(0);
  protected readonly hintGone = signal(false);
  protected readonly current = computed(() => {
    const item = this.items()[this.active()];
    return item ? [item] : [];
  });
  protected readonly pad = (n: number): string => String(n).padStart(2, '0');

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly deck = viewChild.required<ElementRef<HTMLElement>>('deck');
  private readonly ruler = viewChild.required<ElementRef<HTMLCanvasElement>>('ruler');

  private cards: HTMLElement[] = [];
  private images: (HTMLElement | null)[] = [];
  private strips: HTMLElement[] = [];
  private deckW = 0;
  private lastP = NaN;
  private raf = 0;
  private motion?: MediaQueryList;

  /** Amb "menys moviment" les coses salten d'una entrada a l'altra, sense passos intermedis. */
  private get reduced(): boolean {
    return !!this.motion?.matches;
  }

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const root = this.root().nativeElement;
      this.cards = Array.from(root.querySelectorAll<HTMLElement>('.tl-story__card'));
      this.images = this.cards.map((c) => c.querySelector<HTMLElement>('.tl-story__image'));
      this.strips = Array.from(root.querySelectorAll<HTMLElement>('.tl-story__strip'));
      this.motion = matchMedia('(prefers-reduced-motion: reduce)');

      const resize = new ResizeObserver(() => {
        this.measure();
        this.lastP = NaN;
      });
      resize.observe(root);
      this.measure();

      // El bucle només corre mentre la secció és a la pantalla.
      const loop = () => {
        this.update();
        this.raf = requestAnimationFrame(loop);
      };
      const io = new IntersectionObserver(([e]) => {
        cancelAnimationFrame(this.raf);
        this.raf = e.isIntersecting ? requestAnimationFrame(loop) : 0;
      });
      io.observe(root);
      this.update();

      destroyRef.onDestroy(() => {
        io.disconnect();
        resize.disconnect();
        cancelAnimationFrame(this.raf);
      });
    });
  }

  private measure(): void {
    this.deckW = this.deck().nativeElement.clientWidth;
    const canvas = this.ruler().nativeElement;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
  }

  /** Llegeix el scroll i en treu "p": cada entrada té un tram, amb una estona quieta a cada punta. */
  private progress(): number {
    const n = this.items().length;
    const root = this.root().nativeElement;
    const r = root.getBoundingClientRect();
    // Recorregut = alçada de la secció menys la de l'escenari (100svh, no canvia).
    // No es fa servir innerHeight: al telèfon canvia quan la barra del navegador
    // apareix o s'amaga, i això feia saltar les targetes.
    const stage = (root.firstElementChild as HTMLElement | null)?.offsetHeight ?? innerHeight;
    const run = r.height - stage;
    const raw = clamp(-r.top / Math.max(1, run)) * (n - 1);
    const i = Math.min(n - 2, Math.floor(raw));
    if (i < 0) return 0;
    const t = clamp((raw - i - HOLD) / (1 - HOLD * 2));
    return i + (this.reduced ? Math.round(t) : easeInOut(t));
  }

  private update(): void {
    const items = this.items();
    if (!items.length) return;
    const p = this.progress();
    if (p === this.lastP) return;
    this.lastP = p;

    const i = Math.floor(p);
    const t = p - i;
    const a = items[i];
    const b = items[Math.min(items.length - 1, i + 1)];
    this.active.set(Math.round(p)); // un senyal no avisa si el valor no canvia
    this.hintGone.set(p > 0.05);

    this.paintCards(p);
    this.paintYear(a.year, b.year, t);
    this.paintRuler(a.month + (b.month - a.month) * t);
  }

  /** Les que vénen esperen al fons, una mica girades; les passades surten cap a l'esquerra. */
  private paintCards(p: number): void {
    const w = this.deckW;
    this.cards.forEach((card, i) => {
      const d = i - p;
      let x: number, y: number, z: number, ry: number, rz: number, op: number;
      if (d >= 0) {
        x = d * w * 0.17;
        y = -d * 28;
        z = -d * 240;
        ry = -d * 7;
        rz = d * 2.5;
        op = 1 - d * 0.3;
      } else {
        const k = -d;
        x = -k * w * 0.8;
        y = k * 24;
        z = k * 160;
        ry = k * 24;
        rz = -k * 5;
        op = 1 - k * 1.3;
      }
      op = clamp(op);
      const s = card.style;
      s.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
      s.opacity = op.toFixed(3);
      s.visibility = op < 0.01 ? 'hidden' : 'visible';
      s.zIndex = String(1000 - Math.round(d * 10));
      // La imatge va a contrapèl de la targeta: sembla que hi hagi profunditat.
      const img = this.images[i];
      if (img) img.style.transform = `translateX(${(-d * 9).toFixed(2)}%) scale(1.2)`;
    });
  }

  /** Cada xifra gira de la de l'any A a la de l'any B; les unitats arrenquen primer. */
  private paintYear(from: number, to: number, t: number): void {
    const fa = String(from).padStart(4, '0');
    const fb = String(to).padStart(4, '0');
    this.strips.forEach((strip, k) => {
      const da = Number(fa[k]);
      const db = Number(fb[k]);
      const lt = clamp(t * 1.35 - (3 - k) * 0.1);
      const pos = da + (db - da) * lt;
      strip.style.transform = `translateY(${(-pos * 10).toFixed(3)}%)`;
    });
  }

  /** Regle de mesos: l'agulla és al mig i els traços s'allarguen en acostar-s'hi. */
  private paintRuler(month: number): void {
    const canvas = this.ruler().nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const css = getComputedStyle(this.root().nativeElement);
    const fg = css.getPropertyValue('--fg').trim() || '#fff';
    const accent = css.getPropertyValue('--color-accent').trim() || '#ff7600';
    const starts = new Set(this.items().map((it) => it.month));

    const mid = W / 2;
    const base = 18;
    const span = Math.ceil(mid / MONTH_PX) + 1;
    ctx.font = '500 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';

    for (let m = Math.floor(month) - span; m <= Math.ceil(month) + span; m++) {
      const x = mid + (m - month) * MONTH_PX;
      const edge = 1 - (Math.abs(x - mid) / mid) ** 2;
      if (edge <= 0) continue;
      const near = Math.exp(-(((x - mid) / 140) ** 2));
      const isYear = m % 12 === 0;
      const h = (isYear ? 14 : 6) + near * 12;
      ctx.globalAlpha = edge * (0.22 + near * 0.6);
      ctx.fillStyle = starts.has(m) ? accent : fg;
      ctx.fillRect(Math.round(x), base, 1, h);
      if (isYear) {
        ctx.globalAlpha = edge * (0.35 + near * 0.5);
        ctx.fillStyle = fg;
        ctx.fillText(String(m / 12), x, base + h + 14);
      }
      if (starts.has(m)) {
        ctx.globalAlpha = edge;
        ctx.fillStyle = accent;
        ctx.save();
        ctx.translate(x + 0.5, base - 7);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }
    }

    // Agulla.
    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    ctx.fillRect(Math.round(mid) - 1, 4, 2, H - 8);
  }
}
