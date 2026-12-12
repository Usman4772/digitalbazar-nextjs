"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { PartnerAuthShell } from "../components/partner-auth-shell";
import { PIcon } from "../components/partner-icons";
import {
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  checkPhone,
  fetchCategories,
  registerBusiness,
  type Category,
  type PhoneCheckResult,
  type RegisteredBusiness,
} from "../lib/api";
import { PAKISTAN_CITIES } from "../lib/pakistan-cities";
import {
  isValidPakistaniPhone,
  normalizePakistaniPhone,
  PAKISTANI_PHONE_HINT,
} from "../lib/phone";
import { PageLoader, Spinner } from "../components/spinner";

const BusinessLocationPicker = dynamic(
  () => import("../components/business-location-picker"),
  {
    ssr: false,
    loading: () => (
      <div className="location-picker-fallback pa-map-loading"><PageLoader variant="inline" label="Loading map…" /></div>
    ),
  },
);

/** Steps 0–2 collect data, step 3 is the Finish (review + submit) step. */
const WIZARD_STEPS = [
  { title: "Your account", short: "Account", sub: "Phone and password" },
  { title: "Business details", short: "Business", sub: "Name, category, description" },
  { title: "Logo & location", short: "Logo & location", sub: "Logo, city and map pin" },
  { title: "Finish", short: "Finish", sub: "Review and submit" },
] as const;

const LAST_STEP = WIZARD_STEPS.length - 1;
const LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const LOGO_MAX_BYTES = 5 * 1024 * 1024;

export default function RegisterBusinessPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [phoneCheck, setPhoneCheck] = useState<PhoneCheckResult | null>(null);
  const [checkingPhone, setCheckingPhone] = useState(false);
  const [partnerName, setPartnerName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [city, setCity] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [cityOpen, setCityOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<RegisteredBusiness | null>(null);
  const [step, setStep] = useState(0);
  const [advancing, setAdvancing] = useState(false);
  const cityWrapRef = useRef<HTMLDivElement>(null);
  const stepTopRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(false);

  function clearFieldError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  const existingPartner = phoneCheck?.exists === true;

  const passwordLabel = useMemo(
    () =>
      existingPartner
        ? "Enter your existing password"
        : "Create a password",
    [existingPartner],
  );

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return [...PAKISTAN_CITIES];
    return PAKISTAN_CITIES.filter((item) => item.toLowerCase().includes(q));
  }, [cityQuery]);

  const categoryName = useMemo(
    () => categories.find((c) => c._id === categoryId)?.name ?? "",
    [categories, categoryId],
  );

  useEffect(() => {
    let active = true;
    fetchCategories()
      .then((data) => {
        if (!active) return;
        setCategories(data);
        if (data[0]) setCategoryId(data[0]._id);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message || "Could not load categories");
      })
      .finally(() => {
        if (active) setLoadingCategories(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const logoPreview = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo]);
  useEffect(
    () => () => {
      if (logoPreview) URL.revokeObjectURL(logoPreview);
    },
    [logoPreview],
  );

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!cityWrapRef.current?.contains(event.target as Node)) {
        setCityOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // Bring the top of the wizard into view when the step changes (not on first render).
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const top = stepTopRef.current;
    if (top) {
      const y = top.getBoundingClientRect().top + window.scrollY - 12;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
    top?.focus({ preventScroll: true });
  }, [step]);

  function selectCity(nextCity: string) {
    setCity(nextCity);
    setCityQuery(nextCity);
    setCityOpen(false);
  }

  /** Looks the phone up (if not done yet) and returns whether it belongs to an existing partner. */
  async function lookupPhone(normalized: string): Promise<boolean> {
    if (phoneCheck) return phoneCheck.exists === true;
    setCheckingPhone(true);
    try {
      const result = await checkPhone(normalized);
      setPhoneCheck(result);
      if (result.exists) setPartnerName(result.partnerName);
      return result.exists === true;
    } catch {
      // Same as before: if the lookup fails, treat the number as a new partner.
      setPhoneCheck(null);
      return false;
    } finally {
      setCheckingPhone(false);
    }
  }

  async function onPhoneBlur() {
    const normalized = normalizePakistaniPhone(phone);
    if (!normalized) {
      setPhoneCheck(null);
      if (phone.trim()) setPhoneError(PAKISTANI_PHONE_HINT);
      return;
    }

    setPhone(normalized);
    setPhoneError("");
    setCheckingPhone(true);
    setError("");
    try {
      const result = await checkPhone(normalized);
      setPhoneCheck(result);
      if (result.exists) {
        setPartnerName(result.partnerName);
      }
    } catch (err) {
      setPhoneCheck(null);
      setError(err instanceof Error ? err.message : "Could not check phone");
    } finally {
      setCheckingPhone(false);
    }
  }

  async function validateAccount(): Promise<Record<string, string>> {
    const errs: Record<string, string> = {};
    const normalizedPhone = normalizePakistaniPhone(phone);
    let existing = existingPartner;
    if (!normalizedPhone) {
      errs.phone = PAKISTANI_PHONE_HINT;
      setPhoneError(PAKISTANI_PHONE_HINT);
    } else {
      existing = await lookupPhone(normalizedPhone);
    }

    if (!existing && partnerName.trim().length < 2) {
      errs.partnerName = "Enter your full name.";
    }

    if (password.length < 6) {
      errs.password = "Password must be at least 6 characters.";
    }

    if (!existing) {
      if (!confirmPassword) {
        errs.confirmPassword = "Confirm your password.";
      } else if (password !== confirmPassword) {
        errs.confirmPassword = "Passwords do not match.";
      }
    }
    return errs;
  }

  function validateBusiness(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (businessName.trim().length < 2) {
      errs.businessName = "Enter a business name (at least 2 characters).";
    }
    if (!categoryId) {
      errs.categoryId = "Select a category.";
    }
    return errs;
  }

  function validateLogoLocation(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!city) {
      errs.city = "Please select your city.";
    }
    if (!logo) {
      errs.logo = "Please upload a business logo.";
    }
    return errs;
  }

  function focusFirstError(errs: Record<string, string>) {
    const ids: Record<string, string> = {
      phone: "reg-phone",
      partnerName: "reg-name",
      password: "reg-password",
      confirmPassword: "reg-confirm",
      businessName: "reg-biz",
      categoryId: "reg-category",
      city: "reg-city",
      logo: "reg-logo",
    };
    const first = Object.keys(ids).find((k) => errs[k]);
    if (first) window.setTimeout(() => document.getElementById(ids[first])?.focus(), 50);
  }

  /** Validates steps from `from` up to (not including) `to`. Returns the first failing step, or -1. */
  async function validateRange(from: number, to: number): Promise<number> {
    for (let s = from; s < to; s += 1) {
      const errs =
        s === 0 ? await validateAccount() : s === 1 ? validateBusiness() : s === 2 ? validateLogoLocation() : {};
      if (Object.keys(errs).length > 0) {
        setStep(s);
        setFieldErrors(errs);
        focusFirstError(errs);
        return s;
      }
    }
    return -1;
  }

  async function goNext() {
    if (advancing || submitting) return;
    setError("");
    setAdvancing(true);
    try {
      const failed = await validateRange(step, step + 1);
      if (failed !== -1) return;
      setFieldErrors({});
      setStep((s) => Math.min(LAST_STEP, s + 1));
    } finally {
      setAdvancing(false);
    }
  }

  function goBack() {
    if (advancing || submitting) return;
    setError("");
    setFieldErrors({});
    setStep((s) => Math.max(0, s - 1));
  }

  async function goToStep(target: number) {
    if (advancing || submitting || target === step) return;
    if (target < step) {
      setError("");
      setFieldErrors({});
      setStep(target);
      return;
    }
    // Jumping forward: every step in between must be valid.
    setAdvancing(true);
    try {
      const failed = await validateRange(step, target);
      if (failed !== -1) return;
      setFieldErrors({});
      setStep(target);
    } finally {
      setAdvancing(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < LAST_STEP) {
      await goNext();
      return;
    }
    setError("");

    const failed = await validateRange(0, LAST_STEP);
    if (failed !== -1) return;
    const normalizedPhone = normalizePakistaniPhone(phone);

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("phone", normalizedPhone!);
      form.append("password", password);
      if (!existingPartner) form.append("partnerName", partnerName.trim());
      form.append("businessName", businessName.trim());
      form.append("categoryId", categoryId);
      form.append("city", city);
      if (description.trim()) form.append("description", description.trim());
      if (address.trim()) form.append("address", address.trim());
      if (lat != null && lng != null) {
        form.append("lat", String(lat));
        form.append("lng", String(lng));
      }
      form.append("logo", logo!);

      const business = await registerBusiness(form);
      setCreated(business);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  function onLogoChange(file: File | null) {
    if (file && !LOGO_TYPES.includes(file.type)) {
      setLogo(null);
      setFieldErrors((prev) => ({ ...prev, logo: "Logo must be a JPG, PNG or WebP image." }));
      return;
    }
    if (file && file.size > LOGO_MAX_BYTES) {
      setLogo(null);
      setFieldErrors((prev) => ({ ...prev, logo: "Logo must be 5MB or smaller." }));
      return;
    }
    setLogo(file);
    clearFieldError("logo");
  }

  const steps = WIZARD_STEPS.map((s, i) => ({
    n: i + 1,
    title: s.title,
    sub: s.sub,
    done: i < step,
    current: i === step,
  }));

  const stepsAside = (
    <>
      <p className="pa-eyebrow">
        <span className="pa-dot" /> Register your business
      </p>
      <h2>Open your stall in three short steps.</h2>
      <ol className="pa-steps">
        {steps.map((s) => (
          <li key={s.n} className={[s.done ? "is-done" : "", s.current ? "is-current" : ""].filter(Boolean).join(" ") || undefined}>
            <span className="pa-step-n">{s.done ? <PIcon name="check" size={13} /> : s.n}</span>
            <span>
              <strong>{s.title}</strong>
              <small>{s.sub}</small>
            </span>
          </li>
        ))}
        <li>
          <span className="pa-step-n">{WIZARD_STEPS.length + 1}</span>
          <span>
            <strong>Admin review</strong>
            <small>Usually within a day</small>
          </span>
        </li>
      </ol>
      <p className="pa-panel-note">
        <PIcon name="info" size={15} /> You can sign in once an admin approves your business.
      </p>
    </>
  );

  if (created) {
    return (
      <PartnerAuthShell>
        <section className="pa-card pa-success">
          <span className="pa-success-ico">
            <PIcon name="check" size={26} />
          </span>
          <h1>You&rsquo;re almost on the bazaar.</h1>
          <p>
            <strong>{created.name}</strong> in {created.city} is pending review. You won&rsquo;t be able to sign in to the
            partner portal until an admin approves your business.
          </p>
          <div className="pa-success-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={created.logoUrl} alt={`${created.name} logo`} />
            <div className="pp-cell">
              <strong>{created.name}</strong>
              <small>
                Partner: {created.partnerName} · <span className="pp-mono">{created.phone}</span>
              </small>
            </div>
            <span className={`pp-pill is-${created.status}`}>
              {created.status ? created.status[0].toUpperCase() + created.status.slice(1) : ""}
            </span>
          </div>
          <Link href="/" className="pp-btn pp-btn-primary pp-btn-lg pp-btn-block">
            Back to home
          </Link>
        </section>
      </PartnerAuthShell>
    );
  }

  const current = WIZARD_STEPS[step];

  return (
    <PartnerAuthShell wide aside={stepsAside}>
      <form className="pa-register pa-wizard" onSubmit={onSubmit} noValidate>
        <header className="pa-head">
          <h1>Register your business</h1>
          <p>Create your stall on Sakoon Mart. List products, manage orders and reach customers across Pakistan.</p>
        </header>

        <div className="pa-wiz-top" ref={stepTopRef} tabIndex={-1}>
          <ol className="pa-wiz" aria-label="Registration steps">
            {WIZARD_STEPS.map((s, i) => {
              const state = i < step ? "is-done" : i === step ? "is-current" : "";
              return (
                <li key={s.title} className={state || undefined}>
                  <button
                    type="button"
                    onClick={() => void goToStep(i)}
                    disabled={i > step || advancing || submitting}
                    aria-current={i === step ? "step" : undefined}
                    aria-label={`Step ${i + 1}: ${s.title}${i < step ? " (completed)" : ""}`}
                  >
                    <span className="pa-wiz-n">{i < step ? <PIcon name="check" size={14} /> : i + 1}</span>
                    <span className="pa-wiz-label">
                      <span className="pa-wiz-full">{s.title}</span>
                      <span className="pa-wiz-short">{s.short}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="pa-wiz-progress" aria-live="polite">
            Step {step + 1} of {WIZARD_STEPS.length}: <strong>{current.title}</strong>
          </p>
        </div>

        {step === 0 ? (
          <fieldset className="pa-card pa-section">
            <legend className="pa-sec-head">
              <span className="npf-step">1</span>
              <span>
                <b>Your account</b>
                <small>You&rsquo;ll sign in with this phone number.</small>
              </span>
            </legend>
            <div className="pa-grid">
              <div className="pa-field">
                <label htmlFor="reg-phone">
                  Phone number <i className="pa-req">*</i>
                </label>
                <div className={`pp-input${phoneError || fieldErrors.phone ? " has-error" : ""}`}>
                  <PIcon name="phone" size={16} />
                  <input
                    id="reg-phone"
                    type="tel"
                    name="phone"
                    inputMode="numeric"
                    placeholder="03XXXXXXXXX"
                    value={phone}
                    maxLength={13}
                    pattern="03[0-9]{9}"
                    title={PAKISTANI_PHONE_HINT}
                    aria-invalid={phoneError || fieldErrors.phone ? true : undefined}
                    onChange={(e) => {
                      const next = e.target.value.replace(/[^\d+]/g, "").slice(0, 13);
                      setPhone(next);
                      setPhoneCheck(null);
                      clearFieldError("phone");
                      const digits = next.replace(/\D/g, "");
                      setPhoneError(digits.length >= 11 && !isValidPakistaniPhone(next) ? PAKISTANI_PHONE_HINT : "");
                    }}
                    onBlur={onPhoneBlur}
                    required
                    autoComplete="tel"
                  />
                  {checkingPhone ? <Spinner size="sm" label="Checking phone" /> : null}
                </div>
                {phoneError || fieldErrors.phone ? (
                  <small className="pa-field-error">{phoneError || fieldErrors.phone}</small>
                ) : (
                  <small className="pa-hint">{checkingPhone ? "Checking phone…" : "11 digits, starts with 03"}</small>
                )}
              </div>

              {!existingPartner ? (
                <div className="pa-field">
                  <label htmlFor="reg-name">
                    Your name <i className="pa-req">*</i>
                  </label>
                  <div className={`pp-input${fieldErrors.partnerName ? " has-error" : ""}`}>
                    <PIcon name="user" size={16} />
                    <input
                      id="reg-name"
                      type="text"
                      name="partnerName"
                      placeholder="Your full name"
                      value={partnerName}
                      onChange={(e) => {
                        setPartnerName(e.target.value);
                        clearFieldError("partnerName");
                      }}
                      required={!existingPartner}
                      autoComplete="name"
                    />
                  </div>
                  {fieldErrors.partnerName ? <small className="pa-field-error">{fieldErrors.partnerName}</small> : null}
                </div>
              ) : null}

              {existingPartner ? (
                <p className="pp-alert is-info pa-span">
                  <PIcon name="info" size={16} />
                  <span>
                    Welcome back, <strong>{phoneCheck.partnerName}</strong>. You already have {phoneCheck.businessCount}{" "}
                    {phoneCheck.businessCount === 1 ? "business" : "businesses"}. Enter your password to add another.
                  </span>
                </p>
              ) : null}

              <div className="pa-field">
                <label htmlFor="reg-password">
                  {passwordLabel} <i className="pa-req">*</i>
                </label>
                <div className={`pp-input${fieldErrors.password ? " has-error" : ""}`}>
                  <PIcon name="lock" size={16} />
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder={existingPartner ? "Your account password" : "At least 6 characters"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError("password");
                      if (confirmPassword) clearFieldError("confirmPassword");
                    }}
                    required
                    minLength={6}
                    autoComplete={existingPartner ? "current-password" : "new-password"}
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

              {!existingPartner ? (
                <div className="pa-field">
                  <label htmlFor="reg-confirm">
                    Confirm password <i className="pa-req">*</i>
                  </label>
                  <div
                    className={`pp-input${
                      fieldErrors.confirmPassword || (confirmPassword && password !== confirmPassword) ? " has-error" : ""
                    }`}
                  >
                    <PIcon name="lock" size={16} />
                    <input
                      id="reg-confirm"
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError("confirmPassword");
                      }}
                      required
                      minLength={6}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="pa-eye"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword || (confirmPassword && password !== confirmPassword) ? (
                    <small className="pa-field-error">
                      {fieldErrors.confirmPassword || "Passwords do not match."}
                    </small>
                  ) : null}
                </div>
              ) : null}
            </div>
          </fieldset>
        ) : null}

        {step === 1 ? (
          <fieldset className="pa-card pa-section">
            <legend className="pa-sec-head">
              <span className="npf-step">2</span>
              <span>
                <b>Business details</b>
                <small>Shoppers see these on your business page.</small>
              </span>
            </legend>
            <div className="pa-grid">
              <div className="pa-field">
                <label htmlFor="reg-biz">
                  Business name <i className="pa-req">*</i>
                </label>
                <div className={`pp-input${fieldErrors.businessName ? " has-error" : ""}`}>
                  <PIcon name="store" size={16} />
                  <input
                    id="reg-biz"
                    type="text"
                    name="businessName"
                    placeholder="e.g. Ali Garments"
                    value={businessName}
                    onChange={(e) => {
                      setBusinessName(e.target.value);
                      clearFieldError("businessName");
                    }}
                    required
                    minLength={2}
                  />
                </div>
                {fieldErrors.businessName ? <small className="pa-field-error">{fieldErrors.businessName}</small> : null}
              </div>

              <div className="pa-field">
                <label htmlFor="reg-category">
                  Category <i className="pa-req">*</i>
                </label>
                <div className={`pp-input pa-select${fieldErrors.categoryId ? " has-error" : ""}`}>
                  <PIcon name="tag" size={16} />
                  <select
                    id="reg-category"
                    name="categoryId"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      clearFieldError("categoryId");
                    }}
                    required
                    disabled={loadingCategories}
                  >
                    {loadingCategories && <option value="">Loading…</option>}
                    {categories.map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  <PIcon name="chev" size={14} />
                </div>
                {fieldErrors.categoryId ? <small className="pa-field-error">{fieldErrors.categoryId}</small> : null}
                {loadingCategories ? (
                  <small className="pa-hint pa-hint-loading">
                    <Spinner size="sm" /> Loading categories…
                  </small>
                ) : null}
              </div>

              <div className="pa-field pa-span">
                <label htmlFor="reg-desc">
                  Business description <span className="pa-opt">(optional)</span>
                </label>
                <textarea
                  id="reg-desc"
                  className="pp-textarea"
                  name="description"
                  placeholder="What do you sell? Who is it for?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
                <small className="pa-hint">A short note helps shoppers trust your shop.</small>
              </div>
            </div>
          </fieldset>
        ) : null}

        {step === 2 ? (
          <fieldset className="pa-card pa-section">
            <legend className="pa-sec-head">
              <span className="npf-step">3</span>
              <span>
                <b>Logo &amp; location</b>
                <small>Add your logo and drop a pin so riders and shoppers can find you.</small>
              </span>
            </legend>

            <div className="pa-field">
              <label htmlFor="reg-logo">
                Business logo <i className="pa-req">*</i>
              </label>
              <label
                className={`pa-logo${logoPreview ? " has-logo" : ""}${fieldErrors.logo ? " has-error" : ""}`}
                htmlFor="reg-logo"
              >
                {logoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="pa-logo-img" src={logoPreview} alt="Logo preview" />
                ) : (
                  <span className="pa-logo-img is-empty">
                    <PIcon name="image" size={22} />
                  </span>
                )}
                <span className="pp-cell">
                  <strong>{logo ? logo.name : "Upload your logo"}</strong>
                  <small>JPG, PNG, or WebP · max 5MB · square works best</small>
                </span>
                <span className="pp-btn pp-btn-secondary pp-btn-sm">
                  <PIcon name="upload" size={14} /> {logo ? "Change" : "Choose file"}
                </span>
                <input
                  id="reg-logo"
                  type="file"
                  name="logo"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => onLogoChange(e.target.files?.[0] ?? null)}
                  required
                />
              </label>
              {fieldErrors.logo ? <small className="pa-field-error">{fieldErrors.logo}</small> : null}
            </div>

            <div className="pa-grid">
              <div className="pa-field pa-span pa-city" ref={cityWrapRef}>
                <label htmlFor="reg-city">
                  City <i className="pa-req">*</i>
                </label>
                <div className="pa-city-box">
                  <div className={`pp-input${fieldErrors.city ? " has-error" : ""}`}>
                    <PIcon name="pin" size={16} />
                    <input
                      id="reg-city"
                      type="search"
                      name="citySearch"
                      placeholder="Search city (e.g. Jhelum, Dina)"
                      value={cityQuery}
                      onChange={(e) => {
                        setCityQuery(e.target.value);
                        setCity("");
                        setCityOpen(true);
                        clearFieldError("city");
                      }}
                      onFocus={() => setCityOpen(true)}
                      autoComplete="off"
                      role="combobox"
                      aria-expanded={cityOpen}
                      aria-controls="city-options"
                      aria-autocomplete="list"
                    />
                    {city ? <PIcon name="check" size={15} className="pa-city-ok" /> : null}
                  </div>
                  <input type="hidden" name="city" value={city} required />
                  {cityOpen && (
                    <ul id="city-options" className="pa-city-options" role="listbox">
                      {filteredCities.length === 0 ? (
                        <li className="pa-city-empty">No cities match your search</li>
                      ) : (
                        filteredCities.map((item) => (
                          <li key={item} role="option" aria-selected={city === item}>
                            <button
                              type="button"
                              className={city === item ? "is-active" : undefined}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                selectCity(item);
                                clearFieldError("city");
                              }}
                            >
                              {item}
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  )}
                </div>
                {fieldErrors.city ? (
                  <small className="pa-field-error">{fieldErrors.city}</small>
                ) : (
                  <small className="pa-hint">{city ? `Selected: ${city}` : "Search, then tap a city to select"}</small>
                )}
              </div>
            </div>

            <div className="pa-map">
              <BusinessLocationPicker
                city={city}
                address={address}
                lat={lat}
                lng={lng}
                onAddressChange={setAddress}
                onLocationChange={(coords) => {
                  setLat(coords?.lat ?? null);
                  setLng(coords?.lng ?? null);
                }}
              />
            </div>
          </fieldset>
        ) : null}

        {step === LAST_STEP ? (
          <section className="pa-card pa-section pa-finish" aria-labelledby="reg-finish-title">
            <div className="pa-sec-head">
              <span className="npf-step">
                <PIcon name="check" size={14} />
              </span>
              <span>
                <b id="reg-finish-title">Review &amp; finish</b>
                <small>Check your details, then submit for approval.</small>
              </span>
            </div>

            <div className="pa-review">
              <div className="pa-review-block">
                <div className="pa-review-head">
                  <h3>Your account</h3>
                  <button type="button" className="pa-review-edit" onClick={() => void goToStep(0)}>
                    Edit
                  </button>
                </div>
                <dl>
                  <dt>Phone number</dt>
                  <dd>{normalizePakistaniPhone(phone) ?? phone}</dd>
                  <dt>{existingPartner ? "Account" : "Your name"}</dt>
                  <dd>{existingPartner ? `${phoneCheck?.partnerName ?? partnerName} (existing partner)` : partnerName}</dd>
                  <dt>Password</dt>
                  <dd>••••••••</dd>
                </dl>
              </div>

              <div className="pa-review-block">
                <div className="pa-review-head">
                  <h3>Business details</h3>
                  <button type="button" className="pa-review-edit" onClick={() => void goToStep(1)}>
                    Edit
                  </button>
                </div>
                <dl>
                  <dt>Business name</dt>
                  <dd>{businessName}</dd>
                  <dt>Category</dt>
                  <dd>{categoryName || "—"}</dd>
                  <dt>Description</dt>
                  <dd className={description.trim() ? undefined : "is-muted"}>{description.trim() || "Not added"}</dd>
                </dl>
              </div>

              <div className="pa-review-block">
                <div className="pa-review-head">
                  <h3>Logo &amp; location</h3>
                  <button type="button" className="pa-review-edit" onClick={() => void goToStep(2)}>
                    Edit
                  </button>
                </div>
                <div className="pa-review-logo">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoPreview} alt="Logo preview" />
                  ) : null}
                  <span className="pp-cell">
                    <strong>{logo?.name ?? "No logo"}</strong>
                    <small>Business logo</small>
                  </span>
                </div>
                <dl>
                  <dt>City</dt>
                  <dd>{city}</dd>
                  <dt>Address / area</dt>
                  <dd className={address.trim() ? undefined : "is-muted"}>{address.trim() || "Not added"}</dd>
                  <dt>Map pin</dt>
                  <dd className={lat != null && lng != null ? undefined : "is-muted"}>
                    {lat != null && lng != null ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : "No pin dropped"}
                  </dd>
                </dl>
              </div>
            </div>

            <p className="pa-finish-note">
              <PIcon name="info" size={15} /> After you submit, an admin reviews your business. You can sign in once it is
              approved.
            </p>
          </section>
        ) : null}

        {error ? (
          <p className="pp-alert is-error" role="alert">
            <PIcon name="alert" size={16} />
            {error}
          </p>
        ) : null}

        <div className="pa-register-foot pa-wiz-nav">
          {step > 0 ? (
            <button
              className="pp-btn pp-btn-secondary pp-btn-lg pa-wiz-back"
              type="button"
              onClick={goBack}
              disabled={advancing || submitting}
            >
              <PIcon name="chevl" size={15} /> Back
            </button>
          ) : (
            <p className="pa-wiz-signin">
              Already have an account? <Link href="/login">Sign in</Link>
            </p>
          )}

          {step < LAST_STEP ? (
            <button className="pp-btn pp-btn-primary pp-btn-lg" type="submit" disabled={advancing}>
              {advancing ? <Spinner size="sm" className="is-light" /> : null}
              Next
            </button>
          ) : (
            <button className="pp-btn pp-btn-primary pp-btn-lg" type="submit" disabled={submitting || advancing}>
              {submitting ? <Spinner size="sm" className="is-light" /> : null}
              {submitting ? "Submitting…" : "Submit for approval"}
            </button>
          )}
        </div>
        {step > 0 ? (
          <p className="pa-wiz-signin is-below">
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
        ) : null}
      </form>
    </PartnerAuthShell>
  );
}
