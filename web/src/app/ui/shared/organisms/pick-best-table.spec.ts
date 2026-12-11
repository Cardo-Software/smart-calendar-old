import type { PublicFloorTable } from '../../../core/domain/resources/floor-plans.models';
import { pickBestTable } from './booking-form';

const table = (
  name: string,
  capacity: number | null,
  status: PublicFloorTable['status'] = 'FREE',
): PublicFloorTable => ({ id: name, name, capacity, status, placement: null });

describe('pickBestTable (Elige por mí)', () => {
  it('la libre más chica donde caben, para no gastar una grande', () => {
    expect(pickBestTable([table('Mesa 7', 8), table('Mesa 3', 4), table('Mesa 6', 4)])?.name).toBe(
      'Mesa 3',
    );
  });

  it('salta las ocupadas y las chicas; empate por nombre con números bien ordenados', () => {
    expect(
      pickBestTable([
        table('Mesa 1', 2, 'TOO_SMALL'),
        table('Mesa 4', 4, 'UNAVAILABLE'),
        table('Mesa 10', 6),
        table('Mesa 9', 6),
      ])?.name,
    ).toBe('Mesa 9');
  });

  it('una mesa sin capacidad va al final; sin libres, nada', () => {
    expect(pickBestTable([table('Barra', null), table('Mesa 2', 6)])?.name).toBe('Mesa 2');
    expect(pickBestTable([table('Mesa 1', 2, 'UNAVAILABLE')])).toBeNull();
  });
});
