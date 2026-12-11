import { isValidSlug, slugify, withSuffix } from './slug';

describe('slugify', () => {
  it.each([
    ['Estética Luz & Sol', 'estetica-luz-sol'],
    ['  La Barbería del Ñandú  ', 'la-barberia-del-nandu'],
    ['Café---Central', 'cafe-central'],
    ['Spa', 'spa'],
  ])('convierte %p en %p', (name, expected) => {
    expect(slugify(name)).toBe(expected);
  });

  it('nunca devuelve algo inválido aunque el nombre sea basura', () => {
    expect(isValidSlug(slugify('!!!'))).toBe(true);
    expect(isValidSlug(slugify('Ab'))).toBe(true);
  });

  it('respeta el límite de 60 caracteres', () => {
    const slug = slugify('a'.repeat(80));
    expect(slug).toHaveLength(60);
    expect(isValidSlug(slug)).toBe(true);
  });
});

describe('withSuffix', () => {
  it('añade el intento sin pasarse del límite', () => {
    expect(withSuffix('estetica-luz', 2)).toBe('estetica-luz-2');
    expect(withSuffix('a'.repeat(60), 12)).toHaveLength(60);
  });
});

describe('isValidSlug', () => {
  it.each(['mi-negocio', 'spa1', 'abc'])('acepta %p', (slug) => {
    expect(isValidSlug(slug)).toBe(true);
  });

  it.each(['-mal', 'Mal', 'ab', 'con espacio', 'fin-'])(
    'rechaza %p',
    (slug) => {
      expect(isValidSlug(slug)).toBe(false);
    },
  );
});
