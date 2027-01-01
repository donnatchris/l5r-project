import Link from "next/link";
import { MenuLink } from "@/components/menu-link";
import { sections } from "@/features/catalog/categories";
import styles from "./catalogue.module.css";

export const metadata = { title: "Catalogue · La Légende des Cinq Anneaux" };

export default function CatalogPage() {
  return (
    <main className={styles.menu}>
      <MenuLink className="mb-3" />
      <h1>Catalogue</h1>
      {sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          <div className={styles.tiles}>
            {section.entries.map(({ slug, plural, icon: Icon }) => (
              <Link key={slug} href={"/catalogue/" + slug} prefetch={false}>
                <span className={styles.seal}>
                  <Icon aria-hidden strokeWidth={1.6} />
                </span>
                {plural}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
