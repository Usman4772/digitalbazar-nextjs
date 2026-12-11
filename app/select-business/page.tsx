"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PartnerAuthShell } from "../components/partner-auth-shell";
import { PIcon } from "../components/partner-icons";
import { Spinner } from "../components/spinner";
import {
  clearPartnerSession,
  fetchPartnerMe,
  getPartnerToken,
  isBusinessApproved,
  setActiveBusiness,
  syncSessionFromMe,
  type PartnerBusiness,
} from "../lib/partner-api";

function statusText(status: string) {
  return status ? status[0].toUpperCase() + status.slice(1) : "";
}

export default function SelectBusinessPage() {
  const router = useRouter();
  const [businesses, setBusinesses] = useState<PartnerBusiness[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getPartnerToken()) {
      router.replace("/login");
      return;
    }

    // Always load live statuses from the database — never trust a cached list.
    fetchPartnerMe()
      .then((me) => {
        syncSessionFromMe(me);
        if (me.businesses.length === 1 && isBusinessApproved(me.businesses[0].status)) {
          setActiveBusiness(me.businesses[0]);
          router.replace("/partner/dashboard");
          return;
        }
        setBusinesses(me.businesses);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load businesses");
      })
      .finally(() => setLoading(false));
  }, [router]);

  function choose(business: PartnerBusiness) {
    if (!isBusinessApproved(business.status)) return;
    setActiveBusiness(business);
    router.replace("/partner/dashboard");
  }

  function logout() {
    clearPartnerSession();
    router.replace("/login");
  }

  return (
    <PartnerAuthShell>
      <section className="pa-card">
        <header className="pa-head">
          <h1>Choose a business</h1>
          <p>You have more than one business. Pick the one to manage. Businesses still waiting for approval stay locked.</p>
        </header>

        {loading ? (
          <p className="pa-loading">
            <Spinner size="sm" /> Loading businesses…
          </p>
        ) : null}
        {error ? (
          <p className="pp-alert is-error" role="alert">
            <PIcon name="alert" size={16} />
            {error}
          </p>
        ) : null}

        <ul className="pa-biz-list">
          {businesses.map((business) => {
            const locked = !isBusinessApproved(business.status);
            return (
              <li key={business.id}>
                <button
                  type="button"
                  onClick={() => choose(business)}
                  disabled={locked}
                  className={locked ? "is-locked" : undefined}
                  aria-disabled={locked}
                >
                  {business.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={business.logoUrl} alt="" />
                  ) : (
                    <span className="pa-biz-letter">{business.name[0]?.toUpperCase()}</span>
                  )}
                  <span className="pp-cell" style={{ flex: 1 }}>
                    <strong>{business.name}</strong>
                    <small>{business.city}</small>
                  </span>
                  <span className={`pp-pill is-${business.status}`}>{statusText(business.status)}</span>
                  <PIcon name={locked ? "lock" : "chevr"} size={16} />
                </button>
              </li>
            );
          })}
        </ul>

        <button type="button" className="pp-btn pp-btn-ghost pp-btn-sm pa-logout" onClick={logout}>
          <PIcon name="logout" size={14} /> Log out
        </button>
      </section>
    </PartnerAuthShell>
  );
}
