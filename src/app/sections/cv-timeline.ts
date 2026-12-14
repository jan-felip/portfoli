import { Component, input } from '@angular/core';
import { CvEntry } from '../data/profile';
import { InView } from '../shared/in-view';

export interface CvGroup {
  id: string;
  title: string;
  entries: CvEntry[];
  /** Text de l'enllaç de cada entrada (p. ex. "Veure certificat"). */
  linkLabel?: string;
}

/**
 * Currículum com un document: el títol de cada apartat a l'esquerra (enganxat en fer scroll)
 * i les entrades a la dreta. Sense icones: només text, amb una jerarquia clara
 * (càrrec, lloc i dates; després el que hi has fet). Es llegeix igual en clar i en fosc.
 */
@Component({
  selector: 'app-cv-timeline',
  imports: [InView],
  host: { class: 'cv-timeline' },
  template: `
    @for (group of groups(); track group.id) {
      <section class="block-cv" [attr.aria-labelledby]="idPrefix() + group.id" appInView>
        <header class="block-cv__side">
          <h2 class="block-cv__title" [id]="idPrefix() + group.id">{{ group.title }}</h2>
          <span class="block-cv__count">{{ group.entries.length }}</span>
        </header>

        <ol class="block-cv__list">
          @for (entry of group.entries; track $index) {
            <li class="block-cv__item">
              <div class="block-cv__head">
                <h3 class="block-cv__role">{{ entry.title }}</h3>
                <span class="block-cv__period">
                  <!-- "Ara" només si continua: té data d'inici i cap de final. -->
                  @if (entry.start && !entry.end) {
                    <span class="block-cv__now">Ara</span>
                  }
                  {{ entry.period }}
                </span>
              </div>
              <p class="block-cv__place">{{ entry.place }}</p>

              @if (entry.description) {
                <p class="block-cv__text">{{ entry.description }}</p>
              }
              @if (entry.tasks?.length) {
                <ul class="block-cv__tasks">
                  @for (task of entry.tasks; track $index) {
                    <li>{{ task }}</li>
                  }
                </ul>
              }
              @if (entry.tags?.length || entry.url) {
                <p class="block-cv__foot">
                  @if (entry.tags?.length) {
                    <span class="block-cv__tags"><span class="visually-hidden">Tecnologies: </span>{{ entry.tags!.join(' · ') }}</span>
                  }
                  @if (entry.url) {
                    <a class="block-cv__link" [href]="entry.url" target="_blank" rel="noopener">
                      {{ group.linkLabel ?? 'Visita la web' }} ↗
                    </a>
                  }
                </p>
              }
            </li>
          }
        </ol>
      </section>
    }
  `,
})
export class CvTimeline {
  readonly groups = input.required<CvGroup[]>();
  /** Prefix dels id dels títols, per no repetir-los si surt dues vegades. */
  readonly idPrefix = input('cv-');
}
