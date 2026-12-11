"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { adminLogin, getAdminToken, setAdminToken } from "../../lib/admin-api";
import { Spinner } from "../../components/spinner";

export default function AdminLoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (getAdminToken()) router.replace("/admin");
  }, [router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = await adminLogin(phone.trim(), password);
      setAdminToken(result.accessToken);
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main" className="shell admin-page enter">
      <section className="admin-card">
        <p className="eyebrow">
          <span className="orange-dot" /> Admin
        </p>
        <h1>Sign in</h1>
        <p className="admin-lead">
          Overview, partners, invoices, and shop approvals.
        </p>

        <form className="admin-form" onSubmit={onSubmit}>
          <label>
            Phone
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Admin phone"
              required
              autoComplete="username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              required
              autoComplete="current-password"
            />
          </label>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="solid-button" type="submit" disabled={submitting}>
            {submitting ? <><Spinner size="sm" className="is-light" /> Signing in…</> : "Sign in"}
          </button>
        </form>

        <Link href="/" className="admin-back">
          ← Back to site
        </Link>
      </section>
    </main>
  );
}
