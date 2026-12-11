import 'reflect-metadata';

import { hash } from 'bcryptjs';
import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';

import { buildDatabaseOptions } from '../../src/providers/database/database.config';
import {
  AccountEntity,
  AccountRole,
  BookingEntity,
  BookingStatus,
  BusinessEntity,
  BusinessType,
  ClientEntity,
  ResourceEntity,
  ResourceKind,
  ResourceScheduleEntity,
  ResourceServiceEntity,
  SMART_CALENDAR_ENTITIES,
  ServiceEntity,
} from '../../src/domain/smart_calendar/entities';

/**
 * Siembra negocios demo para probar las familias de verticales: una
 * estética (profesionales + servicios + portafolio), un restaurante (mesas
 * con capacidad + reserva de mesa) y una barbería con la tarjeta de sellos
 * activa. Idempotente: si el slug ya existe, no toca nada.
 *
 *   npm run db:seed
 *
 * Cuentas:  demo-estetica@smartcalendar.app / Demo1234!
 *           demo-restaurante@smartcalendar.app / Demo1234!
 *           demo-barberia@smartcalendar.app / Demo1234!
 *   Cliente (en todos): maria.cliente@example.com (tel. 5512345678) / Demo1234!
 */
const PASSWORD = process.env['SEED_PASSWORD'] ?? 'Demo1234!';
// La misma que la de los dueños: una sola contraseña para todas las cuentas demo.
const CLIENT_PASSWORD = PASSWORD;

/** Lunes a sábado, 09:00-14:00 y 16:00-20:00. */
const SPLIT_WEEK = [1, 2, 3, 4, 5, 6].flatMap((weekday) => [
  { weekday, start_minute: 9 * 60, end_minute: 14 * 60 },
  { weekday, start_minute: 16 * 60, end_minute: 20 * 60 },
]);

/** Todos los días, 13:00-23:00. */
const RESTAURANT_WEEK = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  start_minute: 13 * 60,
  end_minute: 23 * 60,
}));

interface SeedBusiness {
  slug: string;
  name: string;
  type: BusinessType;
  headline: string;
  description: string;
  ownerEmail: string;
  services: {
    name: string;
    duration: number;
    price: number | null;
    /** Tarjeta de sellos: cada N visitas, la siguiente gratis. */
    loyaltyVisits?: number;
    /** Visitas ya atendidas de la clienta demo, para probar la tarjeta. */
    pastVisits?: number;
  }[];
  resources: {
    name: string;
    description: string;
    kind: ResourceKind;
    capacity: number | null;
  }[];
  schedule: { weekday: number; start_minute: number; end_minute: number }[];
}

const BUSINESSES: SeedBusiness[] = [
  {
    slug: 'estetica-luz',
    name: 'Estética Luz',
    type: BusinessType.SALON,
    headline: 'Tu look, sin esperas',
    description:
      'Corte, color y tratamientos con cita en línea. Elige a tu estilista y tu hora.',
    ownerEmail: 'demo-estetica@smartcalendar.app',
    services: [
      { name: 'Corte de cabello', duration: 45, price: 250 },
      { name: 'Tinte completo', duration: 120, price: 900 },
      { name: 'Peinado', duration: 30, price: 200 },
    ],
    resources: [
      {
        name: 'Ana Torres',
        description: 'Colorista',
        kind: ResourceKind.STAFF,
        capacity: null,
      },
      {
        name: 'Luis Vega',
        description: 'Cortes y barba',
        kind: ResourceKind.STAFF,
        capacity: null,
      },
    ],
    schedule: SPLIT_WEEK,
  },
  {
    slug: 'la-trattoria',
    name: 'La Trattoria',
    type: BusinessType.RESTAURANT,
    headline: 'Reserva tu mesa',
    description:
      'Cocina italiana de temporada. Reserva en segundos y te guardamos la mesa.',
    ownerEmail: 'demo-restaurante@smartcalendar.app',
    services: [{ name: 'Reserva de mesa', duration: 90, price: null }],
    resources: [
      {
        name: 'Mesa 1',
        description: 'Ventana',
        kind: ResourceKind.TABLE,
        capacity: 2,
      },
      {
        name: 'Mesa 2',
        description: 'Salón',
        kind: ResourceKind.TABLE,
        capacity: 4,
      },
      {
        name: 'Mesa 3',
        description: 'Terraza',
        kind: ResourceKind.TABLE,
        capacity: 6,
      },
    ],
    schedule: RESTAURANT_WEEK,
  },
  {
    // Tarjeta de sellos lista para probar: a María le falta un corte para el
    // gratis, ya ganó un perfilado gratis y lleva dos cortes infantiles.
    slug: 'barberia-el-filo',
    name: 'Barbería El Filo',
    type: BusinessType.BARBERSHOP,
    headline: 'Corte y barba con cita',
    description:
      'Cortes clásicos y modernos, perfilado de barba y cortes para niños. Cada 5 visitas, la 6ª gratis.',
    ownerEmail: 'demo-barberia@smartcalendar.app',
    services: [
      {
        name: 'Corte de pelo',
        duration: 30,
        price: 200,
        loyaltyVisits: 5,
        pastVisits: 4,
      },
      {
        name: 'Perfilado de barba',
        duration: 20,
        price: 120,
        loyaltyVisits: 5,
        pastVisits: 5,
      },
      {
        name: 'Corte infantil',
        duration: 30,
        price: 150,
        loyaltyVisits: 5,
        pastVisits: 2,
      },
    ],
    resources: [
      {
        name: 'Beto Ramírez',
        description: 'Fades y barba',
        kind: ResourceKind.STAFF,
        capacity: null,
      },
      {
        name: 'Iván Cruz',
        description: 'Cortes clásicos y niños',
        kind: ResourceKind.STAFF,
        capacity: null,
      },
    ],
    schedule: SPLIT_WEEK,
  },
];

/** Hoy a medianoche, menos `days`, como hora de pared guardada como UTC. */
function daysAgo(days: number, hour = 0): Date {
  const now = new Date();
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - days,
      hour,
    ),
  );
}

async function seedBusiness(
  dataSource: DataSource,
  seed: SeedBusiness,
): Promise<void> {
  await dataSource.transaction(async (manager) => {
    if (await manager.existsBy(BusinessEntity, { slug: seed.slug })) {
      console.log(`- ${seed.slug}: ya existe, se omite.`);
      return;
    }

    const business = await manager.save(
      manager.create(BusinessEntity, {
        slug: seed.slug,
        name: seed.name,
        type: seed.type,
        timezone: 'America/Mexico_City',
        address: 'Av. Reforma 123, Ciudad de México',
        phone: '5555555555',
        contact_email: seed.ownerEmail,
        photo: null,
        headline: seed.headline,
        description: seed.description,
        google_review_url: null,
        reminders_enabled: true,
        reminder_hours_before: 24,
      }),
    );

    await manager.save(
      manager.create(AccountEntity, {
        business_id: business.id,
        email: seed.ownerEmail,
        password_hash: await hash(PASSWORD, 10),
        name: 'Dueño demo',
        role: AccountRole.OWNER,
        // Las cuentas demo entran sin pasar por el correo de verificación.
        email_verified_at: new Date(),
        email_verification_sent_at: null,
      }),
    );

    const services = await manager.save(
      seed.services.map((service) =>
        manager.create(ServiceEntity, {
          business_id: business.id,
          name: service.name,
          duration_minutes: service.duration,
          price: service.price,
          loyalty_visits: service.loyaltyVisits ?? null,
          // Activa desde hace dos meses: las visitas demo ya cuentan.
          loyalty_since: service.loyaltyVisits ? daysAgo(60) : null,
          archived_at: null,
        }),
      ),
    );

    const resources = await manager.save(
      seed.resources.map((resource) =>
        manager.create(ResourceEntity, {
          business_id: business.id,
          name: resource.name,
          kind: resource.kind,
          description: resource.description,
          photo: null,
          capacity: resource.capacity,
          archived_at: null,
        }),
      ),
    );

    for (const resource of resources) {
      await manager.insert(
        ResourceScheduleEntity,
        seed.schedule.map((entry) => ({ resource_id: resource.id, ...entry })),
      );
      await manager.insert(
        ResourceServiceEntity,
        services.map((service) => ({
          resource_id: resource.id,
          service_id: service.id,
        })),
      );
    }

    const client = await manager.save(
      manager.create(ClientEntity, {
        business_id: business.id,
        name: 'María Cliente',
        phone: '5512345678',
        email: 'maria.cliente@example.com',
        password_hash: await hash(CLIENT_PASSWORD, 10),
        // Sin registered_at la ficha es de mostrador y no puede entrar.
        registered_at: new Date(),
        email_verified_at: new Date(),
      }),
    );

    // Una reserva mañana a las 17:00 (hora local del negocio, guardada como UTC).
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const startsAt = new Date(
      Date.UTC(
        tomorrow.getUTCFullYear(),
        tomorrow.getUTCMonth(),
        tomorrow.getUTCDate(),
        17,
        0,
      ),
    );

    await manager.save(
      manager.create(BookingEntity, {
        business_id: business.id,
        resource_id: resources[0].id,
        service_id: services[0].id,
        client_id: client.id,
        starts_at: startsAt,
        ends_at: new Date(
          startsAt.getTime() + services[0].duration_minutes * 60_000,
        ),
        status: BookingStatus.PENDING,
        party_size: seed.type === BusinessType.RESTAURANT ? 2 : null,
        notes: null,
        reminder_sent_at: null,
      }),
    );

    // Visitas pasadas ya atendidas: una cada dos días, a una hora distinta
    // por servicio para que no se encimen en la agenda.
    for (const [index, service] of services.entries()) {
      const count = seed.services[index].pastVisits ?? 0;

      for (let visit = 1; visit <= count; visit++) {
        const startsAt = daysAgo(visit * 2, 10 + index * 2);

        await manager.save(
          manager.create(BookingEntity, {
            business_id: business.id,
            resource_id: resources[0].id,
            service_id: service.id,
            client_id: client.id,
            starts_at: startsAt,
            ends_at: new Date(
              startsAt.getTime() + service.duration_minutes * 60_000,
            ),
            status: BookingStatus.COMPLETED,
            party_size: null,
            notes: null,
            loyalty_reward: false,
            reminder_sent_at: null,
          }),
        );
      }
    }

    console.log(`- ${seed.slug}: creado (${seed.ownerEmail} / ${PASSWORD}).`);
  });
}

async function main(): Promise<void> {
  loadEnv();
  const dataSource = new DataSource(
    buildDatabaseOptions({
      url: process.env['DATABASE_URL'] ?? '',
      isProduction: false,
      entities: SMART_CALENDAR_ENTITIES,
    }),
  );

  await dataSource.initialize();

  try {
    for (const seed of BUSINESSES) {
      await seedBusiness(dataSource, seed);
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
