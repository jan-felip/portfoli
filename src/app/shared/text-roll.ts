import { Component, computed, input } from '@angular/core';

/**
 * Text que gira lletra a lletra en passar el ratolí per l'enllaç o botó que el conté:
 * cada lletra puja i en surt una còpia per sota (la còpia és una ombra del text).
 * Els lectors de pantalla llegeixen el text sencer.
 */
@Component({
  selector: 'app-text-roll',
  host: { class: 'text-roll' },
  template: `
    <span class="visually-hidden">{{ text() }}</span>
    @for (c of chars(); track $index) {
      <span class="text-roll__char" aria-hidden="true" [style.--i]="$index">{{ c }}</span>
    }
  `,
})
export class TextRoll {
  readonly text = input.required<string>();
  protected readonly chars = computed(() => [...this.text()]);
}
