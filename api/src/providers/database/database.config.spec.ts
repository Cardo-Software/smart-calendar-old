import { buildDatabaseOptions, parseDatabaseUrl } from './database.config';

describe('parseDatabaseUrl', () => {
  it('descompone una URL mysql estándar', () => {
    expect(
      parseDatabaseUrl('mysql://app:s3cret@db.local:3307/smart_calendar'),
    ).toEqual({
      host: 'db.local',
      port: 3307,
      user: 'app',
      password: 's3cret',
      database: 'smart_calendar',
    });
  });

  it('asume el puerto 3306 y decodifica caracteres percent-encoded', () => {
    const target = parseDatabaseUrl('mysql://root:p%40ss@localhost/citas');

    expect(target.port).toBe(3306);
    expect(target.password).toBe('p@ss');
  });

  it.each(['no-es-url', 'mysql://root@localhost/', 'mysql:///db'])(
    'rechaza %p',
    (raw) => {
      expect(() => parseDatabaseUrl(raw)).toThrow(/DATABASE_URL/);
    },
  );
});

describe('buildDatabaseOptions', () => {
  it('nunca sincroniza el esquema y fija la zona en UTC', () => {
    const options = buildDatabaseOptions({
      url: 'mysql://root@localhost/smart_calendar',
      isProduction: false,
      entities: [],
    });

    expect(options.synchronize).toBe(false);
    expect(options.timezone).toBe('Z');
  });

  it('en producción sólo registra errores', () => {
    const options = buildDatabaseOptions({
      url: 'mysql://root@localhost/smart_calendar',
      isProduction: true,
      entities: [],
    });

    expect(options.logging).toEqual(['error']);
  });
});
