"use client";

import * as React from "react";

import type { DbTravelMode } from "@/lib/supabase/database.types";

interface VehicleSvgProps {
  mode: DbTravelMode;
  color: string;
}

/**
 * Lightweight crisp inline SVG vehicle illustrations oriented pointing right (+X axis, 0 deg)
 * so SVG `rotate(angleDeg)` aligns cleanly with path tangent direction via `getPointAtLength`.
 */
export function VehicleSvgIcon({ mode, color }: VehicleSvgProps) {
  switch (mode) {
    case "flight":
      return (
        <g>
          {/* Stylised top-down aircraft pointing right (+X) */}
          <path
            d="M20 0 L8 -4 L-4 -18 L-9 -18 L-2 -3 L-14 -3 L-18 -9 L-21 -9 L-18 0 L-21 9 L-18 9 L-14 3 L-2 3 L-9 18 L-4 18 L8 4 Z"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </g>
      );

    case "train":
      return (
        <g>
          <rect
            x="-19"
            y="-10"
            width="38"
            height="20"
            rx="6"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          {/* Nose / windshield on right (+X) */}
          <path d="M11 -7 L17 -4 L17 4 L11 7 Z" fill="#E0F2FE" />
          <rect x="-13" y="-5" width="7" height="10" rx="1.5" fill="#E0F2FE" opacity="0.9" />
          <rect x="-3" y="-5" width="7" height="10" rx="1.5" fill="#E0F2FE" opacity="0.9" />
        </g>
      );

    case "bus":
      return (
        <g>
          <rect
            x="-19"
            y="-10"
            width="38"
            height="20"
            rx="4"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <rect x="11" y="-7" width="5" height="14" rx="1.5" fill="#FEF3C7" />
          <rect x="-14" y="-6" width="9" height="12" rx="1.5" fill="#FFFFFF" opacity="0.7" />
          <rect x="-2" y="-6" width="9" height="12" rx="1.5" fill="#FFFFFF" opacity="0.7" />
        </g>
      );

    case "bike":
      return (
        <g>
          <circle cx="-11" cy="0" r="6" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="-11" cy="0" r="6" fill="none" stroke={color} strokeWidth="2" />
          <circle cx="11" cy="0" r="6" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="11" cy="0" r="6" fill="none" stroke={color} strokeWidth="2" />
          <path
            d="M-11 0 L-1 -5 L11 0 M-1 -5 L2 4 L-11 0 M7 -7 L11 0"
            fill="none"
            stroke={color}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case "walk":
      return (
        <g>
          <circle cx="0" cy="0" r="13" fill={color} stroke="#FFFFFF" strokeWidth="2.2" />
          <path
            d="M-4 -4 L4 -4 M-2 0 L6 0 M-4 4 L4 4"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <polygon points="8,-5 14,0 8,5" fill="#FFFFFF" />
        </g>
      );

    case "car":
    default:
      return (
        <g>
          <rect
            x="-17"
            y="-10"
            width="34"
            height="20"
            rx="6"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          {/* Roof + front windshield facing +X */}
          <rect x="-9" y="-7" width="16" height="14" rx="3" fill="#FFF7ED" opacity="0.92" />
          <circle cx="14" cy="-6" r="2" fill="#FEF08A" />
          <circle cx="14" cy="6" r="2" fill="#FEF08A" />
        </g>
      );
  }
}
