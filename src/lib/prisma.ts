import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

// A regenerated client can replace the constructor during a Next.js hot reload.
const cachedClient = globalForPrisma.prisma;
export const prisma =
  cachedClient instanceof PrismaClient
    ? cachedClient
    : new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
      });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
