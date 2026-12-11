import { PageLoader } from "../components/spinner";

export default function AdminLoading() {
  return (
    <div className="ap-empty">
      <PageLoader variant="block" label="Loading…" />
    </div>
  );
}
