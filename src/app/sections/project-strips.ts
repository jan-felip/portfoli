import { Component, input, signal } from '@angular/core';
import { Project } from '../data/profile';

/**
 * Persiana de projectes: una fila de franges amb el nom en vertical. La franja activa
 * s'obre en horitzontal fins a mostrar la captura sencera (va bé per a webs apaïsades)
 * i les altres es queden estretes. Només transicions CSS, sense bucle per fotograma.
 * Al telèfon les franges van una sota l'altra i totes es veuen obertes.
 */
@Component({
  selector: 'app-project-strips',
  // El nombre de franges fa falta per saber l'amplada de la franja oberta (fitxa).
  host: { class: 'project-strips', '[style.--strips-n]': 'items().length' },
  template: `
    <ul class="project-strips__row">
      @for (p of items(); track p.title; let i = $index) {
        <li
          class="project-strips__item"
          [class.is-active]="i === active()"
          (pointerenter)="active.set(i)"
          (click)="active.set(i)"
          (focusin)="active.set(i)"
        >
          <!-- Foto de fons: sempre a mida de la franja oberta, la tancada només en mostra un tros. -->
          @if (p.image) {
            <img class="project-strips__image" [src]="p.image" alt="" loading="lazy" decoding="async" />
          } @else {
            <i class="bi project-strips__icon" [class]="'bi-' + p.icon" aria-hidden="true"></i>
          }

          <!-- Franja tancada: número i nom en vertical. -->
          <div class="project-strips__spine" aria-hidden="true">
            <span class="project-strips__num">{{ pad(i + 1) }}</span>
            <span class="project-strips__name">{{ p.title }}</span>
          </div>

          <!-- Franja oberta: fitxa a sota de la captura. -->
          <div class="project-strips__info">
            <div class="project-strips__head">
              <h3 class="project-strips__title">{{ p.title }}</h3>
              <span class="project-strips__year">{{ p.year }}</span>
            </div>
            <p class="project-strips__text">{{ p.description }}</p>
            @if (p.role) {
              <p class="project-strips__role">{{ p.role }}</p>
            }
            <div class="project-strips__foot">
              <ul class="project-strips__tags" aria-label="Tecnologies">
                @for (tag of p.tags; track tag) {
                  <li>{{ tag }}</li>
                }
              </ul>
              @if (p.url) {
                <a class="project-strips__link" [href]="p.url" target="_blank" rel="noopener">
                  Visita la web <i class="bi bi-arrow-up-right" aria-hidden="true"></i>
                </a>
              }
            </div>
          </div>
        </li>
      }
    </ul>
  `,
})
export class ProjectStrips {
  readonly items = input.required<Project[]>();
  protected readonly active = signal(0);
  protected readonly pad = (n: number): string => String(n).padStart(2, '0');
}
