"use client";

import Image, { type ImageProps } from "next/image";
import { useMemo, useState, type ReactNode } from "react";
import { isRemoteImageUrl, normalizeImageUrl } from "@/lib/image-url";
import { cn } from "@/lib/utils";

type CmsImageProps = Omit<ImageProps, "src"> & {
  src?: string | null;
  fallback?: ReactNode;
};

/**
 * Image renderer for CMS-controlled URLs.
 *
 * Local files go through next/image; remote URLs are rendered as plain <img>
 * so the browser fetches them directly. That avoids server-side fetches of
 * Google Drive links (quotas, virus-scan pages, hotlinking) and keeps the
 * existing /uploads/… optimisation path untouched. Failed loads fall back to
 * the same quiet gradient used for empty image slots.
 */
export function CmsImage({
  src,
  alt,
  fallback,
  className,
  fill,
  priority,
  loading,
  ...rest
}: CmsImageProps) {
  const normalized = useMemo(() => normalizeImageUrl(src), [src]);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = Boolean(normalized) && failedSrc === normalized;

  if (!normalized || failed) {
    return (
      <>
        {fallback ?? (
          <div
            className={cn(
              "bg-[radial-gradient(ellipse_at_center,rgba(198,255,0,0.08),transparent_60%)]",
              fill ? "absolute inset-0" : "relative aspect-[4/3] w-full",
            )}
            role="img"
            aria-label={alt}
          />
        )}
      </>
    );
  }

  const imageClass = cn("object-cover", className);

  if (isRemoteImageUrl(normalized)) {
    return (
      <img
        src={normalized}
        alt={alt}
        loading={priority ? "eager" : (loading ?? "lazy")}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(normalized)}
        className={imageClass}
        style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%" } : undefined}
      />
    );
  }

  return (
    <Image
      {...rest}
      src={normalized}
      alt={alt}
      fill={fill}
      priority={priority}
      loading={loading}
      className={imageClass}
      onError={() => setFailedSrc(normalized)}
    />
  );
}
