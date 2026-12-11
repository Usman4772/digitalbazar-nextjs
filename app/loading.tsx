import { PageLoader } from "./components/spinner";

export default function Loading() {
  return (
    <main id="main" className="sj-route-loading">
      <PageLoader label="Loading…" />
    </main>
  );
}
