"use client";

import Link from "next/link";

export type AccessKind = "pending" | "rejected" | "suspended" | "unknown";

const COPY: Record<
  AccessKind,
  { title: string; hint: string }
> = {
  pending: {
    title: "Pending approval",
    hint: "An admin will review your business. You'll be able to manage inventory, orders and settings once it's approved.",
  },
  rejected: {
    title: "Registration not approved",
    hint: "Your business registration was not approved. You can register again with updated details, or contact us if you think this is a mistake.",
  },
  suspended: {
    title: "Business suspended",
    hint: "This business has been suspended and can't be managed right now. Contact us if you need help.",
  },
  unknown: {
    title: "This business isn't available",
    hint: "This business can't be managed right now.",
  },
};

export function accessKindFrom(
  code?: string,
  status?: string,
): AccessKind {
  if (code === "BUSINESS_PENDING_APPROVAL" || status === "pending") return "pending";
  if (code === "BUSINESS_REJECTED" || status === "rejected") return "rejected";
  if (code === "BUSINESS_SUSPENDED" || status === "suspended") return "suspended";
  return "unknown";
}

type Props = {
  message: string;
  code?: string;
  status?: string;
  businessName?: string;
  /** When set, offer a way back to the switcher (mixed approved + locked). */
  showSwitch?: boolean;
  onLogout?: () => void;
  /** Login page: no session, show register / home links instead of logout. */
  variant?: "page" | "dashboard";
};

export default function BusinessAccessScreen({
  message,
  code,
  status,
  businessName,
  showSwitch,
  onLogout,
  variant = "page",
}: Props) {
  const kind = accessKindFrom(code, status);
  const copy = COPY[kind];

  return (
    <section className={`sj-access ${variant === "dashboard" ? "is-dash" : ""}`}>
      <p className="eyebrow">
        <span className="orange-dot" /> Account
      </p>
      <h1>{copy.title}</h1>
      {businessName ? <p className="sj-access-name">{businessName}</p> : null}
      <p className="sj-access-msg" role="status">
        {message}
      </p>
      <p className="admin-lead">{copy.hint}</p>
      <div className="sj-access-actions">
        {variant === "dashboard" ? (
          <>
            {showSwitch ? (
              <Link href="/select-business" className="solid-button">
                Switch business
              </Link>
            ) : null}
            {onLogout ? (
              <button type="button" className="ghost-button" onClick={onLogout}>
                Log out
              </button>
            ) : null}
          </>
        ) : (
          <>
            <Link href="/register-business" className="solid-button">
              Register a business
            </Link>
            <Link href="/" className="ghost-button">
              Back to home
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
