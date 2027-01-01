import type { SkillCategory } from "@/generated/prisma/enums";

export const skillCategories = {
  HIGH: "Noble",
  BUGEI: "Bugei",
  MERCHANT: "Marchande",
  LOW: "Dégradante",
} satisfies Record<SkillCategory, string>;
