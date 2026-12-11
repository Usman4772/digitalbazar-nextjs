"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import BusinessAccessScreen from "../components/business-access-screen";
import { PartnerAuthShell } from "../components/partner-auth-shell";
import { PIcon } from "../components/partner-icons";
import {
  isBusinessAccessError,
  isBusinessApproved,
  getPartnerToken,
  partnerLogin,
  setPartnerSession,
  type BusinessAccessError,
} from "../lib/partner-api";
import { isValidPakistaniPhone, normalizePakistaniPhone, PAKISTANI_PHONE_HINT } from "../lib/phone";
import { Spinner } from "../components/spinner";

export default function PartnerLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ phone?: string; password?: string }>({});
  const [blocked, setBlocked] = useState<BusinessAccessError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (getPartnerToken()) router.replace("/partner/dashboard");
  }, [router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setBlocked(null);

    const nextErrors: { phone?: string; password?: string } = {};
    const normalized = normalizePakistaniPhone(phone);
    if (!normalized) {
      nextErrors.phone = PAKISTANI_PHONE_HINT;
    }
    if (!password) {
      nextErrors.password = "Enter your password.";
    } else if (password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    if (nextErrors.phone || nextErrors.password) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await partnerLogin(normalized!, password);
      const approved = result.businesses.filter((b) => isBusinessApproved(b.status));

      if (approved.length === 1 && result.businesses.length === 1) {
        setPartnerSession(result.accessToken, result.partner, approved[0], result.businesses);
        router.replace("/partner/dashboard");
        return;
      }

      if (approved.length === 0) {
        setPartnerSession(
          result.accessToken,
          result.partner,
          result.businesses[0] ?? null,
          result.businesses,
        );
        router.replace(result.businesses.length ? "/partner/dashboard" : "/register-business");
        return;
      }

      setPartnerSession(
        result.accessToken,
        result.partner,
        approved.length === 1 ? approved[0] : null,
        result.businesses,
      );
      router.replace(approved.length === 1 ? "/partner/dashboard" : "/select-business");
    } catch (err) {
      if (isBusinessAccessError(err)) {
        setBlocked(err);
      } else {
        setFieldErrors({
          password: err instanceof Error ? err.message : "Login failed",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (blocked) {
    const first = blocked.businesses?.[0];
    return (
      <PartnerAuthShell>
        <section className="pa-card pa-locked">
          <BusinessAccessScreen
            message={blocked.message}
            code={blocked.code}
            status={blocked.businessStatus ?? first?.status}
            businessName={first?.name}
          />
          <button type="button" className="pp-btn pp-btn-ghost pp-btn-sm" onClick={() => setBlocked(null)}>
            <PIcon name="chevl" size={14} /> Use a different number
          </button>
        </section>
      </PartnerAuthShell>
    );
  }

  const phoneInvalid = Boolean(phone) && !isValidPakistaniPhone(phone);

  return (
    <PartnerAuthShell>
      <section className="pa-card">
        <header className="pa-head">
          <h1>Sign in</h1>
          <p>Manage orders, stock and your business page on Sakoon Mart.</p>
        </header>

        <form className="pa-form" onSubmit={onSubmit} noValidate>
          <div className="pa-field">
            <label htmlFor="pa-phone">
              Phone number <i className="pa-req">*</i>
            </label>
            <div className={`pp-input${phoneInvalid || fieldErrors.phone ? " has-error" : ""}`}>
              <PIcon name="phone" size={16} />
              <input
                id="pa-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/[^\d+]/g, "").slice(0, 13));
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="03XXXXXXXXX"
                required
                autoComplete="tel"
                autoFocus
              />
            </div>
            {fieldErrors.phone || phoneInvalid ? (
              <small className="pa-field-error">{fieldErrors.phone || PAKISTANI_PHONE_HINT}</small>
            ) : (
              <small className="pa-hint">11 digits, starts with 03</small>
            )}
          </div>

          <div className="pa-field">
            <label htmlFor="pa-password">
              Password <i className="pa-req">*</i>
            </label>
            <div className={`pp-input${fieldErrors.password ? " has-error" : ""}`}>
              <PIcon name="lock" size={16} />
              <input
                id="pa-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Your password"
                required
                minLength={6}
                autoComplete="current-password"
              />
              <button
                type="button"
                className="pa-eye"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {fieldErrors.password ? <small className="pa-field-error">{fieldErrors.password}</small> : null}
          </div>

          <button className="pp-btn pp-btn-primary pp-btn-lg pp-btn-block" type="submit" disabled={submitting}>
            {submitting ? <Spinner size="sm" className="is-light" /> : null}
            {submitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="pa-switch">
          <span>New to Sakoon Mart?</span>
          <Link href="/register-business" className="pp-btn pp-btn-secondary pp-btn-block">
            <PIcon name="store" size={16} /> Register your business
          </Link>
        </div>
      </section>
    </PartnerAuthShell>
  );
}
