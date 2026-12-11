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
import { PageLoader } from "../components/spinner";

const BusinessLocationPicker = dynamic(
  () => import("../components/business-location-picker"),
  {
    ssr: false,
    loading: () => (
      <div className="location-picker-fallback pa-map-loading"><PageLoader variant="inline" label="Loading map…" /></div>
    ),
  },
);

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
  const cityWrapRef = useRef<HTMLDivElement>(null);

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

  function selectCity(nextCity: string) {
    setCity(nextCity);
    setCityQuery(nextCity);
    setCityOpen(false);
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

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const nextErrors: Record<string, string> = {};
    const normalizedPhone = normalizePakistaniPhone(phone);
    if (!normalizedPhone) {
      nextErrors.phone = PAKISTANI_PHONE_HINT;
      setPhoneError(PAKISTANI_PHONE_HINT);
    }

    if (!existingPartner && partnerName.trim().length < 2) {
      nextErrors.partnerName = "Enter your full name.";
    }

    if (password.length < 6) {
      nextErrors.password = "Password must be at least 6 characters.";
    }

    if (!existingPartner) {
      if (!confirmPassword) {
        nextErrors.confirmPassword = "Confirm your password.";
      } else if (password !== confirmPassword) {
        nextErrors.confirmPassword = "Passwords do not match.";
      }
    }

    if (businessName.trim().length < 2) {
      nextErrors.businessName = "Enter a business name (at least 2 characters).";
    }

    if (!categoryId) {
      nextErrors.categoryId = "Select a category.";
    }

    if (!city) {
      nextErrors.city = "Please select your city.";
    }

    if (!logo) {
      nextErrors.logo = "Please upload a business logo.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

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

  const steps = [
    { n: 1, title: "Your account", sub: "Phone and password", done: Boolean(normalizePakistaniPhone(phone)) && password.length >= 6 },
    { n: 2, title: "Business details", sub: "Name, category, city", done: businessName.trim().length >= 2 && Boolean(city) },
    { n: 3, title: "Location & logo", sub: "Map pin and logo", done: Boolean(logo) },
    { n: 4, title: "Admin review", sub: "Usually within a day", done: false },
  ];

  const stepsAside = (
    <>
      <p className="pa-eyebrow">
        <span className="pa-dot" /> Register your business
      </p>
      <h2>Open your stall in three short sections.</h2>
      <ol className="pa-steps">
        {steps.map((s) => (
          <li key={s.n} className={s.done ? "is-done" : undefined}>
            <span className="pa-step-n">{s.done ? <PIcon name="check" size={13} /> : s.n}</span>
            <span>
              <strong>{s.title}</strong>
              <small>{s.sub}</small>
            </span>
          </li>
        ))}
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

  return (
    <PartnerAuthShell wide aside={stepsAside}>
      <form className="pa-register" onSubmit={onSubmit} noValidate>
        <header className="pa-head">
          <h1>Register your business</h1>
          <p>Create your stall on Sab aik jaga. List products, manage orders and reach customers across Pakistan.</p>
        </header>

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
                {checkingPhone ? <span className="pp-spinner" aria-label="Checking phone" /> : null}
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
            </div>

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

        <fieldset className="pa-card pa-section">
          <legend className="pa-sec-head">
            <span className="npf-step">3</span>
            <span>
              <b>Location &amp; logo</b>
              <small>Drop a pin so riders and shoppers can find you.</small>
            </span>
          </legend>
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
                onChange={(e) => {
                  setLogo(e.target.files?.[0] ?? null);
                  clearFieldError("logo");
                }}
                required
              />
            </label>
            {fieldErrors.logo ? <small className="pa-field-error">{fieldErrors.logo}</small> : null}
          </div>
        </fieldset>

        {error ? (
          <p className="pp-alert is-error" role="alert">
            <PIcon name="alert" size={16} />
            {error}
          </p>
        ) : null}

        <div className="pa-register-foot">
          <p>
            Already have an account? <Link href="/login">Sign in</Link>
          </p>
          <button className="pp-btn pp-btn-primary pp-btn-lg" type="submit" disabled={submitting}>
            {submitting ? <span className="pp-spinner is-light" aria-hidden /> : null}
            {submitting ? "Submitting…" : "Submit for approval"}
          </button>
        </div>
      </form>
    </PartnerAuthShell>
  );
}
