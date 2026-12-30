import { FiveRings } from "./five-rings";
import { cinzel } from "./fonts";
import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div role="status" className="grid flex-1 place-content-center justify-items-center gap-6 p-6">
      <FiveRings className={`w-36 sm:w-48 ${styles.rings}`} />
      <p
        className={`${cinzel.className} text-center text-2xl tracking-wide text-primary motion-safe:animate-pulse sm:text-3xl`}
      >
        Chargement…
      </p>
    </div>
  );
}
