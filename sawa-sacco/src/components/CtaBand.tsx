import Link from "next/link";

export function CtaBand({
  title = "Ready to save with your colleagues?",
  text = "Membership is open to the FCS Group community. Bring your ID and KRA PIN certificate to our office, or start by downloading the forms.",
}: { title?: string; text?: string }) {
  return (
    <section className="bg-blush">
      <div className="wrap flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
        <div className="max-w-xl">
          <h2 className="h-section text-maroon">{title}</h2>
          <p className="mt-3 text-muted">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/membership" className="btn btn-primary">How to join</Link>
          <Link href="/downloads" className="btn btn-outline text-maroon">Download forms</Link>
        </div>
      </div>
    </section>
  );
}
