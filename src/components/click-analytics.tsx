"use client";
// One click listener for the whole site (task 034): records every click on a [data-track] element. A Server Component
// (EventCard…) only needs the attribute, no click handler. It only listens: <Link> navigation keeps working.
import { useEffect } from "react";
import { trackClick } from "@/lib/analytics";

export function ClickAnalytics() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      trackClick(e.target as Element);
    }
    document.addEventListener("click", onClick, true); // true = before React's own click handlers
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
