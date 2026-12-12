"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { adminApi } from "@/services/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { UploadCloud, Trash2, Loader2, Search, Pencil, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeImageUrl, validateImageUrl } from "@/lib/image-url";
import { AdminImageField } from "@/components/shared/admin-image-field";
import { describeMutationError } from "./admin-error-details";

const FOLDERS = ["general", "projects", "profile", "blog"];
const MAX_MB = 5;

export function AdminMedia() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [folder, setFolder] = useState("all");
  const [q, setQ] = useState("");
  const [uploadFolder, setUploadFolder] = useState("projects");
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkAlt, setLinkAlt] = useState("");
  const [linkCaption, setLinkCaption] = useState("");
  const [editing, setEditing] = useState<{ id: string; alt: string; caption: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "media", folder, q],
    queryFn: () => adminApi.media({ ...(folder !== "all" ? { folder } : {}), ...(q ? { q } : {}) }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "media"] });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => adminApi.uploadMedia(file, uploadFolder),
    onSuccess: () => {
      invalidate();
      toast.success("Upload complete");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const linkMutation = useMutation({
    mutationFn: () =>
      adminApi.createMediaLink({
        url: linkUrl.trim(),
        folder: uploadFolder,
        alt: linkAlt.trim(),
        caption: linkCaption.trim(),
      }),
    onSuccess: () => {
      invalidate();
      setLinkOpen(false);
      setLinkUrl("");
      setLinkAlt("");
      setLinkCaption("");
      toast.success("Image link added to media library");
    },
    onError: async (e: Error, url) =>
      toast.error(await describeMutationError(e, "/api/v1/admin/media", { method: "POST", body: JSON.stringify({ url }) })),
  });

  const altMutation = useMutation({
    mutationFn: ({ id, alt, caption }: { id: string; alt: string; caption: string }) =>
      adminApi.updateMedia(id, { alt, caption }),
    onSuccess: () => {
      invalidate();
      setEditing(null);
      toast.success("Asset details saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteMedia(id),
    onSuccess: () => {
      invalidate();
      toast.success("Asset deleted");
    },
    onError: async (e: Error, id) => {
      // 409 responses carry the referencing objects in `details` — surface them.
      toast.error(
        await describeMutationError(e, `/api/v1/admin/media/${id}`, { method: "DELETE" })
      );
    },
  });

  const onPickFiles = (files: FileList | null) => {
    if (!files?.length) return;
    Array.from(files).forEach((f) => {
      if (f.size > MAX_MB * 1024 * 1024) {
        toast.error(`"${f.name}" exceeds the ${MAX_MB} MB limit`);
        return;
      }
      uploadMutation.mutate(f);
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const assets = data?.data ?? [];
  const busy = uploadMutation.isPending || linkMutation.isPending;
  const linkError = linkUrl.trim() ? validateImageUrl(linkUrl) : "Enter an image URL";

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
          multiple
          className="sr-only"
          id="media-upload"
          onChange={(e) => onPickFiles(e.target.files)}
        />
        <select
          value={uploadFolder}
          onChange={(e) => setUploadFolder(e.target.value)}
          className="h-10 rounded-sm border border-sidebar-border bg-elevated px-3 text-sm"
          aria-label="Upload folder"
        >
          {FOLDERS.map((f) => (
            <option key={f} value={f}>→ {f}</option>
          ))}
        </select>
        <Button
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          {uploadMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UploadCloud className="size-4" aria-hidden />}
          Upload images
        </Button>
        <Button
          variant="outline"
          onClick={() => setLinkOpen(true)}
          disabled={busy}
          className="border-sidebar-border"
        >
          {linkMutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
          Paste image link
        </Button>
        <span className="text-xs text-muted-foreground">
          Upload JPEG · PNG · WebP · GIF · SVG (max {MAX_MB} MB), or paste an image / Google Drive link
        </span>

        <div className="ml-auto flex items-center gap-2">
          <div className="flex gap-1">
            {["all", ...FOLDERS].map((f) => (
              <button
                key={f}
                onClick={() => setFolder(f)}
                className={cn(
                  "rounded-sm px-3 py-2 text-xs font-medium capitalize",
                  folder === f ? "bg-primary text-primary-foreground" : "bg-elevated text-muted-foreground"
                )}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search files…"
              className="h-10 w-44 border-sidebar-border bg-elevated pl-8"
              aria-label="Search media"
            />
          </div>
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" aria-busy>
          {[...Array(10)].map((_, i) => (
            <div key={i} className="aspect-square animate-pulse rounded-sm bg-elevated" />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div className="border border-dashed border-sidebar-border p-14 text-center">
          <UploadCloud className="mx-auto size-10 text-muted-foreground" aria-hidden />
          <p className="mt-4 text-sm text-muted-foreground">
            No assets yet — upload an image or paste an image link.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {assets.map((a) => (
            <figure key={a.id} className="group relative overflow-hidden rounded-sm border border-sidebar-border bg-elevated">
              <img
                src={a.thumbUrl || normalizeImageUrl(a.url)}
                alt={a.alt || a.originalName}
                className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                loading="lazy"
                decoding="async"
                onError={(e) => { e.currentTarget.style.opacity = "0"; }}
              />
              {a.mimeType === "image/external" && (
                <span className="absolute left-2 top-2 bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white">
                  Link
                </span>
              )}
              <figcaption className="p-2.5">
                <p className="truncate text-[11px] font-medium" title={a.url}>
                  {a.originalName}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {a.size ? `${(a.size / 1024).toFixed(0)} KB` : "Linked"} · {a.folder}
                </p>
              </figcaption>
              <div className="absolute inset-x-0 top-0 flex justify-end gap-1.5 bg-gradient-to-b from-black/70 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  onClick={() => setEditing({ id: a.id, alt: a.alt ?? "", caption: a.caption ?? "" })}
                  className="rounded-sm bg-black/70 p-1.5 text-white hover:text-primary"
                  aria-label={`Edit alt text for ${a.originalName}`}
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Delete "${a.originalName}"? This cannot be undone.`)) {
                      deleteMutation.mutate(a.id);
                    }
                  }}
                  className="rounded-sm bg-black/70 p-1.5 text-white hover:text-destructive"
                  aria-label={`Delete ${a.originalName}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </figure>
          ))}
        </div>
      )}

      {/* Paste-link dialog — option 2 of the media library */}
      <Dialog open={linkOpen} onOpenChange={(o) => !o && setLinkOpen(false)}>
        <DialogContent className="admin-scroll max-h-[92vh] max-w-lg overflow-y-auto border-sidebar-border bg-elevated">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">Add image by link</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <AdminImageField
              label="Image URL"
              value={linkUrl}
              onChange={setLinkUrl}
              placeholder="https://drive.google.com/file/d/FILE_ID/view or https://…/image.webp"
              hint="Google Drive links are converted automatically. Share the file as “Anyone with the link” — private files cannot be displayed."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Alt text
                </Label>
                <Input
                  value={linkAlt}
                  onChange={(e) => setLinkAlt(e.target.value)}
                  placeholder="Describe this image"
                  className="border-sidebar-border bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Caption
                </Label>
                <Input
                  value={linkCaption}
                  onChange={(e) => setLinkCaption(e.target.value)}
                  placeholder="Optional caption"
                  className="border-sidebar-border bg-background"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Save in folder
              </Label>
              <select
                value={uploadFolder}
                onChange={(e) => setUploadFolder(e.target.value)}
                className="h-10 w-full rounded-sm border border-sidebar-border bg-background px-3 text-sm"
                aria-label="Link folder"
              >
                {FOLDERS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
            {linkError && <p className="text-[11px] text-destructive">{linkError}</p>}
            <Button
              onClick={() => linkMutation.mutate()}
              disabled={Boolean(linkError) || linkMutation.isPending}
              className="w-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {linkMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Link2 className="size-4" aria-hidden />
              )}
              Add to media library
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Alt text / caption dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md border-sidebar-border bg-elevated">
          <DialogHeader>
            <DialogTitle className="font-heading">Edit image details</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Alt text
              </Label>
              <Input
                value={editing?.alt ?? ""}
                onChange={(e) => setEditing((p) => (p ? { ...p, alt: e.target.value } : p))}
                placeholder="Describe this image for screen readers"
                className="border-sidebar-border bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Caption
              </Label>
              <Input
                value={editing?.caption ?? ""}
                onChange={(e) => setEditing((p) => (p ? { ...p, caption: e.target.value } : p))}
                placeholder="Shown under the image where captions are displayed"
                className="border-sidebar-border bg-background"
              />
            </div>
          </div>
          <Button
            onClick={() =>
              editing &&
              altMutation.mutate({ id: editing.id, alt: editing.alt, caption: editing.caption })
            }
            disabled={altMutation.isPending}
            className="w-full bg-primary font-semibold text-primary-foreground"
          >
            {altMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save"}
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
