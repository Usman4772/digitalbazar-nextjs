"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  approveBusiness,
  fetchPendingBusinesses,
  rejectBusiness,
  type PendingBusiness,
} from "../../lib/admin-api";
import { PageLoader, Spinner } from "../../components/spinner";

export default function AdminApprovalsPage() {
  const router = useRouter();
  const [items, setItems] = useState<PendingBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const [percents, setPercents] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchPendingBusinesses();
      setItems(data);
      setPercents((prev) => {
        const next = { ...prev };
        for (const b of data) {
          if (next[b.id] == null) next[b.id] = "10";
        }
        return next;
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load";
      setError(message);
      if (message.toLowerCase().includes("log in")) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onApprove(id: string) {
    const raw = percents[id] ?? "10";
    const commissionPercent = Number(raw);
    if (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100) {
      setError("Platform fee percent must be between 0 and 100");
      return;
    }
    setActingId(id);
    setError("");
    try {
      await approveBusiness(id, commissionPercent);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approve failed");
    } finally {
      setActingId(null);
    }
  }

  async function onReject(id: string) {
    setActingId(id);
    setError("");
    try {
      await rejectBusiness(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reject failed");
    } finally {
      setActingId(null);
    }
  }

  return (
    <main className="ap-page">
      <header className="ap-page-head">
        <div>
          <h1>Approvals</h1>
          <p>Set the platform fee % when you approve a shop.</p>
        </div>
        <button type="button" className="ap-btn ap-btn-secondary" onClick={() => void load()}>
          Refresh
        </button>
      </header>

      {error ? <p className="ap-alert" role="alert">{error}</p> : null}

      {loading ? (
        <div className="ap-empty"><PageLoader variant="block" label="Loading pending businesses…" /></div>
      ) : items.length === 0 ? (
        <div className="ap-empty ap-card">
          <h2>All caught up</h2>
          <p>No businesses waiting for approval right now.</p>
        </div>
      ) : (
        <ul className="ap-list">
          {items.map((business) => (
            <li key={business.id} className="ap-biz-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={business.logoUrl} alt="" />
              <div className="ap-biz-body">
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <h2>{business.name}</h2>
                  <span className="ap-pill is-pending">{business.status}</span>
                </div>
                <p className="ap-biz-meta">
                  {business.city}
                  {business.category ? ` · ${business.category.name}` : ""}
                  {" · "}
                  Partner: {business.partner?.name ?? "—"} · {business.partner?.phone ?? "—"}
                </p>
                <p className="ap-biz-desc">{business.description}</p>
                <div className="ap-biz-actions">
                  <label className="ap-field">
                    Platform fee %
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={percents[business.id] ?? "10"}
                      onChange={(e) =>
                        setPercents((prev) => ({ ...prev, [business.id]: e.target.value }))
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="ap-btn ap-btn-primary"
                    disabled={actingId === business.id}
                    onClick={() => void onApprove(business.id)}
                  >
                    {actingId === business.id ? <><Spinner size="sm" className="is-light" /> Working…</> : "Approve"}
                  </button>
                  <button
                    type="button"
                    className="ap-btn ap-btn-danger"
                    disabled={actingId === business.id}
                    onClick={() => void onReject(business.id)}
                  >
                    Reject
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
