import assert from "node:assert/strict";
import test from "node:test";

import type { Prisma } from "@/generated/prisma/client";
import { deleteCharacters } from "./delete-characters";

function mockTransaction() {
  const calls: unknown[] = [];
  const tx = {
    characterSkill: {
      async deleteMany(args: Prisma.CharacterSkillDeleteManyArgs) {
        await Promise.resolve();
        calls.push(["skills", args.where]);
        return { count: 4 };
      },
    },
    character: {
      async deleteMany(args: Prisma.CharacterDeleteManyArgs) {
        calls.push(["characters", args.where]);
        return { count: 1 };
      },
    },
  };
  return { calls, tx: tx as unknown as Prisma.TransactionClient };
}

test("la suppression attend la cascade des compétences avant le journal d’XP du personnage", async () => {
  const { calls, tx } = mockTransaction();
  const result = await deleteCharacters(tx, { ownerId: "alice", id: "akira" });
  assert.deepEqual(calls, [
    ["skills", { character: { ownerId: "alice", id: "akira" } }],
    ["characters", { ownerId: "alice", id: "akira" }],
  ]);
  assert.equal(result.count, 1);
});

test("la suppression du compte limite les deux opérations au propriétaire", async () => {
  const { calls, tx } = mockTransaction();
  await deleteCharacters(tx, { ownerId: "alice", all: true });
  assert.deepEqual(calls, [
    ["skills", { character: { ownerId: "alice" } }],
    ["characters", { ownerId: "alice" }],
  ]);
});
