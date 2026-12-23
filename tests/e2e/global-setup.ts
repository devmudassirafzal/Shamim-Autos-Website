import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];
const ENOUGH = 500;

/** The tests buy this product for real, so it would sell out after a few runs. */
export default async function globalSetup() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set. The browser tests need a test database.');
  if (!LOCAL.includes(new URL(connectionString).hostname))
    throw new Error('The browser tests place orders, so they only run with a database on this computer.');

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const variants = await db.productVariant.findMany({
      where: { product: { slug: 'rear-brake-shoe-set' }, stock: { lt: ENOUGH } },
      select: { id: true, stock: true },
    });
    for (const { id, stock } of variants)
      await db.productVariant.update({
        where: { id },
        data: {
          stock: ENOUGH,
          stockMovements: { create: { change: ENOUGH - stock, reason: 'ADJUSTMENT', note: 'Browser tests' } },
        },
      });
  } finally {
    await db.$disconnect();
  }
}
