import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';

const globalStore = globalThis as { prisma?: PrismaClient };

/** Created on first use, so pages that need no data still build and run without a database. */
export function db(): PrismaClient {
  if (!globalStore.prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is not set. See .env.example.');
    globalStore.prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }
  return globalStore.prisma;
}
