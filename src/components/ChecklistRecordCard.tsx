// "@/components/ChecklistRecordCard.tsx"

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  Fuel,
  Gauge,
  Images,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  User,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  buildAppwriteFileDownloadUrl,
  buildAppwriteFileViewUrl,
} from "@/lib/file-url";
import {
  formatHandoverCheck,
  parseInspectionItems,
  type AppwriteChecklistRow,
} from "@/lib/types/checklist-record";
import {
  CHECKLIST_EDIT_WINDOW_MS,
  getChecklistCreatedAtMs,
  isWithinChecklistEditWindow,
} from "@/services/checklist-service";

interface ChecklistRecordCardProps {
  record: AppwriteChecklistRow;
  bucketId?: string;
  currentUserId?: string;
  isDeleting?: boolean;
  onEdit?: (record: AppwriteChecklistRow) => void;
  onDelete?: (record: AppwriteChecklistRow) => void;
  showAllItemsByDefault?: boolean;
  expandableItems?: boolean;
  linkRegistration?: boolean;
  showPhotos?: boolean;
  compact?: boolean;
}

function formatRemainingTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (minutes >= 1) {
    return `${minutes}m ${seconds.toString().padStart(2, "0")}s left`;
  }
  return `${seconds}s left`;
}

function StatusPill({ status }: { status: string }) {
  if (status === "DEFECT") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
        <AlertTriangle className="h-3 w-3" />
        DEFECT
      </span>
    );
  }
  if (status === "NA") {
    return (
      <span className="inline-flex items-center rounded-full border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
        N/A
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
      <CheckCircle2 className="h-3 w-3" />
      OK
    </span>
  );
}

export function ChecklistRecordCard({
  record,
  bucketId,
  currentUserId,
  isDeleting = false,
  onEdit,
  onDelete,
  showAllItemsByDefault = false,
  expandableItems = false,
  linkRegistration = true,
  showPhotos = false,
  compact = false,
}: ChecklistRecordCardProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);
  const [carouselStart, setCarouselStart] = useState(0);
  const [showAllItems, setShowAllItems] = useState(showAllItemsByDefault);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isOwner =
    Boolean(currentUserId) && record.submittedByUserId === currentUserId;

  const createdAtMs = useMemo(() => getChecklistCreatedAtMs(record), [record]);
  const withinWindow = isWithinChecklistEditWindow(record, nowMs);
  const canModify = isOwner && withinWindow;

  const remainingMs =
    createdAtMs !== null
      ? Math.max(0, CHECKLIST_EDIT_WINDOW_MS - (nowMs - createdAtMs))
      : 0;

  // Tick every second only for the owner while the edit/delete window is active.
  useEffect(() => {
    if (!isOwner || !withinWindow) return;

    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isOwner, withinWindow]);

  const parsedItems = useMemo(
    () => parseInspectionItems(record.inspectionItems),
    [record.inspectionItems]
  );

  const defects = useMemo(
    () => parsedItems.filter((item) => item.status === "DEFECT"),
    [parsedItems]
  );

  const photos = useMemo(() => {
    const ids = record.imageIds ?? [];
    const urls = record.imageUrls ?? [];

    if (ids.length > 0) {
      return ids.map((id, idx) => ({
        id,
        url: urls[idx] ?? buildAppwriteFileViewUrl(id, bucketId),
        downloadUrl: buildAppwriteFileDownloadUrl(id, bucketId),
      }));
    }

    return urls.map((url, idx) => ({
      id: `photo-${idx}`,
      url,
      downloadUrl: url,
    }));
  }, [record.imageIds, record.imageUrls, bucketId]);

  const hasAlert = defects.length > 0 || record.newDamage === "YES";
  const visibleItems = expandableItems && showAllItems
    ? parsedItems
    : defects.length > 0
      ? defects.slice(0, 2)
      : parsedItems.slice(0, 2);
  const hiddenItemCount = Math.max(0, parsedItems.length - visibleItems.length);

  const activePhoto =
    activePhotoIndex !== null ? photos[activePhotoIndex] : null;
  const carouselPhotos = photos.slice(carouselStart, carouselStart + 4);

  useEffect(() => {
    if (activePhotoIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivePhotoIndex(null);
      } else if (event.key === "ArrowLeft" && photos.length > 1) {
        setActivePhotoIndex((prev) =>
          prev === null ? null : (prev - 1 + photos.length) % photos.length
        );
      } else if (event.key === "ArrowRight" && photos.length > 1) {
        setActivePhotoIndex((prev) =>
          prev === null ? null : (prev + 1) % photos.length
        );
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activePhotoIndex, photos.length]);

  const isExpiringSoon = withinWindow && remainingMs <= 5 * 60 * 1000;

  return (
    <>
      {compact ? (
        <Card className="flex h-full flex-col overflow-hidden rounded-2xl border-border/70 bg-card shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
          <div className={`h-1.5 w-full ${hasAlert ? "bg-destructive" : "bg-emerald-500"}`} />
          <CardHeader className="space-y-3 bg-linear-to-br from-card via-card to-muted/25 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <CardTitle className="truncate text-lg font-bold tracking-tight">
                  {linkRegistration ? (
                    <Link
                      to={`/checklists/${encodeURIComponent(record.$id)}`}
                      className="decoration-primary/50 underline-offset-4 hover:text-primary hover:underline"
                    >
                      {record.registration}
                    </Link>
                  ) : record.registration}
                </CardTitle>
                <p className="truncate text-sm text-muted-foreground">{record.vehicleModel}</p>
              </div>
              <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${hasAlert ? "bg-destructive/10 text-destructive" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>
                {hasAlert ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                {hasAlert ? "Attention" : "Cleared"}
              </span>
            </div>

            <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{record.date}</span>
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{record.inspectionTime}</span>
              <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{record.location}</span></span>
            </div>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-4 p-4 pt-0">
            {photos.length > 0 ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {carouselPhotos.map((photo, offset) => {
                    const photoIndex = carouselStart + offset;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setActivePhotoIndex(photoIndex)}
                        aria-label={`Open photo ${photoIndex + 1} of ${photos.length}`}
                        className="group relative aspect-4/3 overflow-hidden rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <img
                          src={photo.url}
                          alt={`${record.registration} inspection photo ${photoIndex + 1}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        {photos.length > 4 && photoIndex === carouselStart + 3 && carouselStart + 4 < photos.length && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-semibold text-white">
                            +{photos.length - carouselStart - 4} more
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {photos.length > 4 && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Photos {carouselStart + 1}–{Math.min(carouselStart + 4, photos.length)} of {photos.length}</span>
                    <div className="flex gap-1">
                      <Button type="button" variant="outline" size="icon" className="h-7 w-7 rounded-full" aria-label="Previous photos" disabled={carouselStart === 0} onClick={() => setCarouselStart((index) => Math.max(0, index - 4))}>
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button type="button" variant="outline" size="icon" className="h-7 w-7 rounded-full" aria-label="Next photos" disabled={carouselStart + 4 >= photos.length} onClick={() => setCarouselStart((index) => Math.min(Math.max(0, photos.length - 4), index + 4))}>
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex min-h-24 items-center justify-center rounded-xl border border-dashed bg-muted/20 text-xs text-muted-foreground">
                No inspection photos
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/15 p-3 text-xs">
              <div><span className="block text-muted-foreground">Driver</span><span className="mt-0.5 block truncate font-medium">{record.driver || "Not listed"}</span></div>
              <div><span className="block text-muted-foreground">Odometer</span><span className="mt-0.5 block font-medium">{record.odometerStart.toLocaleString()} km</span></div>
            </div>

            {defects.length > 0 && (
              <div className="rounded-xl border border-destructive/20 bg-destructive/4 px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-destructive">Flagged checks · {defects.length}</p>
                <p className="mt-1 line-clamp-2 text-xs text-foreground">{defects.slice(0, 2).map((item) => item.label).join(" · ")}</p>
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
              <span className="font-mono text-[11px] text-muted-foreground">#{record.$id.slice(-6)}</span>
              <div className="flex items-center gap-1.5">
                {isOwner && (onEdit || onDelete) && (
                  <span className={`rounded-full border px-2 py-1 text-[10px] font-medium tabular-nums ${!withinWindow ? "bg-muted text-muted-foreground" : isExpiringSoon ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>
                    {withinWindow ? formatRemainingTime(remainingMs) : "Window expired"}
                  </span>
                )}
                {onEdit && isOwner && <Button type="button" variant="outline" size="icon" className="h-8 w-8" aria-label="Edit checklist" disabled={!canModify || isDeleting} onClick={() => onEdit(record)}><Pencil className="h-3.5 w-3.5" /></Button>}
                {onDelete && isOwner && <Button type="button" variant="destructive" size="icon" className="h-8 w-8" aria-label="Delete checklist" disabled={!canModify || isDeleting} onClick={() => onDelete(record)}>{isDeleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}</Button>}
                <Link
                  to={`/checklists/${encodeURIComponent(record.$id)}`}
                  className="inline-flex h-8 items-center justify-center rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:bg-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Details
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
      <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
        {/* Top Accent Strip */}
        <div
          className={`h-1.5 w-full ${
            hasAlert ? "bg-destructive" : "bg-emerald-500"
          }`}
        />

        <CardHeader className="space-y-4 bg-linear-to-br from-card via-card to-muted/25 p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg font-bold tracking-tight sm:text-xl">
                  {linkRegistration ? (
                    <Link
                      to={`/checklists/${encodeURIComponent(record.$id)}`}
                      className="rounded-sm decoration-primary/50 underline-offset-4 transition hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`View checklist details for ${record.registration}`}
                    >
                      {record.registration}
                    </Link>
                  ) : (
                    record.registration
                  )}
                </CardTitle>
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {record.vehicleModel}
                </span>
                {hasAlert ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-destructive px-2.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">
                    <AlertTriangle className="h-3 w-3" />
                    Attention Required
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <CheckCircle2 className="h-3 w-3" />
                    Cleared
                  </span>
                )}
              </div>

              <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {record.date}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {record.inspectionTime}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {record.location}
                </span>
                <span className="inline-flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  {record.driver || "Driver not listed"}
                </span>
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-fit rounded-md border bg-muted/60 px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                #{record.$id.slice(-6)}
              </span>

              {isOwner && (onEdit || onDelete) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                      !withinWindow
                        ? "border-border bg-muted text-muted-foreground"
                        : isExpiringSoon
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    }`}
                    title={
                      withinWindow
                        ? "Time remaining to edit or delete this checklist"
                        : `The ${CHECKLIST_EDIT_WINDOW_MS / 60_000}-minute edit/delete window has expired`
                    }
                  >
                    <Clock className="h-3 w-3" />
                    {withinWindow
                      ? formatRemainingTime(remainingMs)
                      : "Window expired"}
                  </span>

                  {onEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canModify || isDeleting}
                      title={
                        canModify
                          ? "Edit checklist"
                          : `Edit window expired (${CHECKLIST_EDIT_WINDOW_MS / 60_000} minutes after submission)`
                      }
                      onClick={() => onEdit(record)}
                      className="h-8 gap-1.5 px-2.5 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  )}

                  {onDelete && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={!canModify || isDeleting}
                      title={
                        canModify
                          ? "Delete checklist and its photos"
                          : `Delete window expired (${CHECKLIST_EDIT_WINDOW_MS / 60_000} minutes after submission)`
                      }
                      onClick={() => onDelete(record)}
                      className="h-8 gap-1.5 px-2.5 text-xs"
                    >
                      {isDeleting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Deleting...
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Telemetry Summary Strip */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-border/60 pt-4 sm:grid-cols-4">
            <div className="rounded-xl border-border/60 bg-background/70 p-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Gauge className="h-3.5 w-3.5" />
                Odometer Start
              </div>
              <div className="mt-0.5 text-sm font-semibold">
                {record.odometerStart.toLocaleString()} km
              </div>
            </div>

            <div className="rounded-xl border-border/60 bg-background/70 p-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Fuel className="h-3.5 w-3.5" />
                Fuel Start
              </div>
              <div className="mt-0.5 text-sm font-semibold">
                {record.fuelStart}
              </div>
            </div>

            <div className="rounded-xl border-border/60 bg-background/70 p-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Car className="h-3.5 w-3.5" />
                Odometer End
              </div>
              <div className="mt-0.5 text-sm font-semibold">
                {record.odometerEnd != null
                  ? `${record.odometerEnd.toLocaleString()} km`
                  : "—"}
              </div>
            </div>

            <div className="rounded-xl border-border/60 bg-background/70 p-3 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <FileCheck2 className="h-3.5 w-3.5" />
                New Damage
              </div>
              <div
                className={`mt-0.5 text-sm font-semibold ${
                  record.newDamage === "YES"
                    ? "text-destructive"
                    : "text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {record.newDamage === "YES" ? "Yes – map overleaf" : "No"}
              </div>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 p-4 pt-0 sm:space-y-5 sm:p-6 sm:pt-0">
          {/* List cards link to the detail gallery instead of loading every photo. */}
          {photos.length > 0 && !showPhotos && (
            <Link
              to={`/checklists/${encodeURIComponent(record.$id)}`}
              className="flex items-center justify-between gap-3 rounded-xl border bg-muted/20 px-3.5 py-3 text-sm transition hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`View ${photos.length} inspection photo${photos.length === 1 ? "" : "s"} for ${record.registration}`}
            >
              <span className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Images className="h-4 w-4" />
                </span>
                <span>
                  <span className="block font-medium">Inspection photos</span>
                  <span className="block text-xs text-muted-foreground">
                    {photos.length} photo{photos.length === 1 ? "" : "s"} in this checklist
                  </span>
                </span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-primary">
                View gallery →
              </span>
            </Link>
          )}

          {/* Full gallery is reserved for the checklist detail page. */}
          {showPhotos && photos.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Inspection Photos ({photos.length})
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {photos.map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className="group relative aspect-square overflow-hidden rounded-lg border bg-muted text-left focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <img
                      src={photo.url}
                      alt={`${record.registration} inspection photo ${idx + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-linear-to-t from-black/75 via-black/35 to-transparent p-2 text-[11px] text-white">
                      <span>Photo {idx + 1}</span>
                      <ExternalLink className="h-3 w-3 opacity-80" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Cards show a short summary; full inspection rows are for details. */}
          {parsedItems.length > 0 && (
            <div className="space-y-2.5 rounded-xl border border-border/70 bg-background p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {showAllItems && expandableItems
                    ? `All inspection items (${parsedItems.length})`
                    : defects.length > 0
                      ? `Defect highlights (${defects.length})`
                      : `Inspection summary (${parsedItems.length} checks)`}
                </h4>
                {expandableItems && parsedItems.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setShowAllItems((prev) => !prev)}
                  >
                    {showAllItems ? "Show summary" : "View all items"}
                  </Button>
                )}
              </div>

              <div className="divide-y divide-border/60 rounded-lg border border-border/60">
                {visibleItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col gap-1.5 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium">{item.label}</p>
                      {item.note && (
                        <p className="text-xs text-muted-foreground">
                          Note: {item.note}
                        </p>
                      )}
                    </div>
                    <StatusPill status={item.status} />
                  </div>
                ))}
              </div>
              {!showAllItems && hiddenItemCount > 0 && linkRegistration && (
                <Link
                  to={`/checklists/${encodeURIComponent(record.$id)}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                >
                  View {hiddenItemCount} more check{hiddenItemCount === 1 ? "" : "s"} in details
                  <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          )}

          {/* Handover Checks & Reporting Metadata */}
          <div className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-muted-foreground">
                Handover:
              </span>
              {record.handoverChecks && record.handoverChecks.length > 0 ? (
                record.handoverChecks.map((check) => (
                  <span
                    key={check}
                    className="rounded-md border bg-background px-2 py-0.5 font-medium"
                  >
                    {formatHandoverCheck(check)}
                  </span>
                ))
              ) : (
                <span className="text-muted-foreground">None ticked</span>
              )}
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
              {record.defectReportedTo && (
                <span>
                  Reported to:{" "}
                  <strong className="text-foreground">
                    {record.defectReportedTo}
                  </strong>
                </span>
              )}
              {record.timePhotoRef && (
                <span>
                  Ref:{" "}
                  <strong className="text-foreground">
                    {record.timePhotoRef}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Signatures Footer */}
          <div className="grid grid-cols-1 gap-2 border-t pt-3 text-xs text-muted-foreground sm:grid-cols-2">
            <div>
              Driver signature:{" "}
              <span className="font-medium text-foreground">
                {record.driverSignature || "—"}
              </span>
            </div>
            <div className="sm:text-right">
              Manager / coordinator:{" "}
              <span className="font-medium text-foreground">
                {record.managerCoordinator || "—"}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Lightbox Modal for Full-Size Photo Inspection */}
      {activePhoto && activePhotoIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${record.registration} photo ${activePhotoIndex + 1} of ${photos.length}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6"
          onClick={() => setActivePhotoIndex(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-neutral-950 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="text-sm font-medium">
                {record.registration} — Photo {activePhotoIndex + 1} of{" "}
                {photos.length}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activePhoto.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setActivePhotoIndex(null)}
                  aria-label="Close photo preview"
                  className="rounded-md bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center overflow-auto p-3 sm:p-5">
              <img
                src={activePhoto.url}
                alt={`${record.registration} full preview ${activePhotoIndex + 1}`}
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            </div>

            {photos.length > 1 && (
              <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5 text-xs">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setActivePhotoIndex(
                      (activePhotoIndex - 1 + photos.length) % photos.length
                    )
                  }
                >
                  Previous
                </Button>
                <span className="text-white/70">
                  {record.date} · {record.inspectionTime}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setActivePhotoIndex((activePhotoIndex + 1) % photos.length)
                  }
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}