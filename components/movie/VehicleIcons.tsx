"use client";

import * as React from "react";

import type { DbTravelMode } from "@/lib/supabase/database.types";

interface VehicleSvgProps {
  mode: DbTravelMode;
  color: string;
}

/**
 * Crisp inline vector vehicles oriented along +X axis (0 deg) so SVG `rotate(angleDeg)`
 * from `getPointAtLength` aligns them accurately along route paths on the India map.
 */
export function VehicleSvgIcon({ mode, color }: VehicleSvgProps) {
  switch (mode) {
    case "flight":
      return (
        <g>
          <path
            d="M22 0 L9 -4.5 L-4 -20 L-9 -20 L-2 -3.5 L-15 -3.5 L-19 -9.5 L-23 -9.5 L-19 0 L-23 9.5 L-19 9.5 L-15 3.5 L-2 3.5 L-9 20 L-4 20 L9 4.5 Z"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );

    case "train":
      return (
        <g>
          {/* Rear passenger coach */}
          <rect
            x="-42"
            y="-9"
            width="24"
            height="18"
            rx="4"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <rect x="-38" y="-5" width="5" height="10" rx="1" fill="#E0F2FE" />
          <rect x="-30" y="-5" width="5" height="10" rx="1" fill="#E0F2FE" />
          <rect x="-22" y="-5" width="3" height="10" rx="1" fill="#E0F2FE" />
          {/* Coupler */}
          <line x1="-18" y1="0" x2="-13" y2="0" stroke="#0F172A" strokeWidth="3" />
          {/* Lead locomotive pointing +X */}
          <path
            d="M-13 -10 L10 -10 C18 -10 22 -5 22 0 C22 5 18 10 10 10 L-13 10 Z"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2.2"
          />
          {/* Cockpit windshield + headlight beam */}
          <path d="M9 -6.5 L16.5 -3.5 L16.5 3.5 L9 6.5 Z" fill="#E0F2FE" />
          <rect x="-9" y="-5" width="6" height="10" rx="1.2" fill="#E0F2FE" />
          <rect x="-1" y="-5" width="6" height="10" rx="1.2" fill="#E0F2FE" />
          <circle cx="21" cy="0" r="2.5" fill="#FEF08A" />
          {/* Gentle steam puffs behind locomotive */}
          <circle cx="-47" cy="-3" r="3" fill="#FFFFFF" opacity="0.7" />
          <circle cx="-53" cy="2" r="4" fill="#FFFFFF" opacity="0.45" />
        </g>
      );

    case "bus":
      return (
        <g>
          <rect
            x="-21"
            y="-10"
            width="42"
            height="20"
            rx="4.5"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2"
          />
          <rect x="13" y="-7.5" width="5.5" height="15" rx="1.5" fill="#FEF3C7" />
          <rect x="-16" y="-6.5" width="9" height="13" rx="1.5" fill="#FFFFFF" opacity="0.75" />
          <rect x="-4" y="-6.5" width="9" height="13" rx="1.5" fill="#FFFFFF" opacity="0.75" />
          <circle cx="19" cy="-6" r="1.8" fill="#FEF08A" />
          <circle cx="19" cy="6" r="1.8" fill="#FEF08A" />
        </g>
      );

    case "bike":
      return (
        <g>
          <circle cx="-12" cy="0" r="6.5" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="-12" cy="0" r="6.5" fill="none" stroke={color} strokeWidth="2.2" />
          <circle cx="12" cy="0" r="6.5" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="12" cy="0" r="6.5" fill="none" stroke={color} strokeWidth="2.2" />
          <path
            d="M-12 0 L-1 -5.5 L12 0 M-1 -5.5 L2 4.5 L-12 0 M8 -7.5 L12 0"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case "walk":
      return (
        <g>
          <circle cx="0" cy="0" r="14" fill={color} stroke="#FFFFFF" strokeWidth="2.4" />
          <path
            d="M-5 -4 L3 -4 M-2 0 L6 0 M-5 4 L3 4"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <polygon points="8,-5 15,0 8,5" fill="#FFFFFF" />
        </g>
      );

    case "car":
    default:
      return (
        <g>
          <rect
            x="-19"
            y="-10.5"
            width="38"
            height="21"
            rx="6.5"
            fill={color}
            stroke="#FFFFFF"
            strokeWidth="2.2"
          />
          <rect x="-10" y="-7.5" width="17" height="15" rx="3.5" fill="#FFF7ED" opacity="0.94" />
          <rect x="-2" y="-3" width="5" height="6" rx="1" fill="#FBBF24" />
          <circle cx="16" cy="-6" r="2.2" fill="#FEF08A" />
          <circle cx="16" cy="6" r="2.2" fill="#FEF08A" />
        </g>
      );
  }
}
