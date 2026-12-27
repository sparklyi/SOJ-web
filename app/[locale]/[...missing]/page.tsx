import { notFound } from "next/navigation";

// Keep unmatched URLs inside the localized layout, including its stored appearance.
export default function MissingPage() {
  notFound();
}
