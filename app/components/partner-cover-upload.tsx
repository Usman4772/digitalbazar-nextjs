"use client";

import { App } from "antd";
import Link from "next/link";
import { useRef, useState, type DragEvent } from "react";
import {
  removeBusinessCover,
  setActiveBusiness,
  uploadBusinessCover,
  type PartnerBusiness,
} from "../lib/partner-api";
import { PartnerConfirm } from "./partner-confirm";
import { PIcon } from "./partner-icons";
import { Spinner } from "./spinner";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;
const MIN_WIDTH = 800;

type Props = { business: PartnerBusiness | null };

function readDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

/**
 * Cover banner for the public shop page: pick → preview → save, replace and
 * remove. Mirrors the logo rules used at registration (JPG/PNG/WebP, 5MB).
 */
export default function PartnerCoverUpload({ business }: Props) {
  const { message } = App.useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sizeNote, setSizeNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upload" | "remove" | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [dragging, setDragging] = useState(false);


  const savedCover = business?.coverUrl || null;
  const shown = preview ?? savedCover;

  function setDraft(next: File | null) {
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return next ? URL.createObjectURL(next) : null;
    });
    setFile(next);
  }

  function resetDraft() {
    setDraft(null);
    setSizeNote(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function pick(next: File | undefined) {
    if (!next) return;
    setError(null);
    if (!ACCEPTED.includes(next.type)) {
      setError("Cover must be a JPG, PNG, or WebP image.");
      return;
    }
    if (next.size > MAX_BYTES) {
      setError("Cover image must be 5MB or smaller.");
      return;
    }
    const { width, height } = await readDimensions(next);
    if (width && width < MIN_WIDTH) {
      setSizeNote(`This image is ${width}×${height}px — it may look soft on large screens. 1600×600px or larger is best.`);
    } else if (width && height && width / height < 1.8) {
      setSizeNote(`This image is ${width}×${height}px. A wide banner (about 3:1) fills the header best; taller images are cropped top and bottom.`);
    } else {
      setSizeNote(null);
    }
    setDraft(next);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void pick(event.dataTransfer.files?.[0]);
  }

  async function save() {
    if (!business || !file) return;
    setBusy("upload");
    setError(null);
    try {
      const updated = await uploadBusinessCover(business.id, file);
      setActiveBusiness(updated);
      resetDraft();
      message.success(savedCover ? "Cover image replaced" : "Cover image saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload the cover image");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!business) return;
    setBusy("remove");
    try {
      const updated = await removeBusinessCover(business.id);
      setActiveBusiness(updated);
      resetDraft();
      setConfirmRemove(false);
      message.success("Cover image removed");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not remove the cover image");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section id="settings-cover" className="pp-card ps-card ps-cover">
      <div className="ps-head">
        <div>
          <h2>Cover image</h2>
          <p>
            The wide banner at the top of your public shop page. Without one, shoppers see a branded gradient.
          </p>
        </div>
        {business?.slug ? (
          <Link className="pp-btn pp-btn-secondary ps-cover-view" href={`/shop/${business.slug}`} target="_blank">
            View shop page <PIcon name="ext" size={14} />
          </Link>
        ) : null}
      </div>

      <div
        className={`ps-cover-drop${dragging ? " is-dragging" : ""}${shown ? " has-image" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt={preview ? "New cover preview" : `${business?.name ?? "Business"} cover`} />
        ) : (
          <div className="ps-cover-empty">
            <PIcon name="image" size={26} />
            <b>No cover yet</b>
            <span>Drag a photo here or choose a file.</span>
          </div>
        )}
        {preview ? <span className="ps-cover-tag is-new">Preview — not saved yet</span> : savedCover ? <span className="ps-cover-tag">Current cover</span> : null}
        {busy ? (
          <div className="ps-cover-busy" role="status">
            <Spinner size="md" />
            <span>{busy === "upload" ? "Uploading cover…" : "Removing cover…"}</span>
          </div>
        ) : null}
      </div>

      <p className="ps-cover-hint">
        Recommended: a wide banner, about <b>3:1</b> (e.g. 1600×600px). JPG, PNG or WebP, up to 5MB.
      </p>
      {sizeNote ? <p className="ps-cover-note">{sizeNote}</p> : null}
      {error ? <p className="ps-cover-error" role="alert">{error}</p> : null}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="ps-cover-input"
        aria-label="Choose cover image"
        onChange={(e) => void pick(e.target.files?.[0])}
      />

      <div className="ps-cover-actions">
        {file ? (
          <>
            <button type="button" className="pp-btn pp-btn-secondary" onClick={resetDraft} disabled={!!busy}>
              Cancel
            </button>
            <button type="button" className="pp-btn pp-btn-primary" onClick={() => void save()} disabled={!!busy || !business}>
              {busy === "upload" ? <span className="pp-spinner is-light" aria-hidden /> : <PIcon name="upload" size={15} />}
              {savedCover ? "Save new cover" : "Save cover"}
            </button>
          </>
        ) : (
          <>
            {savedCover ? (
              <button type="button" className="pp-btn pp-btn-secondary ps-cover-remove" onClick={() => setConfirmRemove(true)} disabled={!!busy || !business}>
                <PIcon name="trash" size={15} /> Remove cover
              </button>
            ) : null}
            <button type="button" className="pp-btn pp-btn-primary" onClick={() => inputRef.current?.click()} disabled={!!busy || !business}>
              <PIcon name="upload" size={15} /> {savedCover ? "Replace cover" : "Upload cover"}
            </button>
          </>
        )}
      </div>

      <PartnerConfirm
        open={confirmRemove}
        tone="warn"
        icon="trash"
        title="Remove cover image?"
        confirmLabel="Remove cover"
        cancelLabel="Keep cover"
        busy={busy === "remove"}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => void remove()}
      >
        Your shop page will go back to the branded gradient until you upload a new cover.
      </PartnerConfirm>
    </section>
  );
}
