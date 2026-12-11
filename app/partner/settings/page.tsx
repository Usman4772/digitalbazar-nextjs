"use client";

import { App, Switch } from "antd";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import PartnerCoverUpload from "../../components/partner-cover-upload";
import { PartnerConfirm } from "../../components/partner-confirm";
import { PIcon } from "../../components/partner-icons";
import {
  clearPartnerSession,
  getPartner,
  money,
  setActiveBusiness,
  updateBusinessSettings,
  type PartnerInfo,
} from "../../lib/partner-api";
import { useActiveBusiness } from "../../lib/use-active-business";
import { Spinner } from "../../components/spinner";

const SUGGESTED_FEE = 100;
const SECTIONS = [
  { id: "delivery", label: "Delivery", icon: "truck" },
  { id: "cover", label: "Cover image", icon: "image" },
  { id: "profile", label: "Business profile", icon: "store" },
  { id: "account", label: "Your account", icon: "user" },
];

function statusText(status?: string) {
  return status ? status[0].toUpperCase() + status.slice(1) : "";
}

export default function BusinessSettingsPage() {
  const router = useRouter();
  const { message } = App.useApp();
  const business = useActiveBusiness();
  const [partner] = useState<PartnerInfo | null>(() => getPartner());
  const [draftFree, setDraftFree] = useState<boolean | null>(null);
  const [draftText, setDraftText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [section, setSection] = useState("delivery");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const lastPaidFee = useRef<number>(SUGGESTED_FEE);
  const savedFee = business?.deliveryFee ?? 0;
  const isFree = draftFree ?? savedFee === 0;
  const feeText = draftText ?? String(savedFee > 0 ? savedFee : SUGGESTED_FEE);
  const typedFee = Math.min(100000, Math.max(0, Math.round(Number(feeText) || 0)));
  const deliveryFee = isFree ? 0 : typedFee;
  const feeMissing = !isFree && typedFee <= 0;
  const dirty = (draftFree !== null || draftText !== null) && deliveryFee !== savedFee;

  function discard() {
    setDraftFree(null);
    setDraftText(null);
  }

  useEffect(() => {
    if (business === null) router.replace("/select-business");
  }, [business, router]);

  useEffect(() => {
    if (business && business.deliveryFee > 0) lastPaidFee.current = business.deliveryFee;
  }, [business]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!business || feeMissing) return;
    setSaving(true);
    try {
      const updated = await updateBusinessSettings(business.id, {
        deliveryFee: Math.max(0, Math.round(deliveryFee || 0)),
      });
      setActiveBusiness(updated);
      discard();
      message.success(
        updated.deliveryFee > 0
          ? `Delivery fee saved. Customers will pay ${money(updated.deliveryFee)} per order`
          : "Free delivery saved",
      );
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setSaving(false);
    }
  }

  function jump(id: string) {
    setSection(id);
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function logout() {
    clearPartnerSession();
    router.replace("/login");
  }

  return (
    <main className="pp-page">
      <header className="pp-page-head">
        <div>
          <h1>Settings</h1>
          <p>How {business?.name ?? "your business"} works for customers. Changes apply to new orders only.</p>
        </div>
      </header>

      <div className="ps-grid">
        <nav className="ps-nav" aria-label="Settings sections">
          {SECTIONS.map((s) => (
            <button key={s.id} type="button" className={section === s.id ? "is-active" : undefined} onClick={() => jump(s.id)}>
              <PIcon name={s.icon} size={16} />
              {s.label}
            </button>
          ))}
        </nav>

        <div className="ps-cards">
          <form id="settings-delivery" className="pp-card ps-card" onSubmit={onSubmit}>
            <div className="ps-head">
              <div>
                <h2>Delivery</h2>
                <p>
                  A flat fee added <b>once per order</b> from your business, no matter how many items it has.
                  Customers see it on the cart and at checkout.
                </p>
              </div>
            </div>

            <label className="ps-toggle">
              <span className="ps-toggle-ico">
                <PIcon name="truck" />
              </span>
              <span style={{ flex: 1 }}>
                <b>Free delivery</b>
                <small>Turn on to charge PKR 0 for every order.</small>
              </span>
              <Switch
                checked={isFree}
                onChange={(checked) => {
                  if (!checked && typedFee <= 0) setDraftText(String(lastPaidFee.current || SUGGESTED_FEE));
                  setDraftFree(checked);
                }}
              />
            </label>

            <div className="ps-fee-row">
              <div className="ps-field">
                <label htmlFor="delivery-fee">Delivery fee</label>
                <div className={`pp-input${isFree ? " is-disabled" : ""}${feeMissing ? " has-error" : ""}`}>
                  <span className="affix">PKR</span>
                  <input
                    id="delivery-fee"
                    type="text"
                    inputMode="numeric"
                    value={isFree ? 0 : feeText}
                    disabled={isFree}
                    onChange={(e) => {
                      const text = e.target.value.replace(/[^\d]/g, "").slice(0, 6);
                      const next = Number(text) || 0;
                      if (next > 0) lastPaidFee.current = Math.min(100000, next);
                      setDraftText(text);
                    }}
                  />
                </div>
                <span className={feeMissing ? "pp-small ps-err" : "pp-small"}>
                  {feeMissing ? "Enter a fee, or turn on Free delivery" : "Whole rupees, up to 100,000"}
                </span>
              </div>
              <div className="ps-preview">
                <span className="pp-small">Customers will see</span>
                <div className="ps-pv-line">
                  <span>Delivery from {business?.name ?? "your business"}</span>
                  <b>{isFree ? "Free delivery" : money(deliveryFee)}</b>
                </div>
                <span className="pp-small">Charged once per order, however many items.</span>
              </div>
            </div>

            <div className="ps-foot">
              {dirty ? (
                <span className="ps-dirty">
                  <PIcon name="info" size={14} /> Unsaved change
                </span>
              ) : (
                <span className="pp-small">Saved: {savedFee > 0 ? `${money(savedFee)} per order` : "Free delivery"}</span>
              )}
              <button type="button" className="pp-btn pp-btn-secondary" disabled={!dirty || saving} onClick={discard}>
                Discard
              </button>
              <button type="submit" className="pp-btn pp-btn-primary" disabled={!business || saving || !dirty || feeMissing}>
                {saving ? <Spinner size="sm" className="is-light" /> : null}
                Save delivery settings
              </button>
            </div>
          </form>

          <PartnerCoverUpload business={business ?? null} />

          <section id="settings-profile" className="pp-card ps-card">
            <div className="ps-head">
              <div>
                <h2>Business profile</h2>
                <p>What shoppers see on your business page. Set when you registered.</p>
              </div>
              {business ? <span className={`pp-pill is-${business.status}`}>{statusText(business.status)}</span> : null}
            </div>
            <div className="ps-prof">
              {business?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="ps-logo" src={business.logoUrl} alt={`${business.name} logo`} />
              ) : (
                <span className="ps-logo is-letter">{(business?.name?.[0] ?? "B").toUpperCase()}</span>
              )}
              <dl className="ps-dl">
                <div><dt>Business name</dt><dd>{business?.name ?? "—"}</dd></div>
                <div><dt>Category</dt><dd>{business?.category?.name ?? "—"}</dd></div>
                <div><dt>City</dt><dd>{business?.city || "—"}</dd></div>
                <div>
                  <dt>Address</dt>
                  <dd>
                    {business?.address || "Not added"}
                    {business?.location ? <span className="pp-small"> · pin set on map</span> : null}
                  </dd>
                </div>
                <div className="is-wide"><dt>Description</dt><dd>{business?.description || "—"}</dd></div>
              </dl>
            </div>
          </section>

          <section id="settings-account" className="pp-card ps-card">
            <div className="ps-head">
              <div>
                <h2>Your account</h2>
                <p>You sign in with this phone number.</p>
              </div>
            </div>
            <dl className="ps-dl is-3">
              <div><dt>Name</dt><dd>{partner?.name ?? "—"}</dd></div>
              <div><dt>Phone</dt><dd className="pp-mono">{partner?.phone ?? "—"}</dd></div>
              <div><dt>Role</dt><dd>Partner</dd></div>
            </dl>
            <div className="ps-danger">
              <div>
                <b>Log out of this device</b>
                <span className="pp-small">You will need your phone and password to come back.</span>
              </div>
              <button type="button" className="pp-btn pp-btn-danger" onClick={() => setConfirmLogout(true)}>
                <PIcon name="logout" size={15} /> Log out
              </button>
            </div>
          </section>
        </div>
      </div>

      <PartnerConfirm
        open={confirmLogout}
        tone="warn"
        icon="logout"
        title="Log out?"
        confirmLabel="Log out"
        cancelLabel="Stay signed in"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={logout}
      >
        You will need your phone number and password to sign in again.
      </PartnerConfirm>
    </main>
  );
}
