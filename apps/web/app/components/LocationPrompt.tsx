"use client";

import { useEffect, useState } from "react";

const LOC_KEY = "gp_live_loc";
const DISMISS_KEY = "gp_loc_dismissed";
const MAX_AGE_MS = 3 * 60 * 60 * 1000;
const DISMISS_MS = 3 * 24 * 60 * 60 * 1000;

export type StoredLocation = { lat: number; lng: number; acc: number; ts: number };

export function getStoredLocation(): StoredLocation | null {
  try {
    const raw = window.localStorage.getItem(LOC_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (typeof v.lat !== "number" || typeof v.lng !== "number" || typeof v.ts !== "number") return null;
    if (Date.now() - v.ts > MAX_AGE_MS) return null;
    return v as StoredLocation;
  } catch {
    return null;
  }
}

function requestLocation(onDone: (ok: boolean) => void) {
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      try {
        window.localStorage.setItem(
          LOC_KEY,
          JSON.stringify({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            acc: Math.round(pos.coords.accuracy),
            ts: Date.now(),
          })
        );
      } catch {
        onDone(false);
        return;
      }
      onDone(true);
    },
    () => onDone(false),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

export default function LocationPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (!navigator.geolocation || getStoredLocation()) return;
      let dismissedAt = 0;
      try {
        dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY)) || 0;
      } catch {
        dismissedAt = 0;
      }
      const show = () => {
        if (Date.now() - dismissedAt > DISMISS_MS) setVisible(true);
      };
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions
          .query({ name: "geolocation" })
          .then((st) => {
            if (st.state === "granted") requestLocation(() => {});
            else if (st.state === "prompt") show();
          })
          .catch(show);
      } else {
        show();
      }
    }, 800);
    return () => window.clearTimeout(id);
  }, []);

  function allow() {
    setBusy(true);
    setMsg(null);
    requestLocation((ok) => {
      setBusy(false);
      if (ok) setVisible(false);
      else setMsg("Could not get your location. You can still type your address at checkout.");
    });
  }

  function later() {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      setMsg(null);
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed left-4 right-4 bottom-24 z-50 mx-auto max-w-md rounded-xl border border-dark/15 bg-cream p-4 shadow-lg">
      <p className="text-sm font-medium">Allow location for faster delivery</p>
      <p className="mt-1 text-xs text-muted">
        It is sent only when you save a delivery address, so the rider can find your exact spot. You still type your address at checkout.
      </p>
      {msg && <p className="mt-2 text-xs text-muted">{msg}</p>}
      <div className="mt-3 flex gap-3">
        <button
          type="button"
          onClick={allow}
          disabled={busy}
          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? "Getting location..." : "Allow"}
        </button>
        <button type="button" onClick={later} className="text-sm text-muted">
          Not now
        </button>
      </div>
    </div>
  );
}