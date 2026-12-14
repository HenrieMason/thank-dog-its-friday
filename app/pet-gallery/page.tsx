
import Link from "next/link";

const gallery: { src: string; alt: string }[] = [
  { src: "/doggos/dog1.webp", alt: "Dog 1" },
  { src: "/doggos/dog2.webp", alt: "Dog 2" },
  { src: "/doggos/dog3.webp", alt: "Dog 3" },
  { src: "/doggos/dog4.webp", alt: "Dog 4" },
  { src: "/doggos/dog5.webp", alt: "Dog 5" },
  { src: "/doggos/dog6.webp", alt: "Dog 6" },
];

export default function PetGallery() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-[#128ced] text-white">
      <div className="mx-auto max-w-2xl px-5 pb-12 pt-6 sm:px-6 sm:pb-16">

        {/* Back Button */}
        <Link
          href="/"
          className="mb-6 inline-block rounded-xl border-2 border-white/20 bg-white/15 px-5 py-3 font-bold transition hover:border-white/60 hover:bg-white/25"
        >
          ← Back
        </Link>

        {/* Pet Gallery */}
        <section className="rounded-[2rem] border border-white/20 bg-white/15 p-5 text-center shadow-sm sm:p-8">
          <h1 className="mb-5 text-3xl font-black">
            Pet Gallery
          </h1>

          <div className="grid grid-cols-3 gap-3">
            {gallery.map(photo => (
              <img
                key={photo.src}
                src={photo.src}
                alt={photo.alt}
                className="aspect-square w-full rounded-xl object-cover"
              />
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-6 border-t border-white/25 pt-8 text-center text-sm text-white/80">
          © 2026 Thank Dog It&apos;s Friday
        </footer>

      </div>
    </main>
  );
}
