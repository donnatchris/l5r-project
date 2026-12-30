import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { auth } from "@/lib/auth";
import { FiveRings } from "../five-rings";
import Loading from "../loading";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="relative isolate grid flex-1 place-items-center px-4 py-10">
      <Image
        src="/calligraphie.webp"
        alt=""
        fill
        sizes="100vw"
        className="-z-10 object-cover object-[72%_center] opacity-70"
      />
      <Suspense fallback={<Loading />}>
        <GuestOnly>{children}</GuestOnly>
      </Suspense>
    </main>
  );
}

async function GuestOnly({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) {
    redirect("/personnages");
  }

  return (
    <div className="w-full max-w-[26rem]">
      <Link
        href="/"
        aria-label="Retour à l’accueil"
        className="mx-auto mb-6 block w-fit rounded-full outline-offset-4 focus-visible:outline-2 focus-visible:outline-primary"
      >
        <FiveRings className="w-20" />
      </Link>
      {children}
    </div>
  );
}
