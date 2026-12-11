"use client";

import { App } from "antd";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PIcon } from "../../../../components/partner-icons";
import { ProductForm } from "../../../../components/product-form";
import { fetchProduct, getActiveBusiness, type PartnerProduct } from "../../../../lib/partner-api";
import { PageLoader } from "../../../../components/spinner";

type Loaded = { id: string; product: PartnerProduct | null; error?: string };

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { message } = App.useApp();
  // The partner layout only renders pages on the client, after the session is read.
  const [businessId] = useState<string | null>(() => getActiveBusiness()?.id ?? null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const id = params.id;
  const loading = !loaded || loaded.id !== id;

  useEffect(() => {
    if (!businessId) router.replace("/select-business");
  }, [businessId, router]);

  useEffect(() => {
    let cancelled = false;
    fetchProduct(id)
      .then((product) => {
        if (!cancelled) setLoaded({ id, product });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({ id, product: null, error: err instanceof Error ? err.message : "Product not found" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading || !businessId) {
    return (
      <main className="pp-page">
        <div className="pp-empty"><PageLoader variant="block" label="Loading product…" /></div>
      </main>
    );
  }

  if (!loaded?.product) {
    return (
      <main className="pp-page">
        <p className="pp-alert is-error">{loaded?.error ?? "Product not found"}</p>
        <Link href="/partner/inventory" className="pp-btn pp-btn-secondary">
          <PIcon name="chevl" size={15} /> Back to inventory
        </Link>
      </main>
    );
  }

  return (
    <main className="pp-page">
      <div className="pp-title-row">
        <Link href="/partner/inventory" className="pp-back" aria-label="Back to inventory">
          <PIcon name="chevl" size={16} />
        </Link>
        <header className="pp-page-head">
          <div>
            <h1>Edit product</h1>
            <p>Update details, photos, pricing and stock for {loaded.product.name}.</p>
          </div>
        </header>
      </div>

      <ProductForm
        key={loaded.product.id}
        businessId={businessId}
        initial={loaded.product}
        cancelHref="/partner/inventory"
        onSaved={() => {
          message.success("Product updated");
          router.push("/partner/inventory");
        }}
      />
    </main>
  );
}
