"use client";

import { App, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PartnerConfirm } from "../../components/partner-confirm";
import { PIcon } from "../../components/partner-icons";
import {
  advanceOrderStatus,
  fetchPartnerOrders,
  NEXT_ACTION_LABEL,
  STATUS_LABEL,
  type OrderStatus,
  type PartnerOrder,
  type PartnerOrderList,
} from "../../lib/order-api";
import { money } from "../../lib/partner-api";
import { useActiveBusiness } from "../../lib/use-active-business";
import { formatPkt } from "./order-status-tag";
import { Spinner } from "../../components/spinner";
import { optionText } from "../../lib/option-display";

const FILTERS: { value: "" | OrderStatus; label: string }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
];
const PAGE_SIZE_OPTIONS = [6, 12, 24, 48];
const DEFAULT_PAGE_SIZE = 6;

type Loaded = { key: string; data: PartnerOrderList | null; error?: string };

function initialStatus(): "" | OrderStatus {
  if (typeof window === "undefined") return "";
  const value = new URLSearchParams(window.location.search).get("status") ?? "";
  return FILTERS.some((f) => f.value === value) ? (value as "" | OrderStatus) : "";
}

function shortOrderId(id: string) {
  return `#${id.slice(-8).toUpperCase()}`;
}

export default function OrdersPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const business = useActiveBusiness();
  const [status, setStatus] = useState<"" | OrderStatus>(initialStatus);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [query, setQuery] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [allCounts, setAllCounts] = useState<{ businessId: string; counts: Partial<Record<OrderStatus, number>>; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<PartnerOrder | null>(null);

  const key = business ? `${business.id}|${status}|${page}|${pageSize}|${reloadToken}` : "";
  const loading = !loaded || loaded.key !== key;
  const data = loaded?.data ?? null;

  useEffect(() => {
    if (business === null) router.replace("/select-business");
  }, [business, router]);

  useEffect(() => {
    if (!business) return;
    let cancelled = false;
    fetchPartnerOrders({ businessId: business.id, status: status || undefined, page, limit: pageSize })
      .then((result) => {
        if (cancelled) return;
        setLoaded({ key, data: result });
        if (!status) setAllCounts({ businessId: business.id, counts: result.statusCounts, total: result.total });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({ key, data: null, error: err instanceof Error ? err.message : "Failed to load orders" });
        }
      });
    // Tab counts always come from the unfiltered list.
    if (status) {
      fetchPartnerOrders({ businessId: business.id, limit: 1 })
        .then((result) => {
          if (!cancelled) setAllCounts({ businessId: business.id, counts: result.statusCounts, total: result.total });
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [business, status, page, pageSize, key]);

  const items = useMemo(() => {
    const list = data?.items ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (o) =>
        o.contact.fullName.toLowerCase().includes(q) ||
        (o.contact.phone != null && o.contact.phone.includes(q)) ||
        o.id.toLowerCase().includes(q.replace(/^#/, "")),
    );
  }, [data, query]);

  async function confirmAdvance() {
    if (!confirming?.nextStatus) return;
    const order = confirming;
    setBusy(true);
    try {
      await advanceOrderStatus(order.id, order.nextStatus!);
      message.success(`Order ${shortOrderId(order.id)} marked ${STATUS_LABEL[order.nextStatus!].toLowerCase()}`);
      setConfirming(null);
      setReloadToken((t) => t + 1);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not update the order");
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnsType<PartnerOrder> = [
    {
      title: "Order",
      key: "order",
      width: 180,
      render: (_, order) => (
        <div className="pp-cell">
          <Link href={`/partner/orders/${order.id}`} className="pp-idlink">
            {shortOrderId(order.id)}
          </Link>
          <small>{formatPkt(order.createdAt)}</small>
        </div>
      ),
    },
    {
      title: "Customer",
      key: "customer",
      render: (_, order) => {
        const areaCity = [order.shippingAddress.area, order.shippingAddress.city].filter(Boolean).join(", ");
        return (
          <div className="pp-cell">
            <strong>{order.contact.fullName}</strong>
            <small>
              {(order.fulfillmentDetailsUnlocked ?? order.status !== "pending") && order.contact.phone ? (
                <>
                  <span className="pp-mono">{order.contact.phone}</span>
                  {areaCity ? ` · ${areaCity}` : null}
                </>
              ) : (
                <>
                  <span className="po-locked-hint">Accept to unlock contact</span>
                  {areaCity ? ` · ${areaCity}` : null}
                </>
              )}
            </small>
          </div>
        );
      },
    },
    {
      title: "Items",
      key: "items",
      render: (_, order) => {
        const first = order.items[0];
        return (
          <div className="po-items">
            {first?.image ? (
              <Image className="pp-thumb is-sm" src={first.image} alt="" width={76} height={76} sizes="38px" />
            ) : (
              <span className="pp-thumb is-sm" />
            )}
            <div className="pp-cell">
              <strong>{first?.name ?? `${order.itemsCount} items`}</strong>
              <small className="po-variant">
                {first?.color ? (
                  <>
                    <span className="pp-swatch" style={{ background: first.hex ?? "#ccc", width: 10, height: 10 }} />
                    {first.color} ·{" "}
                  </>
                ) : null}
                {first ? `${optionText(first.size) ? `${first.size} × ` : "Qty "}${first.qty}` : ""}
                {order.items.length > 1 ? ` · +${order.items.length - 1} more` : ""}
              </small>
            </div>
          </div>
        );
      },
    },
    {
      title: "Total",
      key: "total",
      align: "right",
      width: 150,
      render: (_, order) => (
        <div className="pp-cell" style={{ alignItems: "flex-end" }}>
          <strong className="pp-num">{money(order.total)}</strong>
          <small>{order.deliveryFee > 0 ? `incl. ${money(order.deliveryFee)} delivery` : "Free delivery"}</small>
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      width: 130,
      render: (_, order) => <span className={`pp-pill is-${order.status}`}>{STATUS_LABEL[order.status]}</span>,
    },
    {
      title: "",
      key: "actions",
      align: "right",
      width: 220,
      render: (_, order) => (
        <div className="pp-row-actions">
          {order.nextStatus ? (
            <button type="button" className="pp-btn pp-btn-primary pp-btn-sm" onClick={() => setConfirming(order)}>
              <PIcon name={order.nextStatus === "shipped" ? "truck" : "check"} size={14} />
              {NEXT_ACTION_LABEL[order.nextStatus] ?? `Mark ${order.nextStatus}`}
            </button>
          ) : null}
          <Link href={`/partner/orders/${order.id}`} className="pp-btn pp-btn-secondary pp-btn-sm">
            View
          </Link>
        </div>
      ),
    },
  ];

  const counts = allCounts && allCounts.businessId === business?.id ? allCounts : null;
  const nextLabel = confirming?.nextStatus
    ? (NEXT_ACTION_LABEL[confirming.nextStatus] ?? `Mark ${confirming.nextStatus}`)
    : "";

  return (
    <main className="pp-page">
      <header className="pp-page-head">
        <div>
          <h1>Orders</h1>
          <p>Confirm, ship and deliver each order one step at a time. Customers pay cash on delivery.</p>
        </div>
      </header>

      {loaded?.error && !loading ? <p className="pp-alert is-error">{loaded.error}</p> : null}

      <div className="pp-table-card">
        <div className="pp-tabs" role="tablist" aria-label="Filter orders by status">
          {FILTERS.map((f) => {
            const n = f.value ? (counts?.counts[f.value] ?? 0) : (counts?.total ?? null);
            return (
              <button
                key={f.value || "all"}
                type="button"
                role="tab"
                aria-selected={status === f.value}
                className={status === f.value ? "is-active" : undefined}
                onClick={() => {
                  setStatus(f.value);
                  setPage(1);
                }}
              >
                {f.label}
                {n !== null && counts ? (
                  <i className={`n${f.value === "pending" && n > 0 ? " is-hot" : ""}`}>{n}</i>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="pp-toolbar">
          <label className="pp-input pp-search">
            <PIcon name="search" size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by customer or order id"
              aria-label="Search orders"
            />
          </label>
        </div>
        <Table
          rowKey="id"
          loading={{ spinning: loading, indicator: <Spinner size="md" label="Loading…" /> }}
          columns={columns}
          dataSource={items}
          className="pp-table"
          rowClassName={(order) => (order.status === "pending" ? "is-pending-row" : "")}
          scroll={{ x: 980 }}
          pagination={{
            current: page,
            pageSize,
            total: data?.total ?? 0,
            pageSizeOptions: PAGE_SIZE_OPTIONS.map(String),
            showSizeChanger: true,
            hideOnSinglePage: false,
            showTotal: (total, range) => `Showing ${range[0]}–${range[1]} of ${total} ${total === 1 ? "order" : "orders"}`,
            onChange: (nextPage, nextSize) => {
              if (nextSize !== pageSize) {
                setPageSize(nextSize);
                setPage(1);
              } else {
                setPage(nextPage);
              }
            },
          }}
          locale={{
            emptyText: (
              <div className="pp-empty">
                <strong>{status ? `No ${STATUS_LABEL[status].toLowerCase()} orders` : "No orders yet"}</strong>
                {status ? "Try another tab." : "They will show up here as soon as a customer checks out."}
              </div>
            ),
          }}
        />
      </div>

      <PartnerConfirm
        open={Boolean(confirming)}
        busy={busy}
        icon={confirming?.nextStatus === "shipped" ? "truck" : "check"}
        title={`${nextLabel}${confirming ? ` ${shortOrderId(confirming.id)}` : ""}?`}
        subtitle={
          confirming
            ? `${confirming.contact.fullName} · ${confirming.itemsCount} ${confirming.itemsCount === 1 ? "item" : "items"} · ${money(confirming.total)} cash on delivery`
            : undefined
        }
        confirmLabel={`Yes, ${nextLabel.toLowerCase()}`}
        onCancel={() => setConfirming(null)}
        onConfirm={() => void confirmAdvance()}
      >
        {confirming ? (
          <>
            This order moves from <strong>{STATUS_LABEL[confirming.status]}</strong> to{" "}
            <strong>{confirming.nextStatus ? STATUS_LABEL[confirming.nextStatus] : ""}</strong>. The customer sees the new
            status on their tracking page.
          </>
        ) : null}
      </PartnerConfirm>
    </main>
  );
}
