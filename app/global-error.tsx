"use client";

import * as React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#F5F5FB] px-4 font-sans text-[#0B1020] antialiased dark:bg-[#0B1020] dark:text-[#F5F5FB]">
        <div className="w-full max-w-md rounded-[20px] border border-indigo-200/60 bg-white p-6 text-center shadow-lg dark:border-indigo-900 dark:bg-[#141B33]">
          <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            TripSplit
          </p>
          <h1 className="mt-2 text-xl font-extrabold">Unexpected application error</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {error.message || "Please reload the page to resume your trip."}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-[#4F46E5] px-5 text-sm font-semibold text-white hover:bg-[#3730A3]"
          >
            Reload TripSplit
          </button>
        </div>
      </body>
    </html>
  );
}
