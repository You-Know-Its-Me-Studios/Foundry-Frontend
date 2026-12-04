import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "@/components/icons";
import { uiLabel } from "../../domain/labels";
import type { Profile } from "../../domain/models";
import { ResponsiveMedia } from "../ResponsiveMedia";

export const Arrow = () => <ArrowRight size={18} />;

export function Avatar({
  person,
  size = "medium",
  style
}: {
  person?: Pick<Profile, "name"> & Partial<Pick<Profile, "avatarMediaId" | "avatar">>;
  size?: string;
  style?: CSSProperties;
}) {
  const fallback = (
    <span className={`avatar initials ${size}`} aria-hidden="true" style={style}>
      {person?.name
        .split(" ")
        .map(s => s[0])
        .slice(0, 2)
        .join("") || "?"}
    </span>
  );
  return person?.avatarMediaId || person?.avatar ? (
    <ResponsiveMedia
      mediaId={person.avatarMediaId}
      src={person.avatar}
      imageWidth={128}
      sizes={size === "portrait" ? "56px" : size === "large" || size === "hero" ? "96px" : "40px"}
      className={`avatar ${size}`}
      alt=""
      width={size === "portrait" ? 56 : size === "large" || size === "hero" ? 96 : 40}
      height={size === "portrait" ? 56 : size === "large" || size === "hero" ? 96 : 40}
      fallback={fallback}
      retryable={false}
      style={style}
    />
  ) : (
    fallback
  );
}

export function controlLabel(value: ReactNode): ReactNode {
  return typeof value === "string" ? uiLabel(value) : value;
}
