import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { categories } from "@/features/catalog/categories";
import { AdminCatalog } from "@/features/catalog/admin-catalog";
import { CatalogList } from "@/features/catalog/catalog-list";
import { loadCategory } from "@/features/catalog/queries";
import { MenuLink } from "@/components/menu-link";
import { requireSession } from "@/lib/require-session";

type Props = { params: Promise<{ category: string }> };

export default function CategoryPage({ params }: Props) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 text-shadow-black text-shadow-md">
        <MenuLink />
        <Link
          href="/catalogue"
          className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
        >
          <ArrowLeft size={16} aria-hidden />
          Catalogue
        </Link>
      </div>
      <Suspense fallback={<p role="status">Chargement du catalogue…</p>}>
        <CategoryContent params={params} />
      </Suspense>
    </main>
  );
}

async function CategoryContent({ params }: Props) {
  const { category: slug } = await params;
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  const session = await requireSession();
  const options = await loadCategory(category).catch((error) => {
    console.error("Catalogue", slug, error);
    return null;
  });
  return (
    <>
      <h1 className="my-5 flex items-center gap-3 font-serif text-4xl tracking-tight sm:text-5xl">
        <category.icon aria-hidden className="size-8 text-primary" />
        {category.plural}
      </h1>
      {options ? (
        session.user.role === "ADMIN" && category.slug !== "equipement" ? (
          <AdminCatalog key={slug} category={category.slug} options={options} />
        ) : (
          <CatalogList key={slug} options={options} />
        )
      ) : (
        <p role="alert">Catalogue indisponible. Rechargez la page pour réessayer.</p>
      )}
    </>
  );
}
