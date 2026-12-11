import { computed, signal, untracked, type Signal } from '@angular/core';

export interface ChangeTracker {
  /** Hay algo distinto de lo último guardado. Falso mientras no se ha cargado nada. */
  readonly dirty: Signal<boolean>;
  /** Toma como guardado `value` o, sin él, lo que el formulario tiene ahora. */
  markSaved(value?: unknown): void;
}

/**
 * Sigue los cambios de un formulario para apagar su botón "Guardar" cuando no
 * hay nada que guardar. `draft` devuelve los datos tal como se enviarían
 * (recortados, ordenados): así quitar un espacio o volver a marcar lo mismo
 * no cuenta como cambio. Se compara por valor, en JSON.
 */
export function trackChanges(draft: () => unknown): ChangeTracker {
  const current = computed(() => JSON.stringify(draft()));
  const saved = signal<string | null>(null);

  return {
    dirty: computed(() => saved() !== null && current() !== saved()),
    markSaved: (...args: unknown[]) =>
      saved.set(args.length > 0 ? JSON.stringify(args[0]) : untracked(current)),
  };
}
