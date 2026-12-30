import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { CampaignForm } from "@/features/campaigns/campaign-form";
import { listCampaigns } from "@/features/campaigns/campaign-service";
import { Section } from "@/features/character-builder/components/fields";
import { auth } from "@/lib/auth";

export default function CampaignsPage() {
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-4 py-8">
      <Link href="/personnages" className="text-sm text-primary hover:underline">
        Mes personnages
      </Link>
      <h1 className="font-serif text-4xl">Paramètres de campagne</h1>
      <Suspense fallback={<p role="status">Chargement des campagnes…</p>}>
        <Campaigns />
      </Suspense>
    </main>
  );
}

async function Campaigns() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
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
