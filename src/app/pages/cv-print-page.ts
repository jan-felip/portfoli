import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { CERTIFICATIONS, CvEntry, EDUCATION, EXPERIENCE, LANGUAGES, PROFILE, TOOLS } from '../data/profile';

/** Mes d'inici per ordenar (sense "start" es fa servir l'any de "period"). */
const startOf = (e: CvEntry): number => {
  const ym = e.start ?? `${e.period.match(/\d{4}/)?.[0] ?? '1970'}-01`;
  const [y, m] = ym.split('-').map(Number);
  return y * 12 + m;
};
const newestFirst = (list: CvEntry[]): CvEntry[] => [...list].sort((a, b) => startOf(b) - startOf(a));

/**
 * Currículum per imprimir en A4. És la font de public/cv.pdf: "npm run cv:pdf" construeix
 * la web, obre aquesta pàgina amb Chrome i la desa com a PDF. Fa servir les mateixes dades
 * que la pàgina de Currículum, així el PDF no es queda mai enrere.
 * Disseny: la graella del fons de la web, el logo i dues columnes (perfil | trajectòria).
 */
@Component({
  selector: 'app-cv-print-page',
  host: { class: 'cv-print' },
  template: `
    <article class="cv-print__sheet">
      <header class="cv-print__head">
        <svg class="cv-print__logo" viewBox="70.8 888.45 262.92 161.11" aria-hidden="true" focusable="false">
          <path class="cv-print__mark" d="m 148.89,941.95 c 6.46,-0.55 13.3,-1.02 20.85,-1.63 v -51.87 H 94.22 v 20.85 h 54.66 v 32.65 z" />
          <path class="cv-print__mark" d="m 286.39,949.87 c -31.56,14.09 -60.02,10.14 -60.02,10.14 l 9.58,-25.64 c 0,0 -8.67,6.79 -32.12,9.86 -27.82,3.64 -45.48,3.55 -62.27,5.92 -20.01,2.82 -57.76,14.93 -67.91,40.3 -10.14,25.37 8.74,43.67 25.36,52.12 16.62,8.45 38.6,10.14 56.07,0 17.47,-10.14 14.65,-52.12 14.65,-52.12 0,0 46.77,34.37 83.69,36.62 36.91,2.25 54.95,-26.21 54.95,-26.21 0,0 -9.02,2.82 -17.19,4.23 -8.17,1.41 -13.53,-0.28 -13.53,-0.28 0,0 26.77,-13.81 41.42,-32.97 14.65,-19.16 14.65,-46.49 14.65,-46.49 0,0 -15.78,10.43 -47.34,24.51 z m -137.5,61.99 c 0,10.14 -5.35,21.7 -22.26,24.8 -16.91,3.1 -29.02,-5.07 -30.43,-12.12 -1.41,-7.04 1.97,-19.16 16.91,-26.21 14.93,-7.04 35.79,0 35.79,0 v 13.53 z" />
          <path class="cv-print__detail" d="m 216.8,948.75 c 0,0 -30.19,3.1 -41.14,5.92 -1.86,0.48 9.84,2.44 8.45,3.1 -9.58,4.51 -14.37,11.55 -14.37,11.55 0,0 4.79,2.82 19.16,5.35 14.37,2.53 23.39,4.79 23.39,4.79 0,0 -10.99,9.03 -15.22,11 -4.23,1.97 -7.61,4.75 -7.61,4.75 0,0 28.74,16.94 45.08,19.47 16.34,2.54 27.05,2.9 34.09,1.59 7.04,-1.31 9.3,-3.56 9.3,-3.56 0,0 -6.2,-1.13 -10.99,-1.97 -4.79,-0.84 -5.07,-7.04 2.82,-10.99 7.89,-3.94 26.77,-14.65 35.22,-24.23 8.45,-9.58 17.75,-25.64 19.16,-29.3 1.41,-3.66 3.94,-8.17 -1.97,-4.23 -5.91,3.94 -26.21,13.81 -42.83,19.16 -16.62,5.35 -22.68,6.74 -34.09,8.45 -8.09,1.21 -15.5,0.85 -23.67,0 -8.17,-0.85 -10.14,-3.1 -10.14,-3.1 0,0 4.51,-1.13 7.61,-7.04 1.86,-3.55 5.35,-11.83 5.35,-11.83 l -7.61,1.13 z" />
          <path class="cv-print__mark" d="m 186.65,1009.92 v 39.64 h 20.85 v -27.80 c -7.63,-3.92 -14.73,-8.04 -20.85,-11.84 z" />
          <path class="cv-print__mark" d="m 204.07,936.84 c 1.18,-0.16 2.31,-0.33 3.42,-0.51 V 909.3 h 54.66 v -20.85 h -75.52 v 50.50 c 5.42,-0.57 11.2,-1.25 17.43,-2.1 z" />
        </svg>
        <div class="cv-print__who">
          <h1 class="cv-print__name">{{ profile.fullName[0] }} <span>{{ profile.fullName[1] }}</span></h1>
          <p class="cv-print__role">{{ profile.roles[0] }}</p>
        </div>
        @if (profile.photo) {
          <span class="cv-print__photo"><img [src]="profile.photo" alt="" /></span>
        }
      </header>

      <div class="cv-print__body">
        <aside class="cv-print__side">
          <section>
            <h2 class="cv-print__label">Perfil</h2>
            @for (p of profile.about.paragraphs; track $index) {
              <p class="cv-print__about">{{ p }}</p>
            }
          </section>

          @for (group of tools; track group.title) {
            <section>
              <h2 class="cv-print__label">{{ group.title }}</h2>
              <p class="cv-print__list">{{ group.tools.join(' · ') }}</p>
            </section>
          }

          <section>
            <h2 class="cv-print__label">Idiomes</h2>
            <p class="cv-print__list">{{ languages.join(' · ') }}</p>
          </section>

          <!-- Contacte: sota els idiomes, separat amb una línia. -->
          <section class="cv-print__contact-block">
            <h2 class="cv-print__label">Contacte</h2>
            <ul class="cv-print__contact">
              <li>{{ profile.email }}</li>
              <li>{{ profile.location }}</li>
              @for (link of profile.links; track link.href) {
                <li>{{ link.href.replace('https://', '').replace('www.', '').replace(/\\/$/, '') }}</li>
              }
            </ul>
          </section>
        </aside>

        <main class="cv-print__main">
          @for (group of groups; track group.title) {
            @if (group.entries.length) {
              <section class="cv-print__group">
                <h2 class="cv-print__label">{{ group.title }}</h2>
                @for (e of group.entries; track $index) {
                  <div class="cv-print__entry">
                    <div class="cv-print__entry-head">
                      <h3>{{ e.title }}</h3>
                      <span>{{ e.period }}</span>
                    </div>
                    <p class="cv-print__place">{{ e.place }}</p>
                    @if (e.tasks?.length) {
                      <ul class="cv-print__tasks">
                        @for (t of e.tasks; track $index) {
                          <li>{{ t }}</li>
                        }
                      </ul>
                    } @else if (e.description) {
                      <p class="cv-print__text">{{ e.description }}</p>
                    }
                    @if (e.tags?.length) {
                      <p class="cv-print__tags">{{ e.tags!.join(' · ') }}</p>
                    }
                  </div>
                }
              </section>
            }
          }
        </main>
      </div>

      <footer class="cv-print__foot">
        <span>{{ profile.fullName.join(' ') }}</span><span>{{ profile.email }}</span>
      </footer>
    </article>
  `,
})
export class CvPrintPage {
  protected readonly profile = PROFILE;
  protected readonly tools = TOOLS;
  protected readonly languages = LANGUAGES;
  protected readonly groups = [
    { title: 'Experiència', entries: newestFirst(EXPERIENCE) },
    { title: 'Formació', entries: newestFirst(EDUCATION) },
    // Els certificats d'exemple (enllaç "#") no surten al PDF.
    { title: 'Certificacions', entries: CERTIFICATIONS.filter((c) => c.url && c.url !== '#') },
  ];

  constructor() {
    // Mentre és oberta, la pàgina amaga la capçalera i el peu de la web.
    const root = inject(DOCUMENT).documentElement;
    root.classList.add('is-cv-print');
    inject(DestroyRef).onDestroy(() => root.classList.remove('is-cv-print'));
  }
}
