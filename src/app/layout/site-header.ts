import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { PROFILE } from '../data/profile';
import { TextRoll } from '../shared/text-roll';
import { TailWave } from '../shared/tail-wave';
import { ThemeSwitch } from '../shared/theme-switch';

/** Píxels que cal baixar o pujar seguits (per sota de la capçalera) perquè s'amagui o torni. */
const SCROLL_DELTA = 6;

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, ThemeSwitch, TextRoll, TailWave],
  host: { class: 'region region-header', role: 'banner' },
  template: `
    <div class="region-header__inner">
      <a class="block block-brand" routerLink="/" [attr.aria-label]="profile.name + ', inici'" (click)="wave.play()">
        <svg class="block-brand__logo" viewBox="70.8 888.45 262.92 161.11" aria-hidden="true" focusable="false" appTailWave #wave="tailWave">
          <!-- data-follow: la vora que toca la cua la segueix durant l'ona (above = peça de dalt). -->
          <path class="block-brand__mark" data-follow="above" d="m 148.89,941.95 c 6.46,-0.55 13.3,-1.02 20.85,-1.63 v -51.87 H 94.22 v 20.85 h 54.66 v 32.65 z" />
          <!-- La cua (amb l'interior blanc): fa una ondejada en fer clic al logo. -->
          <g data-wave>
            <path class="block-brand__mark" d="m 286.39,949.87 c -31.56,14.09 -60.02,10.14 -60.02,10.14 l 9.58,-25.64 c 0,0 -8.67,6.79 -32.12,9.86 -27.82,3.64 -45.48,3.55 -62.27,5.92 -20.01,2.82 -57.76,14.93 -67.91,40.3 -10.14,25.37 8.74,43.67 25.36,52.12 16.62,8.45 38.6,10.14 56.07,0 17.47,-10.14 14.65,-52.12 14.65,-52.12 0,0 46.77,34.37 83.69,36.62 36.91,2.25 54.95,-26.21 54.95,-26.21 0,0 -9.02,2.82 -17.19,4.23 -8.17,1.41 -13.53,-0.28 -13.53,-0.28 0,0 26.77,-13.81 41.42,-32.97 14.65,-19.16 14.65,-46.49 14.65,-46.49 0,0 -15.78,10.43 -47.34,24.51 z m -137.5,61.99 c 0,10.14 -5.35,21.7 -22.26,24.8 -16.91,3.1 -29.02,-5.07 -30.43,-12.12 -1.41,-7.04 1.97,-19.16 16.91,-26.21 14.93,-7.04 35.79,0 35.79,0 v 13.53 z" />
            <path class="block-brand__detail" d="m 216.8,948.75 c 0,0 -30.19,3.1 -41.14,5.92 -1.86,0.48 9.84,2.44 8.45,3.1 -9.58,4.51 -14.37,11.55 -14.37,11.55 0,0 4.79,2.82 19.16,5.35 14.37,2.53 23.39,4.79 23.39,4.79 0,0 -10.99,9.03 -15.22,11 -4.23,1.97 -7.61,4.75 -7.61,4.75 0,0 28.74,16.94 45.08,19.47 16.34,2.54 27.05,2.9 34.09,1.59 7.04,-1.31 9.3,-3.56 9.3,-3.56 0,0 -6.2,-1.13 -10.99,-1.97 -4.79,-0.84 -5.07,-7.04 2.82,-10.99 7.89,-3.94 26.77,-14.65 35.22,-24.23 8.45,-9.58 17.75,-25.64 19.16,-29.3 1.41,-3.66 3.94,-8.17 -1.97,-4.23 -5.91,3.94 -26.21,13.81 -42.83,19.16 -16.62,5.35 -22.68,6.74 -34.09,8.45 -8.09,1.21 -15.5,0.85 -23.67,0 -8.17,-0.85 -10.14,-3.1 -10.14,-3.1 0,0 4.51,-1.13 7.61,-7.04 1.86,-3.55 5.35,-11.83 5.35,-11.83 l -7.61,1.13 z" />
          </g>
          <path class="block-brand__mark" data-follow="below" d="m 186.65,1009.92 v 39.64 h 20.85 v -27.80 c -7.63,-3.92 -14.73,-8.04 -20.85,-11.84 z" />
          <path class="block-brand__mark" data-follow="above" d="m 204.07,936.84 c 1.18,-0.16 2.31,-0.33 3.42,-0.51 V 909.3 h 54.66 v -20.85 h -75.52 v 50.50 c 5.42,-0.57 11.2,-1.25 17.43,-2.1 z" />
        </svg>
      </a>

      <nav class="block block-nav" aria-label="Principal">
        @for (item of nav; track item.path) {
          <a
            class="block-nav__item"
            [routerLink]="item.path"
            routerLinkActive="is-active"
            [routerLinkActiveOptions]="{ exact: true }"
            ariaCurrentWhenActive="page"
          ><app-text-roll [text]="item.label" /></a>
        }
      </nav>

      <div class="region-header__end">
        <app-theme-switch />
        <a class="block block-actions" [href]="'mailto:' + profile.email">
          <i class="bi bi-envelope" aria-hidden="true"></i>
          <app-text-roll text="Contacte" />
        </a>
        <!-- Botó del menú: només al telèfon. -->
        <button
          type="button"
          class="block block-menu-toggle"
          aria-controls="menu-mobil"
          [attr.aria-expanded]="menuOpen()"
          [attr.aria-label]="menuOpen() ? 'Tanca el menú' : 'Obre el menú'"
          [class.is-open]="menuOpen()"
          (click)="menuOpen.set(!menuOpen())"
        >
          <!-- Tres ratlles que, en obrir, es creuen i fan una X. -->
          <span class="block-menu-toggle__bar" aria-hidden="true"></span>
          <span class="block-menu-toggle__bar" aria-hidden="true"></span>
          <span class="block-menu-toggle__bar" aria-hidden="true"></span>
        </button>
      </div>
    </div>

    <!-- Menú del telèfon: es desplega sota la capçalera. -->
    <nav
      id="menu-mobil"
      class="block block-menu"
      [class.is-open]="menuOpen()"
      [attr.inert]="menuOpen() ? null : ''"
      aria-label="Menú"
    >
      @for (item of nav; track item.path) {
        <a
          class="block-menu__item"
          [routerLink]="item.path"
          routerLinkActive="is-active"
          [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page"
          (click)="menuOpen.set(false)"
        >{{ item.label }} <i class="bi bi-arrow-right" aria-hidden="true"></i></a>
      }
      <a class="block-menu__item" [href]="'mailto:' + profile.email" (click)="menuOpen.set(false)">
        Contacte <i class="bi bi-envelope" aria-hidden="true"></i>
      </a>
    </nav>
  `,
})
export class SiteHeader {
  protected readonly profile = PROFILE;
  protected readonly nav = [
    { label: 'Inici', path: '/' },
    { label: 'Projectes', path: '/projectes' },
    { label: 'Currículum', path: '/curriculum' },
    { label: 'Sobre mi', path: '/sobre-mi' },
  ];

  /** Menú del telèfon obert. */
  protected readonly menuOpen = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const el = this.host.nativeElement;
      let last = window.scrollY;
      let offset = 0; // 0 = visible, -alçada = amagada
      let run = 0; // recorregut acumulat en la direcció actual (només per sota de la capçalera)
      let ticking = false;

      const apply = (value: number, snap: boolean) => {
        offset = value;
        el.classList.toggle('is-snap', snap);
        el.style.translate = `0 ${offset}px`;
      };

      const update = () => {
        ticking = false;
        const h = el.offsetHeight || 72;
        const y = Math.max(0, window.scrollY);
        const dy = y - last;
        last = y;

        // A la zona de dalt, la capçalera fa scroll amb la pàgina, com si no fos sticky.
        if (y <= h) {
          run = 0;
          apply(Math.min(0, Math.max(-h, offset - dy)), false);
          return;
        }

        // Més avall, baixar l'amaga d'una tirada i pujar la torna a mostrar.
        if (dy * run < 0) run = 0;
        run += dy;
        if (run > SCROLL_DELTA && offset !== -h) apply(-h, true);
        else if (run < -SCROLL_DELTA && offset !== 0) apply(0, true);
      };

      const onScroll = () => {
        // Si fas scroll amb el menú del telèfon obert, es tanca.
        if (this.menuOpen()) this.menuOpen.set(false);
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      };

      // Si es tabula dins la capçalera amagada, torna a sortir.
      const onFocus = (e: FocusEvent) => {
        if ((e.target as HTMLElement).closest?.('.region-header')) apply(0, true);
      };

      // Esc tanca el menú del telèfon i torna el focus al botó.
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || !this.menuOpen()) return;
        this.menuOpen.set(false);
        el.querySelector<HTMLElement>('.block-menu-toggle')?.focus();
      };

      window.addEventListener('scroll', onScroll, { passive: true });
      document.addEventListener('focusin', onFocus);
      document.addEventListener('keydown', onKey);
      destroyRef.onDestroy(() => {
        window.removeEventListener('scroll', onScroll);
        document.removeEventListener('focusin', onFocus);
        document.removeEventListener('keydown', onKey);
      });
    });
  }
}
