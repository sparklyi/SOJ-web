import { TopNav } from "@/components/layout/top-nav";
import { loadHomeData } from "@/features/home/api";
import { HomePlinth } from "@/features/home/home-plinth";

export default async function HomePage() {
  const facts = await loadHomeData();

  return (
    <>
      <TopNav />
      <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col overflow-clip">
        <HomePlinth facts={facts} />
      </main>
    </>
  );
}
