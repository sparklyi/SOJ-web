import { PageShell } from "@/components/layout/page-shell";
import { PlaygroundClient } from "@/features/playground/playground-client";

export default function PlaygroundPage() {
  return (
    <PageShell className="py-6">
      <PlaygroundClient />
    </PageShell>
  );
}
