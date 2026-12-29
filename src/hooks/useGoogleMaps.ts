"use client";

import { useState, useEffect } from "react";

export const GOOGLE_MAPS_API_KEY =
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

function allLibrariesReady(): boolean {
  return !!(
    window.google?.maps?.Map &&
    window.google?.maps?.marker?.AdvancedMarkerElement &&
    (window.google?.maps?.places?.Autocomplete ||
      window.google?.maps?.places?.PlaceAutocompleteElement)
  );
}

async function ensureLibrariesLoaded(): Promise<boolean> {
  if (allLibrariesReady()) return true;
  if (typeof window.google?.maps?.importLibrary === "function") {
    try {
      await Promise.all([
        window.google.maps.importLibrary("maps"),
        window.google.maps.importLibrary("marker"),
        window.google.maps.importLibrary("places"),
      ]);
      return allLibrariesReady();
    } catch {
      return false;
    }
  }
  return allLibrariesReady();
}

export default function useGoogleMaps() {
  const [loaded, setLoaded] = useState(() => {
    return typeof window !== "undefined" && allLibrariesReady();
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (allLibrariesReady()) {
      return;
    }

    if (!GOOGLE_MAPS_API_KEY) {
      console.warn(
        "Google Maps API key missing. Set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in .env.local or Vercel Environment Variables and redeploy."
      );
      return;
    }

    let cancelled = false;
    let pollInterval: ReturnType<typeof setInterval> | null = null;

    const finishLoading = () => {
      ensureLibrariesLoaded().then((ready) => {
        if (cancelled) return;
        if (ready) {
          setLoaded(true);
          return;
        }
        pollInterval = setInterval(() => {
          if (allLibrariesReady()) {
            if (pollInterval) clearInterval(pollInterval);
            if (!cancelled) setLoaded(true);
          }
        }, 100);
      });
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src*="maps.googleapis.com"]`
    );
    if (existingScript) {
      finishLoading();
      return () => {
        cancelled = true;
        if (pollInterval) clearInterval(pollInterval);
      };
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_API_KEY
    )}&libraries=marker,places&loading=async`;
    script.async = true;
    script.defer = true;
    script.onload = finishLoading;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      if (pollInterval) clearInterval(pollInterval);
    };
  }, []);

  return loaded;
}
