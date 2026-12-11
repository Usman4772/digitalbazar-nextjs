"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AdminPager,
  DEFAULT_PAGE_SIZE,
} from "../../components/admin-pager";
import {
  approveBusiness,
  fetchAdminBusinesses,
  money,
  rejectBusiness,
  reinstateBusiness,
  setBusinessCommission,
  suspendBusiness,
  type AdminBusiness,
} from "../../lib/admin-api";
import { PageLoader, Spinner } from "../../components/spinner";

export default function AdminPartnersPage() {
  const router = useRouter();
  const [days, setDays] = useState(30);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<AdminBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const [editPct, setEditPct] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminBusinesses({
        days,
        status: status || undefined,
        q: appliedQ.trim() || undefined,
        page,
        limit,
      });
      setItems(data.items);
      setTotal(data.total);
      setEditPct(
        Object.fromEntries(
          data.items.map((b) => [
            b.id,
            b.commissionPercent == null ? "10" : String(b.commissionPercent),
          ]),
        ),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load";
      setError(message);
      if (message.toLowerCase().includes("log in")) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [days, status, appliedQ, page, limit, router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onApprove(id: string) {
    const commissionPercent = Number(editPct[id] ?? "10");
    if (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100) {
      setError("Platform fee percent must be between 0 and 100");
      return;
    }
    setActingId(id);
    setError("");
    try {
      await approveBusiness(id, commissionPercent);
      await load();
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
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reject failed");
    } finally {
      setActingId(null);
    }
  }

  async function onSuspend(id: string) {
    setActingId(id);
    try {
      await suspendBusiness(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suspend failed");
    } finally {
      setActingId(null);
    }
  }

  async function onReinstate(id: string) {
    setActingId(id);
    try {
      await reinstateBusiness(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reinstate failed");
    } finally {
      setActingId(null);
    }
  }

  async function onSavePct(id: string) {
    const commissionPercent = Number(editPct[id]);
    if (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100) {
      setError("Platform fee percent must be between 0 and 100");
      return;
    }
    setActingId(id);
    try {
      await setBusinessCommission(id, commissionPercent);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update percent");
    } finally {
      setActingId(null);
    }
  }

  return (
    <main className="ap-page">
      <header className="ap-page-head">
        <div>
          <h1>Partners</h1>
          <p>Approve pending shops, set platform fee %, and manage suspensions.</p>
        </div>
        <button type="button" className="ap-btn ap-btn-secondary" onClick={() => void load()}>
          Refresh
        </button>
      </header>

      <div className="ap-filters">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedQ(q);
          }}
          style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
        >
          <input
            className="ap-input"
            placeholder="Search shop, city…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button type="submit" className="ap-btn ap-btn-secondary">
            Search
          </button>
        </form>
        <select
          className="ap-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          className="ap-select"
          value={days}
          onChange={(e) => {
            setDays(Number(e.target.value));
            setPage(1);
          }}
        >
          <option value={7}>Fee: 7 days</option>
          <option value={30}>Fee: 30 days</option>
          <option value={90}>Fee: 90 days</option>
        </select>
      </div>

      {error ? <p className="ap-alert" role="alert">{error}</p> : null}

      <div className="ap-card" style={{ overflowX: "auto" }}>
        {loading ? (
          <div className="ap-empty"><PageLoader variant="block" label="Loading partners…" /></div>
        ) : items.length === 0 ? (
          <p className="ap-empty">No shops match these filters.</p>
        ) : (
          <table className="ap-table">
            <thead>
              <tr>
                <th>Shop</th>
                <th>Partner</th>
                <th>Status</th>
                <th>Platform fee %</th>
                <th>Fee in range</th>
                <th>Unpaid</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((shop) => (
                <tr key={shop.id}>
                  <td>
                    <div className="ap-shop">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shop.logoUrl} alt="" />
                      <span>
                        <strong>{shop.name}</strong>
                        <small>
                          {shop.city}
                          {shop.category ? ` · ${shop.category.name}` : ""}
                        </small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <strong style={{ display: "block" }}>{shop.partner?.name ?? "—"}</strong>
                    <small style={{ color: "var(--c-muted)" }}>{shop.partner?.phone ?? ""}</small>
                  </td>
                  <td>
                    <span className={`ap-pill is-${shop.status}`}>{shop.status}</span>
                  </td>
                  <td>
                    {shop.status === "approved" || shop.status === "suspended" || shop.status === "pending" ? (
                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        <input
                          className="ap-input"
                          style={{ minWidth: 64, width: 64, padding: "6px 8px" }}
                          type="number"
                          min={0}
                          max={100}
                          value={editPct[shop.id] ?? ""}
                          onChange={(e) =>
                            setEditPct((prev) => ({ ...prev, [shop.id]: e.target.value }))
                          }
                          aria-label={`Platform fee percent for ${shop.name}`}
                        />
                        {shop.status === "pending" ? (
                          <span style={{ color: "var(--c-muted)", fontSize: 12 }}>%</span>
                        ) : (
                          <button
                            type="button"
                            className="ap-btn ap-btn-secondary ap-btn-sm"
                            disabled={actingId === shop.id}
                            onClick={() => void onSavePct(shop.id)}
                          >
                            Save
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="ap-num">—</span>
                    )}
                  </td>
                  <td className="ap-num">{money(shop.platformFeeInRange)}</td>
                  <td className="ap-num">
                    {shop.unpaidInvoiceTotal > 0
                      ? `${money(shop.unpaidInvoiceTotal)} (${shop.unpaidInvoiceCount})`
                      : "—"}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {shop.status === "pending" ? (
                        <>
                          <button
                            type="button"
                            className="ap-btn ap-btn-primary ap-btn-sm"
                            disabled={actingId === shop.id}
                            onClick={() => void onApprove(shop.id)}
                          >
                            {actingId === shop.id ? <><Spinner size="sm" className="is-light" /> Working…</> : "Approve"}
                          </button>
                          <button
                            type="button"
                            className="ap-btn ap-btn-danger ap-btn-sm"
                            disabled={actingId === shop.id}
                            onClick={() => void onReject(shop.id)}
                          >
                            Reject
                          </button>
                        </>
                      ) : null}
                      {shop.status === "approved" ? (
                        <button
                          type="button"
                          className="ap-btn ap-btn-danger ap-btn-sm"
                          disabled={actingId === shop.id}
                          onClick={() => void onSuspend(shop.id)}
                        >
                          Suspend
                        </button>
                      ) : null}
                      {shop.status === "suspended" ? (
                        <button
                          type="button"
                          className="ap-btn ap-btn-primary ap-btn-sm"
                          disabled={actingId === shop.id}
                          onClick={() => void onReinstate(shop.id)}
                        >
                          Reinstate
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && total > 0 ? (
          <AdminPager
            page={page}
            limit={limit}
            total={total}
            noun={total === 1 ? "shop" : "shops"}
            onPageChange={setPage}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
          />
        ) : null}
      </div>
    </main>
  );
}
