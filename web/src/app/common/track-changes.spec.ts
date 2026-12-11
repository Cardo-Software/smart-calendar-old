import { signal } from '@angular/core';

import { trackChanges } from './track-changes';

describe('trackChanges', () => {
  it('no marca cambios antes de cargar', () => {
    const name = signal('Ana');
    const changes = trackChanges(() => ({ name: name() }));

    name.set('Eva');

    expect(changes.dirty()).toBe(false);
  });

  it('marca cambios al editar y los quita al volver a lo guardado', () => {
    const name = signal('Ana');
    const changes = trackChanges(() => ({ name: name().trim() }));
    changes.markSaved();

    name.set('Eva');
    expect(changes.dirty()).toBe(true);

    name.set('Ana ');
    expect(changes.dirty()).toBe(false);
  });

  it('markSaved con valor toma lo enviado, no lo que hay ahora', () => {
    const name = signal('Eva');
    const changes = trackChanges(() => ({ name: name() }));

    changes.markSaved({ name: 'Ana' });
    expect(changes.dirty()).toBe(true);

    changes.markSaved({ name: 'Eva' });
    expect(changes.dirty()).toBe(false);
  });
});
