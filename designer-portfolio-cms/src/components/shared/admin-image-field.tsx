"use client";

import { useEffect, useState } from "react";
import { ImageOff, Link2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  driveFileId,
  isGoogleDriveUrl,
  normalizeImageUrl,
  validateImageUrl,
} from "@/lib/image-url";
import { cn } from "@/lib/utils";

/**
 * Admin image URL field with a live, debounced preview.
 * The stored value stays exactly what the admin typed; normalisation happens
 * for the preview and at render time, so nothing in the database is rewritten.
 */
export function AdminImageField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  compact = false,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  compact?: boolean;
}) {
  const [debounced, setDebounced] = useState(value);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), 400);
    return () => clearTimeout(timer);
  }, [value]);

  const previewSrc = normalizeImageUrl(debounced);
  const failed = Boolean(previewSrc) && failedSrc === previewSrc;
  const issue = validateImageUrl(value);
  const driveId = isGoogleDriveUrl(value) ? driveFileId(value) : null;
  const waiting = value !== debounced;

  return (
    <div className="space-y-2">
      {label && (
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </p>
      )}
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={Boolean(issue)}
        className="border-sidebar-border bg-background font-mono text-sm"
      />

      {driveId && (
        <p className="flex items-center gap-1.5 text-[11px] text-primary">
          <Link2 className="size-3 shrink-0" aria-hidden />
          Google Drive file <span className="font-mono">{driveId.slice(0, 10)}…</span> detected —
          the direct image URL is used automatically.
        </p>
      )}
      {issue && (
        <p className="text-[11px] text-destructive" role="alert">
          {issue}
        </p>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}

      {previewSrc && !issue && (
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-sm border border-sidebar-border bg-background",
            compact ? "aspect-[16/6]" : "aspect-[16/9]",
          )}
        >
          <img
            src={previewSrc}
            alt="Image preview"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setFailedSrc(null)}
            onError={() => setFailedSrc(previewSrc)}
            className="size-full object-contain"
          />
          {waiting && (
            <span className="absolute right-2 top-2 bg-black/60 px-2 py-0.5 text-[10px] text-white/80">
              Updating preview…
            </span>
          )}
          {failed && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-elevated/95 px-3 text-center">
              <ImageOff className="size-5 text-destructive" aria-hidden />
              <span className="text-xs text-muted-foreground">Preview could not load.</span>
              {isGoogleDriveUrl(value) && (
                <span className="max-w-sm text-[11px] text-muted-foreground/80">
                  Share the Drive file as “Anyone with the link”. Private, quota-limited or
                  virus-scan pages cannot be displayed as images.
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
