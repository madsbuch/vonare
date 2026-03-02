import { mock } from "bun:test";

// In-memory stores for mock prisma
export const stores = {
  profiles: new Map<string, any>(),
  encryptionKeys: new Map<string, any>(),
  keyPackages: [] as any[],
  matchers: new Map<string, any>(),
};

export function resetStores() {
  stores.profiles.clear();
  stores.encryptionKeys.clear();
  stores.keyPackages = [];
  stores.matchers.clear();
}

// Mock contract state
export const contractState = {
  matchers: new Set<string>(),
  swipeRightPairs: new Set<string>(), // "from:lead" format
  events: [] as any[],
};

export function resetContractState() {
  contractState.matchers.clear();
  contractState.swipeRightPairs.clear();
  contractState.events = [];
}

// Mock the contract module
mock.module("../src/lib/contract", () => ({
  isMatcher: async (address: string) =>
    contractState.matchers.has(address.toLowerCase()),
  hasSwipedRight: async (from: string, lead: string) =>
    contractState.swipeRightPairs.has(
      `${from.toLowerCase()}:${lead.toLowerCase()}`
    ),
  getEventsForAddress: async (_address: string) => contractState.events,
}));

// Mock the db module with in-memory stores
mock.module("../src/lib/db", () => ({
  prisma: {
    profile: {
      upsert: async ({ where, create, update }: any) => {
        const existing = stores.profiles.get(where.address);
        const data = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { ...create, createdAt: new Date(), updatedAt: new Date() };
        stores.profiles.set(where.address, data);
        return data;
      },
      findUnique: async ({ where, select }: any) => {
        const profile = stores.profiles.get(where.address);
        if (!profile) return null;
        if (!select) return profile;
        const result: any = {};
        for (const key of Object.keys(select)) {
          if (select[key] && key in profile) result[key] = profile[key];
        }
        return result;
      },
    },
    encryptionKeys: {
      upsert: async ({ where, create, update }: any) => {
        const existing = stores.encryptionKeys.get(where.address);
        const data = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { ...create, createdAt: new Date(), updatedAt: new Date() };
        stores.encryptionKeys.set(where.address, data);
        return data;
      },
      findUnique: async ({ where, select }: any) => {
        const keys = stores.encryptionKeys.get(where.address);
        if (!keys) return null;
        if (!select) return keys;
        const result: any = {};
        for (const key of Object.keys(select)) {
          if (select[key] && key in keys) result[key] = keys[key];
        }
        return result;
      },
    },
    keyPackage: {
      create: async ({ data }: any) => {
        const pkg = {
          id: crypto.randomUUID(),
          ...data,
          createdAt: new Date(),
        };
        stores.keyPackages.push(pkg);
        return pkg;
      },
      findMany: async ({ where, select, orderBy }: any) => {
        let results = stores.keyPackages.filter(
          (pkg: any) => pkg.to === where.to
        );
        if (orderBy?.createdAt === "desc") {
          results.sort(
            (a: any, b: any) => b.createdAt.getTime() - a.createdAt.getTime()
          );
        }
        if (select) {
          results = results.map((pkg: any) => {
            const result: any = {};
            for (const key of Object.keys(select)) {
              if (select[key] && key in pkg) result[key] = pkg[key];
            }
            return result;
          });
        }
        return results;
      },
    },
    matcher: {
      findMany: async ({ select }: any) => {
        const all = Array.from(stores.matchers.values());
        if (!select) return all;
        return all.map((m: any) => {
          const result: any = {};
          for (const key of Object.keys(select)) {
            if (select[key] && key in m) result[key] = m[key];
          }
          return result;
        });
      },
      upsert: async ({ where, create, update }: any) => {
        const existing = stores.matchers.get(where.address);
        const data = existing
          ? { ...existing, ...update, updatedAt: new Date() }
          : { ...create, createdAt: new Date(), updatedAt: new Date() };
        stores.matchers.set(where.address, data);
        return data;
      },
    },
  },
}));
