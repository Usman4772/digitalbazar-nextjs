"use client";

import { App, Dropdown, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PartnerConfirm } from "../../components/partner-confirm";
import { PIcon } from "../../components/partner-icons";
import { Spinner } from "../../components/spinner";
import {
  deleteProduct,
  fetchProducts,
  getActiveBusiness,
  money,
  type PartnerProduct,
} from "../../lib/partner-api";
import { optionShort } from "../../lib/option-display";

type StockFilter = "all" | "in_stock" | "low" | "out";
type StockStatus = "in_stock" | "low_stock" | "sold_out";

const PAGE_SIZE_OPTIONS = [6, 12, 24, 48];
const DEFAULT_PAGE_SIZE = 6;

function stockStatusOf(p: PartnerProduct): StockStatus {
  return p.stockStatus ?? (p.totalStock <= 0 ? "sold_out" : p.totalStock <= 5 ? "low_stock" : "in_stock");
}

const FILTERS: { value: StockFilter; label: string; match?: StockStatus }[] = [
  { value: "all", label: "All" },
  { value: "in_stock", label: "In stock", match: "in_stock" },
  { value: "low", label: "Low stock", match: "low_stock" },
  { value: "out", label: "Sold out", match: "sold_out" },
];

export default function InventoryPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const [products, setProducts] = useState<PartnerProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [deleting, setDeleting] = useState<PartnerProduct | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    const business = getActiveBusiness();
    if (!business) {
      router.replace("/select-business");
      return;
    }
    let cancelled = false;
    fetchProducts(business.id)
      .then((items) => {
        if (!cancelled) setProducts(items);
      })
      .catch((err: unknown) => {
        if (!cancelled) message.error(err instanceof Error ? err.message : "Failed to load products");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [router, message]);

  const counts = useMemo(() => {
    const out: Record<StockFilter, number> = { all: products.length, in_stock: 0, low: 0, out: 0 };
    for (const p of products) {
      const s = stockStatusOf(p);
      if (s === "in_stock") out.in_stock += 1;
      if (s === "low_stock") out.low += 1;
      if (s === "sold_out") out.out += 1;
    }
    return out;
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = FILTERS.find((f) => f.value === stockFilter)?.match;
    return products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !(p.description ?? "").toLowerCase().includes(q)) return false;
      return !match || stockStatusOf(p) === match;
    });
  }, [products, query, stockFilter]);

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await deleteProduct(deleting.id);
      setProducts((prev) => prev.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      message.success("Product deleted");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingBusy(false);
    }
  }

  const columns: ColumnsType<PartnerProduct> = [
    {
      title: "Product",
      width: 250,
      key: "product",
      render: (_, product) => (
        <div className="pinv-product">
          {product.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="pp-thumb" src={product.coverImage} alt="" />
          ) : (
            <span className="pp-thumb" />
          )}
          <div className="pp-cell">
            <Link href={`/partner/inventory/${product.id}/edit`} className="pinv-name">
              {product.name}
            </Link>
            {product.description ? <small className="pinv-desc">{product.description}</small> : null}
          </div>
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      width: 130,
      render: (_, product) => {
        const status = stockStatusOf(product);
        if (status === "sold_out") return <span className="pp-pill is-out">Sold out</span>;
        if (status === "low_stock") return <span className="pp-pill is-low">Low stock</span>;
        const onSale = product.colorVariants.some((v) => v.sellingPrice < v.price);
        if (onSale) return <span className="pp-pill is-sale">On sale</span>;
        return <span className="pp-pill is-ok">In stock</span>;
      },
    },
    {
      title: "Price",
      key: "price",
      align: "right",
      width: 130,
      render: (_, product) => {
        const v = product.colorVariants[0];
        const single = product.minPrice === product.maxPrice;
        const discounted = single && v && v.sellingPrice < v.price && product.colorVariants.every((x) => x.price === v.price);
        return (
          <div className="pp-cell" style={{ alignItems: "flex-end" }}>
            <strong className="pp-num">
              {single ? money(product.minPrice) : `${money(product.minPrice)} – ${money(product.maxPrice)}`}
            </strong>
            {discounted ? (
              <small>
                <s>{money(v.price)}</s>
                {v.discountType === "percent" ? ` · ${v.discountValue}% off` : ""}
              </small>
            ) : null}
          </div>
        );
      },
    },
    {
      title: "In stock",
      key: "stock",
      align: "right",
      width: 96,
      render: (_, product) => {
        const s = stockStatusOf(product);
        return <strong className={`pp-num${s === "low_stock" ? " pinv-warn" : s === "sold_out" ? " pinv-out" : ""}`}>{product.totalStock}</strong>;
      },
    },
    { title: "Sold", dataIndex: "soldUnits", align: "right", width: 72, render: (value?: number) => <span className="pp-num">{value ?? 0}</span> },
    { title: "Clicks", dataIndex: "clickCount", align: "right", width: 80, render: (value?: number) => <span className="pp-num">{value ?? 0}</span> },
    {
      title: "Colors & sizes",
      key: "variants",
      width: 250,
      render: (_, product) => (
        <div className="pinv-variants">
          {product.colorVariants.map((v) => (
            <div key={v.id} className="pinv-vrow">
              <span className="pinv-vname">
                {v.color ? <span className="pp-swatch" style={{ background: v.hex ?? "#ccc" }} /> : null}
                {v.color ?? "Default"}
              </span>
              <span className="pinv-sizes">
                {v.sizes.map((row) => (
                  <span key={row.id} className={`pinv-sz${row.stock <= 0 ? " is-out" : ""}`} title={row.stock <= 0 ? `${optionShort(row.size)} is sold out` : `${row.stock} in stock`}>
                    {optionShort(row.size)} <b>{row.stock}</b>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "",
      key: "actions",
      width: 120,
      align: "right",
      render: (_, product) => (
        <div className="pp-row-actions">
          <Link href={`/partner/inventory/${product.id}/edit`} className="pp-btn pp-btn-secondary pp-btn-sm">
            Edit
          </Link>
          <Dropdown
            trigger={["click"]}
            placement="bottomRight"
            menu={{
              items: [
                {
                  key: "view",
                  icon: <PIcon name="eye" size={15} />,
                  label: (
                    <a href={`/product/${product.id}`} target="_blank" rel="noreferrer">
                      View on site
                    </a>
                  ),
                },
                { type: "divider" },
                {
                  key: "delete",
                  icon: <PIcon name="trash" size={15} />,
                  label: "Delete…",
                  danger: true,
                  onClick: () => setDeleting(product),
                },
              ],
            }}
          >
            <button type="button" className="pp-icon-btn" aria-label={`More actions for ${product.name}`}>
              <PIcon name="dots" size={17} />
            </button>
          </Dropdown>
        </div>
      ),
    },
  ];

  return (
    <main className="pp-page">
      <header className="pp-page-head">
        <div>
          <h1>Inventory</h1>
          <p>Products on your business page. Stock goes down automatically when an order is placed.</p>
        </div>
        <div className="pp-actions">
          <Link href="/partner/inventory/create" className="pp-btn pp-btn-primary">
            <PIcon name="plus" size={16} />
            New product
          </Link>
        </div>
      </header>

      <div className="pp-table-card">
        <div className="pp-toolbar">
          <label className="pp-input pp-search">
            <PIcon name="search" size={16} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search products"
              aria-label="Search products"
            />
          </label>
          <div className="pp-seg" role="tablist" aria-label="Filter by stock">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={stockFilter === f.value}
                className={stockFilter === f.value ? "is-active" : undefined}
                onClick={() => {
                  setStockFilter(f.value);
                  setPage(1);
                }}
              >
                {f.label} <i>{counts[f.value]}</i>
              </button>
            ))}
          </div>
        </div>
        <Table
          rowKey="id"
          loading={{ spinning: loading, indicator: <Spinner size="md" label="Loading…" /> }}
          columns={columns}
          dataSource={filtered}
          className="pp-table"
          scroll={{ x: 1080 }}
          pagination={{
            current: page,
            pageSize,
            pageSizeOptions: PAGE_SIZE_OPTIONS.map(String),
            showSizeChanger: true,
            showTotal: (total, range) => `Showing ${range[0]}–${range[1]} of ${total} ${total === 1 ? "product" : "products"}`,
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
                <strong>{query || stockFilter !== "all" ? "No matching products" : "No products yet"}</strong>
                {!query && stockFilter === "all" ? (
                  <Link href="/partner/inventory/create" className="pp-btn pp-btn-primary pp-btn-sm" style={{ marginTop: 10 }}>
                    <PIcon name="plus" size={14} /> New product
                  </Link>
                ) : (
                  "Try a different search or filter."
                )}
              </div>
            ),
          }}
        />
      </div>
      <p className="pinv-legend">
        <span><span className="pinv-sz">M <b>9</b></span> size with stock</span>
        <span><span className="pinv-sz is-out">M <b>0</b></span> sold out, shoppers can’t pick it</span>
        <span><span className="pp-pill is-low no-dot">Low stock</span> 5 or fewer units left</span>
      </p>

      <PartnerConfirm
        open={Boolean(deleting)}
        busy={deletingBusy}
        tone="danger"
        title="Delete this product?"
        subtitle={deleting?.name}
        confirmLabel="Delete product"
        cancelLabel="Keep it"
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      >
        It will be removed from your inventory and will no longer appear on the bazaar. This can’t be undone.
      </PartnerConfirm>
    </main>
  );
}
