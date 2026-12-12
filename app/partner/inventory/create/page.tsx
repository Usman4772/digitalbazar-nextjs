"use client";

import { App } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PIcon } from "../../../components/partner-icons";
import { ProductForm } from "../../../components/product-form";
import { getActiveBusiness } from "../../../lib/partner-api";
import { PageLoader } from "../../../components/spinner";

export default function CreateProductPage() {
  const router = useRouter();
  const { message } = App.useApp();
  // The partner layout only renders pages on the client, after the session is read.
  const [businessId] = useState<string | null>(() => getActiveBusiness()?.id ?? null);

  useEffect(() => {
    if (!businessId) router.replace("/select-business");
  }, [businessId, router]);

  if (!businessId) {
    return (
      <main className="pp-page">
        <div className="pp-empty"><PageLoader variant="block" label="Loading…" /></div>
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
            <h1>New product</h1>
            <p>Three short steps: basics, price & stock, then sizes. Only name, category, a photo and a price are required.</p>
          </div>
        </header>
      </div>

      <ProductForm
        businessId={businessId}
        cancelHref="/partner/inventory"
        onSaved={() => {
          message.success("Product created");
          router.push("/partner/inventory");
        }}
      />
    </main>
  );
}
