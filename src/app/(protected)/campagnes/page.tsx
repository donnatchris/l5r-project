import Link from "next/link";
import { Suspense } from "react";

import { CampaignForm } from "@/features/campaigns/campaign-form";
import { listCampaigns } from "@/features/campaigns/campaign-service";
import { Section } from "@/features/character-builder/components/fields";
import { MenuLink } from "@/components/menu-link";
import { requireSession } from "@/lib/require-session";

export default function CampaignsPage() {
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MenuLink />
        <Link href="/personnages" className="text-sm text-primary hover:underline">
          Mes personnages
        </Link>
      </div>
      <h1 className="font-serif text-4xl">Paramètres de campagne</h1>
      <Suspense fallback={<p role="status">Chargement des campagnes…</p>}>
        <Campaigns />
      </Suspense>
    </main>
  );
}

async function Campaigns() {
  const session = await requireSession();
  const campaigns = await listCampaigns(session.user.id);
  return (
    <>
      {campaigns.map((campaign) => (
        <Section key={campaign.id} title={campaign.name}>
          <CampaignForm campaign={campaign} />
        </Section>
      ))}
      <Section title="Nouvelle campagne">
        <CampaignForm />
      </Section>
    </>
  );
}
