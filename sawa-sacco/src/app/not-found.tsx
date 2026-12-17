import Link from "next/link";
import { PageHero } from "@/components/PageHero";

export default function NotFound() {
  return (
    <PageHero title="We could not find that page" lead="The link may be old, or the page may have moved. Try one of these instead.">
      <div className="flex flex-wrap gap-3">
        <Link href="/" className="btn btn-light">Go to the home page</Link>
        <Link href="/products" className="btn btn-outline">See our products</Link>
        <Link href="/contact" className="btn btn-outline">Contact us</Link>
      </div>
    </PageHero>
  );
}
