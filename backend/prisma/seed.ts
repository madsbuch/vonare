import "dotenv/config";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { mnemonicToAccount } from "viem/accounts";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const ANVIL_MNEMONIC =
  "test test test test test test test test test test test junk";

function addressAt(index: number): string {
  return mnemonicToAccount(ANVIL_MNEMONIC, {
    addressIndex: index,
  }).address.toLowerCase();
}

// 25 seed profiles (mnemonic indices 1–25; index 0 is the demo user)
const SEED_PROFILES = [
  { name: "Sophia", age: 27, bio: "Yoga instructor who loves sunsets and matcha lattes", w: 400, h: 500 },
  { name: "Liam", age: 29, bio: "Climbing enthusiast and amateur chef", w: 450, h: 500 },
  { name: "Emma", age: 24, bio: "Graduate student in marine biology. Scuba diver", w: 380, h: 480 },
  { name: "Noah", age: 31, bio: "Runs a small coffee roastery. Jazz and vinyl collector", w: 420, h: 520 },
  { name: "Olivia", age: 26, bio: "Freelance photographer capturing city life", w: 460, h: 500 },
  { name: "Ethan", age: 28, bio: "Software dev by day, drummer by night", w: 400, h: 480 },
  { name: "Ava", age: 23, bio: "Art history major with a weakness for pastries", w: 440, h: 520 },
  { name: "Mason", age: 33, bio: "Veterinarian. Two rescue dogs and a cat", w: 410, h: 500 },
  { name: "Isabella", age: 25, bio: "Teaching English abroad. Currently in Lisbon", w: 390, h: 490 },
  { name: "Lucas", age: 30, bio: "Trail runner training for my first ultra marathon", w: 430, h: 510 },
  { name: "Mia", age: 22, bio: "Studying architecture. Obsessed with brutalism", w: 400, h: 530 },
  { name: "James", age: 34, bio: "Civil engineer who builds bridges and terrible puns", w: 450, h: 480 },
  { name: "Charlotte", age: 28, bio: "Pastry chef specializing in French desserts", w: 380, h: 500 },
  { name: "Alexander", age: 26, bio: "Working on my first novel. Cat person", w: 420, h: 490 },
  { name: "Amelia", age: 29, bio: "ER nurse. Camping and stargazing on my days off", w: 460, h: 510 },
  { name: "Benjamin", age: 32, bio: "Mechanical engineer restoring a 1967 Mustang", w: 400, h: 520 },
  { name: "Harper", age: 24, bio: "Yoga and pottery. Looking for concert buddies", w: 440, h: 480 },
  { name: "Daniel", age: 27, bio: "Landscape architect. Weekend surfer", w: 410, h: 500 },
  { name: "Evelyn", age: 35, bio: "Sommelier and food writer. Knows every wine bar in town", w: 390, h: 510 },
  { name: "Henry", age: 23, bio: "Physics PhD student. Board game nights are sacred", w: 430, h: 490 },
  { name: "Luna", age: 26, bio: "Graphic designer and plant parent to 47 succulents", w: 400, h: 500 },
  { name: "Sebastian", age: 30, bio: "High school history teacher. Trivia champion", w: 450, h: 520 },
  { name: "Aria", age: 25, bio: "Classical violinist moonlighting as a DJ", w: 380, h: 480 },
  { name: "Jack", age: 28, bio: "Firefighter. Cooks a mean paella", w: 420, h: 510 },
  { name: "Chloe", age: 31, bio: "Marine biologist. Saving coral reefs one dive at a time", w: 440, h: 500 },
];

async function main() {
  console.log("Seeding database...");

  // Seed 25 profiles with Anvil-derived addresses
  const profiles = SEED_PROFILES.map((p, i) => ({
    address: addressAt(i + 1),
    displayName: p.name,
    age: p.age,
    bio: p.bio,
    photoUrl: `https://placekitten.com/${p.w}/${p.h}`,
    encryptedPrivateProfile: `demo-encrypted-${p.name.toLowerCase()}`,
  }));

  for (const profile of profiles) {
    await prisma.profile.upsert({
      where: { address: profile.address },
      update: profile,
      create: profile,
    });
  }
  console.log(`  Seeded ${profiles.length} profiles`);

  // Seed encryption keys for each profile
  const keys = SEED_PROFILES.map((p, i) => ({
    address: addressAt(i + 1),
    commsPublicKey: `0xdemo-comms-pub-${p.name.toLowerCase()}`,
    profilePublicKey: `0xdemo-profile-pub-${p.name.toLowerCase()}`,
  }));

  for (const key of keys) {
    await prisma.encryptionKeys.upsert({
      where: { address: key.address },
      update: key,
      create: key,
    });
  }
  console.log(`  Seeded ${keys.length} encryption key sets`);

  // Seed matcher (mnemonic index 26)
  const matcherAddress = addressAt(26);
  await prisma.matcher.upsert({
    where: { address: matcherAddress },
    update: { displayName: "DemoMatcher", bio: "Demo matching service" },
    create: {
      address: matcherAddress,
      displayName: "DemoMatcher",
      bio: "Demo matching service",
    },
  });
  console.log(`  Seeded matcher at ${matcherAddress}`);

  console.log("Seeding complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
