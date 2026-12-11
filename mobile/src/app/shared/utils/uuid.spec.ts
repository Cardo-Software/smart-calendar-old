import { isUuid } from './uuid';

describe('isUuid', () => {
  it('acepta un id de la API y rechaza lo demás', () => {
    expect(isUuid('1035f6ed-bc41-4abf-9f8f-f1a5b39f4a4b')).toBe(true);
    expect(isUuid('1035F6ED-BC41-4ABF-9F8F-F1A5B39F4A4B')).toBe(true);
    expect(isUuid('../services/1035f6ed-bc41-4abf-9f8f-f1a5b39f4a4b')).toBe(
      false,
    );
    expect(isUuid('1035f6ed-bc41-4abf-9f8f-f1a5b39f4a4b/x')).toBe(false);
    expect(isUuid('')).toBe(false);
    expect(isUuid(null)).toBe(false);
  });
});
