import { TestBed } from '@angular/core/testing';

import { ColorSchemeService } from './color-scheme.service';

describe('ColorSchemeService', () => {
  const root = document.documentElement;

  function setup(): ColorSchemeService {
    const service = TestBed.inject(ColorSchemeService);
    TestBed.tick();

    return service;
  }

  afterEach(() => {
    localStorage.clear();
    root.classList.remove('ion-palette-dark');
  });

  it('mientras nadie elija, sigue al teléfono', () => {
    const service = setup();

    expect(service.preference()).toBe('system');
    expect(root.classList.contains('ion-palette-dark')).toBe(false);
  });

  it('elegir el oscuro lo enciende y lo recuerda', () => {
    const service = setup();

    service.choose('dark');
    TestBed.tick();

    expect(root.classList.contains('ion-palette-dark')).toBe(true);
    expect(localStorage.getItem('sc.colorScheme')).toBe('dark');
  });

  it('volver al claro lo apaga', () => {
    localStorage.setItem('sc.colorScheme', 'dark');
    const service = setup();
    expect(root.classList.contains('ion-palette-dark')).toBe(true);

    service.choose('light');
    TestBed.tick();

    expect(root.classList.contains('ion-palette-dark')).toBe(false);
  });

  it('un valor guardado que no reconoce vuelve a seguir al teléfono', () => {
    localStorage.setItem('sc.colorScheme', 'sepia');

    expect(setup().preference()).toBe('system');
  });
});
