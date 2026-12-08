import type { PrismaClient } from '../src/generated/client.js';

/**
 * DEMO katalog verisi. Tüm kayıtlar `is_demo = true` taşır ve adları
 * "Demo" önekiyle açıkça işaretlidir; gerçek marka/model bilgisi değildir.
 * Üretimde çalıştırılması engellenir (seed.ts).
 */
const DEMO_CATALOG = [
  {
    brand: 'Demo Marka Anadolu',
    slug: 'demo-anadolu',
    models: [
      {
        name: 'Demo Sedan',
        slug: 'demo-sedan',
        bodyType: 'SEDAN',
        fuel: 'DIESEL',
        tr: 'AUTOMATIC',
      },
      {
        name: 'Demo Hatch',
        slug: 'demo-hatch',
        bodyType: 'HATCHBACK',
        fuel: 'GASOLINE',
        tr: 'MANUAL',
      },
    ],
  },
  {
    brand: 'Demo Marka Ege',
    slug: 'demo-ege',
    models: [
      { name: 'Demo SUV', slug: 'demo-suv', bodyType: 'SUV', fuel: 'HYBRID', tr: 'AUTOMATIC' },
      {
        name: 'Demo EV',
        slug: 'demo-ev',
        bodyType: 'CROSSOVER',
        fuel: 'ELECTRIC',
        tr: 'AUTOMATIC',
      },
    ],
  },
] as const;

export async function seedDemo(prisma: PrismaClient): Promise<{ brands: number; models: number }> {
  let models = 0;
  for (const b of DEMO_CATALOG) {
    const brand = await prisma.brand.upsert({
      where: { slug: b.slug },
      create: { name: b.brand, slug: b.slug, isDemo: true },
      update: {},
    });
    for (const m of b.models) {
      const model = await prisma.vehicleModel.upsert({
        where: { brandId_slug: { brandId: brand.id, slug: m.slug } },
        create: {
          brandId: brand.id,
          name: m.name,
          slug: m.slug,
          bodyType: m.bodyType,
          isDemo: true,
        },
        update: {},
      });
      const exists = await prisma.trim.count({ where: { modelId: model.id } });
      if (exists === 0) {
        await prisma.trim.create({
          data: {
            modelId: model.id,
            name: 'Demo Donanım',
            yearFrom: 2020,
            fuelType: m.fuel,
            transmission: m.tr,
            isDemo: true,
          },
        });
      }
      models++;
    }
  }
  return { brands: DEMO_CATALOG.length, models };
}
