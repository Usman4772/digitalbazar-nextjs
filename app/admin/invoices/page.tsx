"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AdminPager,
  DEFAULT_PAGE_SIZE,
} from "../../components/admin-pager";
import {
  fetchAdminInvoices,
  generateInvoices,
  markInvoicePaid,
  markInvoiceUnpaid,
  money,
  suspendBusiness,
  type AdminInvoice,
} from "../../lib/admin-api";
import { PageLoader, Spinner } from "../../components/spinner";

function defaultPeriodKey() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default function AdminInvoicesPage() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [periodKey, setPeriodKey] = useState("");
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<AdminInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);
  const [genBusy, setGenBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminInvoices({
        status: status || undefined,
        periodKey: periodKey || undefined,
        q: appliedQ.trim() || undefined,
        page,
        limit,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load";
      setError(message);
      if (message.toLowerCase().includes("log in")) {
        router.replace("/admin/login");
      }
    } finally {
      setLoading(false);
    }
  }, [status, periodKey, appliedQ, page, limit, router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onGenerate() {
    setGenBusy(true);
    setError("");
    try {
      const result = await generateInvoices(periodKey || defaultPeriodKey());
      setError("");
      await load();
      alert(
        `Generated ${result.periodKey}: ${result.created} created, ${result.updated} updated, ${result.skipped} skipped`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generate failed");
    } finally {
      setGenBusy(false);
    }
  }

  async function onPaid(id: string) {
    setActingId(id);
    try {
      await markInvoicePaid(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mark paid failed");
    } finally {
      setActingId(null);
    }
  }

  async function onUnpaid(id: string) {
    setActingId(id);
    try {
      await markInvoiceUnpaid(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Mark unpaid failed");
    } finally {
      setActingId(null);
    }
  }

  async function onSuspendShop(businessId: string | undefined) {
    if (!businessId) return;
    setActingId(businessId);
    try {
      await suspendBusiness(businessId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suspend failed");
    } finally {
      setActingId(null);
    }
  }

  return (
    <main className="ap-page">
      <header className="ap-page-head">
        <div>
          <h1>Invoices</h1>
          <p>Monthly platform fee invoices — mark paid or suspend shops.</p>
        </div>
        <div className="ap-actions">
          <button
            type="button"
            className="ap-btn ap-btn-primary"
            disabled={genBusy}
            onClick={() => void onGenerate()}
          >
            {genBusy ? <><Spinner size="sm" className="is-light" /> Generating…</> : "Generate month"}
          </button>
          <button type="button" className="ap-btn ap-btn-secondary" onClick={() => void load()}>
            Refresh
          </button>
        </div>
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
            placeholder="Search shop or partner…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button type="submit" className="ap-btn ap-btn-secondary">
            Search
          </button>
        </form>
        <input
          className="ap-input"
          style={{ minWidth: 140 }}
          placeholder="Period YYYY-MM"
          value={periodKey}
          onChange={(e) => {
            setPeriodKey(e.target.value);
            setPage(1);
          }}
        />
        <select
          className="ap-select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="paid">Paid</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      {error ? <p className="ap-alert" role="alert">{error}</p> : null}

      <div className="ap-card" style={{ overflowX: "auto" }}>
        {loading ? (
          <div className="ap-empty"><PageLoader variant="block" label="Loading invoices…" /></div>
        ) : items.length === 0 ? (
          <p className="ap-empty">No invoices yet. Generate a month to create them from delivered orders.</p>
        ) : (
          <table className="ap-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Shop</th>
                <th>Partner</th>
                <th>Orders</th>
                <th>%</th>
                <th>Platform fee</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((inv) => (
                <tr key={inv.id}>
                  <td className="ap-num">{inv.periodKey}</td>
                  <td>
                    <div className="ap-shop">
                      {inv.business?.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={inv.business.logoUrl} alt="" />
                      ) : (
                        <span
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            background: "var(--c-sunken)",
                            flex: "none",
                          }}
                        />
                      )}
                      <span>
                        <strong>{inv.business?.name ?? "—"}</strong>
                        <small>{inv.business?.city ?? ""}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <strong style={{ display: "block" }}>{inv.partner?.name ?? "—"}</strong>
                    <small style={{ color: "var(--c-muted)" }}>{inv.partner?.phone ?? ""}</small>
                  </td>
                  <td className="ap-num">{inv.orderCount}</td>
                  <td className="ap-num">{inv.commissionPercent}%</td>
                  <td className="ap-num">{money(inv.platformFeeTotal)}</td>
                  <td>
                    <span className={`ap-pill is-${inv.status}`}>{inv.status}</span>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {inv.status !== "paid" ? (
                        <button
                          type="button"
                          className="ap-btn ap-btn-primary ap-btn-sm"
                          disabled={actingId === inv.id}
                          onClick={() => void onPaid(inv.id)}
                        >
                          Mark paid
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ap-btn ap-btn-secondary ap-btn-sm"
                          disabled={actingId === inv.id}
                          onClick={() => void onUnpaid(inv.id)}
                        >
                          Mark unpaid
                        </button>
                      )}
                      {inv.business?.status === "approved" ? (
                        <button
                          type="button"
                          className="ap-btn ap-btn-danger ap-btn-sm"
                          disabled={actingId === inv.business.id}
                          onClick={() => void onSuspendShop(inv.business?.id)}
                        >
                          Suspend shop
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
            noun={total === 1 ? "invoice" : "invoices"}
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
