"use client";

import { useActionState } from "react";

import { WoundOptions } from "@/components/wound-options";
import { defaultWoundMultiplier } from "@/rules-engine/wounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { defaultDisadvantageCreditLimit } from "@/rules-engine/creation/character-schema";
import { saveCampaignSettings } from "./actions";

export function CampaignForm({
  campaign,
}: {
  campaign?: { woundMultiplier: number; id: string; name: string; disadvantageCreditLimit: number };
}) {
  const [message, action, pending] = useActionState(
    saveCampaignSettings.bind(null, campaign?.id ?? ""),
    "",
  );
  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-1 text-sm">
        Nom de la campagne
        <Input
          name="name"
          required
          maxLength={100}
          defaultValue={campaign?.name ?? ""}
          key={campaign?.name}
        />
      </label>
      <label className="grid gap-1 text-sm">
        XP maximum accordés par les désavantages à la création
        <Input
          key={campaign?.disadvantageCreditLimit}
          name="disadvantageCreditLimit"
          type="number"
          required
          min={0}
          max={2_147_483_647}
          defaultValue={campaign?.disadvantageCreditLimit ?? defaultDisadvantageCreditLimit}
        />
      </label>
      <label className="grid gap-1 text-sm">
        Héroïsme · PV par niveau après Indemne
        <select
          className="rounded-md border bg-background p-2"
          key={campaign?.woundMultiplier}
          name="woundMultiplier"
          defaultValue={campaign?.woundMultiplier ?? defaultWoundMultiplier}
        >
          <WoundOptions />
        </select>
      </label>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {campaign ? "Enregistrer" : "Créer la campagne"}
      </Button>
      <p role="status" className="text-sm">
        {message}
      </p>
    </form>
  );
}
