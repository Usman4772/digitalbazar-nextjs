"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PAKISTAN_CITIES } from "../lib/pakistan-cities";

type CityPickerProps = {
  value: string;
  onChange: (city: string) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  placeholder?: string;
  id?: string;
  showHint?: boolean;
};

export default function CityPicker({
  value,
  onChange,
  allowEmpty = false,
  emptyLabel = "All cities",
  placeholder = "Search city…",
  id = "city-options",
  showHint = true,
}: CityPickerProps) {
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return PAKISTAN_CITIES.slice(0, 120);
    return PAKISTAN_CITIES.filter((city) =>
      city.toLowerCase().includes(needle),
    ).slice(0, 120);
  }, [query]);

  const select = (city: string) => {
    onChange(city);
    setQuery(city);
    setOpen(false);
  };

  return (
    <div className="city-field shops-city-field" ref={wrapRef}>
      <div className="city-combobox">
        <input
          type="search"
          placeholder={placeholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (value) onChange("");
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          autoComplete="off"
          aria-expanded={open}
          aria-controls={id}
          aria-autocomplete="list"
        />
        {open && (
          <ul id={id} className="city-options" role="listbox">
            {allowEmpty ? (
              <li role="option" aria-selected={value === ""}>
                <button
                  type="button"
                  className={value === "" ? "active" : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select("")}
                >
                  {emptyLabel}
                </button>
              </li>
            ) : null}
            {filtered.length === 0 ? (
              <li className="city-empty">No cities match your search</li>
            ) : (
              filtered.map((city) => (
                <li key={city} role="option" aria-selected={value === city}>
                  <button
                    type="button"
                    className={value === city ? "active" : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => select(city)}
                  >
                    {city}
                  </button>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {showHint ? (
        <small className="field-hint">
          {value
            ? `Selected: ${value}`
            : allowEmpty
              ? "Search a city, or leave as all cities"
              : "Search, then tap a city to select"}
        </small>
      ) : null}
    </div>
  );
}
