import { PageLoader } from "../components/spinner";

export default function PartnerLoading() {
  return (
    <div className="pp-empty">
      <PageLoader variant="block" label="Loading…" />
    </div>
  );
}
