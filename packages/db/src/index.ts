import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/prisma/client.ts';

export * from './generated/prisma/client.ts';

/** A Prisma client or an interactive-transaction client. Core services accept either. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

export function createPrismaClient(
  connectionString: string | undefined = process.env.DATABASE_URL,
): PrismaClient {
  if (!connectionString) throw new Error('DATABASE_URL is not set');
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // Query errors are thrown to the caller and logged once by the app's structured logger.
    // Prisma's own 'error' channel would also print errors the code handles on purpose
    // (serialization retries, slug collisions), unredacted, to stdout.
    log: ['warn'],
  });
}

// Reuse one client across hot reloads in development (each reload would otherwise open a new pool).
const globalForPrisma = globalThis as unknown as { sigilPrisma?: PrismaClient };

export const prisma: PrismaClient = globalForPrisma.sigilPrisma ?? createPrismaClient();
if (process.env.NODE_ENV !== 'production') globalForPrisma.sigilPrisma = prisma;
