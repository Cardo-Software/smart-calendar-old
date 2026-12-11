import { formatPrice } from './money';

describe('money', () => {
  it('enseña los pesos del catálogo con su símbolo', () => {
    // El espacio duro y el orden los pone Intl; sólo importa que estén
    // los pesos, los centavos y el símbolo.
    expect(formatPrice(150)).toContain('150.00');
    expect(formatPrice(150)).toContain('$');
  });

  it('un precio sin centavos sigue enseñando los dos decimales', () => {
    expect(formatPrice(0)).toContain('0.00');
  });

  it('conserva los decimales que el backend manda con el precio', () => {
    expect(formatPrice(150.5)).toContain('150.50');
  });
});
