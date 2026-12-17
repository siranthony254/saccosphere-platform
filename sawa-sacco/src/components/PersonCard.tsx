import Image from "next/image";
import { findPhoto } from "@/lib/files";
import type { Person } from "@/lib/people";

function initials(name: string) {
  const parts = name.split(" ");
  return (parts[0][0] + (parts[parts.length - 1][0] ?? "")).toUpperCase();
}

/**
 * Shows /public/directors/<slug>.jpg (or .png / .webp) when it exists.
 * Until then it shows a branded placeholder, so the page never looks unfinished.
 */
export function PersonCard({ person, large = false }: { person: Person; large?: boolean }) {
  const photo = findPhoto(person.slug);
  return (
    <figure className="group">
      <div className={`relative overflow-hidden rounded-2xl bg-maroon ${large ? "aspect-[4/5]" : "aspect-[4/5]"}`}>
        {photo ? (
          <Image
            src={photo}
            alt={`${person.name}, ${person.role}`}
            fill
            sizes="(min-width: 1024px) 22vw, (min-width: 640px) 33vw, 50vw"
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-maroon to-maroon-deep" role="img" aria-label={`Photo of ${person.name} to be added`}>
            <div className="absolute inset-x-0 bottom-0 flex h-2/3 items-end justify-center gap-2 px-6 opacity-60" aria-hidden>
              {[40, 60, 48, 76, 56, 88, 64].map((h, i) => (
                <span key={i} className="w-3 rounded-t-full bg-white/10" style={{ height: `${h}%` }} />
              ))}
            </div>
            <span className="relative font-display text-5xl text-white/90">{initials(person.name)}</span>
          </div>
        )}
      </div>
      <figcaption className="mt-3">
        <p className={`font-display text-maroon ${large ? "text-2xl" : "text-lg"}`}>{person.name}</p>
        <p className="text-[0.95rem] text-muted">{person.role}</p>
      </figcaption>
    </figure>
  );
}
