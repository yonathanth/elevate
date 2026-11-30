"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import ArrowButton from "./ArrowButton";
import { lockScroll } from "@/lib/scroll";

/** Confirmation shown over the join page once a request goes through. */
export default function JoinSuccess({
  name,
  phone,
  onClose,
}: {
  name: string;
  phone: string;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const firstName = name.trim().split(/\s+/)[0];

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    lockScroll(true);
    return () => {
      window.removeEventListener("keydown", onKey);
      lockScroll(false);
    };
  }, [onClose]);

  // Portaled to <body>: the form sits inside an animated (transformed) wrapper, which
  // would otherwise trap this fixed overlay inside the form's box.
  return createPortal(
    <div
      role="dialog"
      aria-modal
      aria-labelledby="join-success-title"
      className="fixed inset-0 z-50 grid place-items-center p-5"
    >
      <button
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-md"
      />

      <div
        ref={panel}
        tabIndex={-1}
        className="modal-in relative w-full max-w-sm rounded-3xl border border-white/10 bg-background px-6 pb-6 pt-8 text-center outline-none sm:px-8"
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-brand text-black">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12l5 5L20 7" />
          </svg>
        </span>

        <h2 id="join-success-title" className="mt-5 text-3xl font-semibold tracking-tight">
          You&apos;re in{firstName ? `, ${firstName}` : ""}.
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-white/60">
          We&apos;ll call you on <span className="font-medium text-white">{phone}</span> shortly to
          set up your membership.
        </p>

        <div className="mt-7">
          <ArrowButton href="/" fullWidth>
            Back to home
          </ArrowButton>
        </div>

        <p className="mt-5 text-sm text-white/50">
          or see our{" "}
          <Link href="/schedule" className="font-medium text-white/85 underline-offset-4 hover:text-brand hover:underline">
            classes
          </Link>{" "}
          and{" "}
          <Link href="/offerings" className="font-medium text-white/85 underline-offset-4 hover:text-brand hover:underline">
            offerings
          </Link>
        </p>
      </div>
    </div>,
    document.body,
  );
}
