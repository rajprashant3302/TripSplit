import * as React from "react";
import Image from "next/image";

import { cn } from "@/lib/utils";

export interface AvatarMember {
  id: string;
  name: string;
  color?: string;
  avatarUrl?: string;
  isOnline?: boolean;
}

export interface AvatarStackProps {
  members: AvatarMember[];
  /** Maximum visible avatars before showing +N overflow pill. */
  max?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const DEFAULT_AVATAR_COLORS = ["#4F46E5", "#FF6B4A", "#10B981", "#F59E0B", "#0EA5E9", "#EC4899"];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

const sizeClasses = {
  sm: "h-7 w-7 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
};

const dotClasses = {
  sm: "h-2 w-2",
  md: "h-2.5 w-2.5",
  lg: "h-3 w-3",
};

/** Overlapping stack of member avatars with initials, color ring, and optional online dot. */
export function AvatarStack({ members, max = 4, size = "md", className }: AvatarStackProps) {
  const visible = members.slice(0, max);
  const overflow = Math.max(0, members.length - max);

  return (
    <div className={cn("flex items-center -space-x-2.5", className)} aria-label="Trip members">
      {visible.map((member, index) => {
        const bgColor = member.color ?? DEFAULT_AVATAR_COLORS[index % DEFAULT_AVATAR_COLORS.length];

        return (
          <div
            key={member.id}
            title={member.name}
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center rounded-pill font-bold text-white ring-2 ring-surface-elevated",
              sizeClasses[size]
            )}
            style={{ backgroundColor: bgColor }}
          >
            {member.avatarUrl ? (
              <Image
                src={member.avatarUrl}
                alt={member.name}
                width={44}
                height={44}
                unoptimized
                className="h-full w-full rounded-pill object-cover"
              />
            ) : (
              <span>{getInitials(member.name)}</span>
            )}
            {member.isOnline ? (
              <span
                aria-label={`${member.name} is online`}
                className={cn(
                  "absolute -bottom-0.5 -right-0.5 rounded-pill bg-positive ring-2 ring-surface-elevated",
                  dotClasses[size]
                )}
              />
            ) : null}
          </div>
        );
      })}
      {overflow > 0 ? (
        <div
          className={cn(
            "relative inline-flex shrink-0 items-center justify-center rounded-pill bg-secondary font-semibold text-ink ring-2 ring-surface-elevated",
            sizeClasses[size]
          )}
        >
          +{overflow}
        </div>
      ) : null}
    </div>
  );
}
