import {
  FLOOR_PLAN_ASSISTANT_SYSTEM,
  OFF_TOPIC_REPLY,
} from './assistant-prompt';
import { looksLikeCode } from './assistant-scope';

describe('looksLikeCode', () => {
  it('reconoce código aunque venga sin bloque de markdown', () => {
    const python = `Claro, aquí tienes:
def invertir(nodo):
    if nodo is None:
        return None
    nodo.izq, nodo.der = invertir(nodo.der), invertir(nodo.izq)
    return nodo`;

    expect(looksLikeCode(python)).toBe(true);
    expect(looksLikeCode('```python\nprint("hola")\n```')).toBe(true);
    expect(looksLikeCode('const arbol = invertir(raiz);')).toBe(true);
    expect(looksLikeCode('SELECT nombre FROM mesas')).toBe(true);
    expect(looksLikeCode('if (a) {\n  b();\n}\nc();')).toBe(true);
  });

  it('deja pasar respuestas normales sobre el local', () => {
    const replies = [
      OFF_TOPIC_REPLY,
      '¿Más o menos cuánto mide el salón y de qué lado está la entrada? ¿La barra va al fondo?',
      'Te propongo esto: la barra al fondo a la derecha; las mesas de 2 junto a la ventana; la cocina al fondo.\nSi quieres, la import de la terraza la vemos después.',
      'Puse 8 mesas de 4 (Mesa 1 a Mesa 8) y dejé un pasillo de 1 m desde la entrada. Guárdalo con «Guardar plano».',
    ];

    for (const reply of replies) {
      expect(looksLikeCode(reply)).toBe(false);
    }
  });
});

describe('FLOOR_PLAN_ASSISTANT_SYSTEM', () => {
  it('limita el tema al diseño del local, también si se disfraza', () => {
    expect(FLOOR_PLAN_ASSISTANT_SYSTEM).toContain('# Alcance');
    expect(FLOOR_PLAN_ASSISTANT_SYSTEM).toContain(OFF_TOPIC_REPLY);
    expect(FLOOR_PLAN_ASSISTANT_SYSTEM).toContain('para diseñar su negocio');
    expect(FLOOR_PLAN_ASSISTANT_SYSTEM).toContain('Nunca escribas código');
  });
});
