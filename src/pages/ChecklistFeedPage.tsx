// "ChecklistFeedPage.tsx"

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  User,
  X,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { APPWRITE_CONFIG } from "@/lib/appwrite";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChecklistRecordCard } from "@/components/ChecklistRecordCard";
import { VehicleChecklistForm } from "@/components/VehicleChecklistForm";
import {
  useDeleteVehicleChecklistMutation,
  useVehicleChecklistsQuery,
} from "@/hooks/use-vehicle-checklists";
import {
  parseInspectionItems,
  type AppwriteChecklistRow,
} from "@/lib/types/checklist-record";
import type {
  InspectionStatus,
  VehicleChecklistValues,
} from "@/lib/schemas/vehicle-checklist-schema";
import {
  CHECKLIST_EDIT_WINDOW_MS,
  isWithinChecklistEditWindow,
} from "@/services/checklist-service";
import { ProfilePage } from "./ProfilePage";

type ChecklistItemKey = keyof VehicleChecklistValues["items"];

const VALID_STATUSES = new Set<InspectionStatus>(["OK", "DEFECT", "NA"]);
const POSTS_PER_PAGE = 5;

function normalizeStatus(status: unknown): InspectionStatus {
  return typeof status === "string" && VALID_STATUSES.has(status as InspectionStatus)
    ? (status as InspectionStatus)
    : "OK";
}

function buildFormValuesFromRecord(
  record: AppwriteChecklistRow
): VehicleChecklistValues {
  const parsed = parseInspectionItems(record.inspectionItems);
  const byKey = new Map<string, { status: InspectionStatus; note: string }>();

  for (const item of parsed) {
    byKey.set(item.key, {
      status: normalizeStatus(item.status),
      note: item.note ?? "",
    });
  }

  const readItem = (key: ChecklistItemKey) =>
    byKey.get(key) ?? { status: "OK" as const, note: "" };

  const handoverSet = new Set(record.handoverChecks ?? []);

  return {
    registration: record.registration ?? "",
    vehicleModel: record.vehicleModel ?? "",
    driver: record.driver ?? "",
    location: record.location ?? "",
    odometerStart: Number.isFinite(record.odometerStart)
      ? record.odometerStart
      : 0,
    fuelStart: record.fuelStart ?? "",
    items: {
      licenceDiscAndOperatingLicence: readItem("licenceDiscAndOperatingLicence"),
      driversLicenceAndPrDP: readItem("driversLicenceAndPrDP"),
      noDashboardWarningLights: readItem("noDashboardWarningLights"),
      lightsWorking: readItem("lightsWorking"),
      tyresSafe: readItem("tyresSafe"),
      wipersAndWasherFluid: readItem("wipersAndWasherFluid"),
      hooterWorking: readItem("hooterWorking"),
      brakesSteeringHandbrake: readItem("brakesSteeringHandbrake"),
      airConditioning: readItem("airConditioning"),
      doorsBootLocks: readItem("doorsBootLocks"),
      washedAndPresentationReady: readItem("washedAndPresentationReady"),
      guestAmenitiesStocked: readItem("guestAmenitiesStocked"),
      firstAidKit: readItem("firstAidKit"),
      fireExtinguisher: readItem("fireExtinguisher"),
      warningTriangleAndVest: readItem("warningTriangleAndVest"),
      jackWheelBraceSpare: readItem("jackWheelBraceSpare"),
    },
    odometerEnd: record.odometerEnd ?? "",
    fuelChargeEnd: record.fuelChargeEnd ?? "",
    handoverChecks: {
      refuelledOrCharged: handoverSet.has("refuelledOrCharged"),
      cleaned: handoverSet.has("cleaned"),
      lostPropertyChecked: handoverSet.has("lostPropertyChecked"),
    },
    newDamage: record.newDamage === "YES" ? "YES" : "NO",
    defectReportedTo: record.defectReportedTo ?? "",
    timePhotoRef: record.timePhotoRef ?? "",
    driverSignature: record.driverSignature ?? "",
    managerCoordinator: record.managerCoordinator ?? "",
    images: [],
  };
}

function hasRecordAlert(record: AppwriteChecklistRow): boolean {
  if (record.newDamage === "YES") return true;
  return parseInspectionItems(record.inspectionItems).some(
    (item) => item.status === "DEFECT"
  );
}

export function ChecklistFeed() {
  const { user, profile } = useAuth();
  const [view, setView] = useState<"feed" | "create" | "profile">("feed");
  const [editingRecord, setEditingRecord] =
    useState<AppwriteChecklistRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const { data, isLoading, isError, error, refetch, isFetching } =
    useVehicleChecklistsQuery(25);

  const deleteMutation = useDeleteVehicleChecklistMutation(user?.$id);

  const editingDefaultValues = useMemo(
    () => (editingRecord ? buildFormValuesFromRecord(editingRecord) : null),
    [editingRecord]
  );

  const rows: AppwriteChecklistRow[] = data ?? [];

  const filteredRows = useMemo(() => {
    const term = searchText.trim().toLocaleLowerCase();
    if (!term) return rows;

    return rows.filter((record) =>
      [
        record.registration,
        record.vehicleModel,
        record.driver,
        record.location,
        record.date,
        record.inspectionTime,
      ]
        .some((value) => String(value ?? "").toLocaleLowerCase().includes(term))
    );
  }, [rows, searchText]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / POSTS_PER_PAGE));
  const activePage = Math.min(currentPage, totalPages);
  const visibleRows = filteredRows.slice(
    (activePage - 1) * POSTS_PER_PAGE,
    activePage * POSTS_PER_PAGE
  );

  const stats = useMemo(() => {
    const now = Date.now();
    let alerts = 0;
    let editableMine = 0;

    for (const record of rows) {
      if (hasRecordAlert(record)) alerts += 1;
      if (
        user?.$id &&
        record.submittedByUserId === user.$id &&
        isWithinChecklistEditWindow(record, now)
      ) {
        editableMine += 1;
      }
    }

    return {
      total: rows.length,
      cleared: rows.length - alerts,
      alerts,
      editableMine,
    };
  }, [rows, user?.$id]);

  useEffect(() => {
    if (!editingRecord) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setEditingRecord(null);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [editingRecord]);

  const assertCanModify = (
    record: AppwriteChecklistRow,
    action: "edit" | "delete"
  ): boolean => {
    if (!user?.$id || record.submittedByUserId !== user.$id) {
      setActionError(`Only the owner can ${action} this checklist.`);
      return false;
    }
    if (!isWithinChecklistEditWindow(record)) {
      setActionError(
        `Checklists can only be ${action === "edit" ? "edited" : "deleted"} within ${CHECKLIST_EDIT_WINDOW_MS / 60_000} minutes of submission.`
      );
      return false;
    }
    return true;
  };

  const handleEdit = (record: AppwriteChecklistRow) => {
    setActionError(null);
    if (!assertCanModify(record, "edit")) return;
    setEditingRecord(record);
  };

  const handleDelete = (record: AppwriteChecklistRow) => {
    setActionError(null);
    if (!assertCanModify(record, "delete")) return;

    const confirmed = window.confirm(
      `Delete checklist for ${record.registration}? This will also remove its photos from storage.`
    );
    if (!confirmed) return;

    deleteMutation.mutate(record, {
      onError: (err) => {
        setActionError(
          err instanceof Error ? err.message : "Failed to delete checklist."
        );
      },
    });
  };

  const displayName =
    [profile?.name, profile?.surname].filter(Boolean).join(" ") ||
    user?.name ||
    user?.email ||
    "Driver";

  return (
    <div className="min-h-screen bg-linear-to-b from-muted/35 via-background to-background">
      {/* Sticky Top Shell */}
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {view !== "feed" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setView("feed")}
                className="gap-1.5 rounded-full"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <ClipboardCheck className="h-4 w-4" />
              </div>
            )}

            <div>
              <h1 className="text-base font-bold tracking-tight sm:text-lg">
                {view === "feed"
                  ? "Vehicle Checklists"
                  : view === "create"
                    ? "New Inspection"
                    : "Account Profile"}
              </h1>
              <p className="text-xs text-muted-foreground">
                Signed in as <span className="font-medium text-foreground">{displayName}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {view === "feed" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                disabled={isFetching || deleteMutation.isPending}
                className="gap-1.5 rounded-full"
              >
                {isFetching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Refresh</span>
              </Button>
            )}

            <Button
              type="button"
              variant={view === "profile" ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setActionError(null);
                setView(view === "profile" ? "feed" : "profile");
              }}
              className="gap-1.5 rounded-full"
            >
              <User className="h-4 w-4" />
              Profile
            </Button>

            <Button
              type="button"
              variant={view === "create" ? "secondary" : "default"}
              size="sm"
              onClick={() => {
                setActionError(null);
                setView(view === "create" ? "feed" : "create");
              }}
              className="gap-1.5 rounded-full shadow-sm"
            >
              <Plus className="h-4 w-4" />
              New Checklist
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive shadow-sm"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
              className="rounded-md p-1 transition hover:bg-destructive/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {view === "create" && (
          <VehicleChecklistForm
            mode="create"
            onCompleted={() => setView("feed")}
          />
        )}

        {view === "profile" && <ProfilePage />}

        {view === "feed" && (
          <>
            {/* Overview Stats Strip */}
            {!isLoading && !isError && (
              <section
                aria-label="Checklist summary"
                className="grid grid-cols-2 gap-3 sm:grid-cols-4"
              >
                <Card className="border-border/70 shadow-xs">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Recent Logs
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">
                        {stats.total}
                      </p>
                    </div>
                    <div className="rounded-lg bg-muted p-2 text-muted-foreground">
                      <ClipboardCheck className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-xs">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Cleared
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {stats.cleared}
                      </p>
                    </div>
                    <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-xs">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Alerts
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">
                        {stats.alerts}
                      </p>
                    </div>
                    <div className="rounded-lg bg-destructive/10 p-2 text-destructive">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/70 shadow-xs">
                  <CardContent className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">
                        Editable (10m)
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {stats.editableMine}
                      </p>
                    </div>
                    <div className="rounded-lg bg-amber-500/10 p-2 text-amber-600 dark:text-amber-400">
                      <Clock className="h-4 w-4" />
                    </div>
                  </CardContent>
                </Card>
              </section>
            )}

            {isLoading && (
              <div className="space-y-4">
                <div className="h-60 animate-pulse rounded-2xl border bg-muted/40" />
                <div className="h-60 animate-pulse rounded-2xl border bg-muted/40" />
              </div>
            )}

            {isError && (
              <Card className="border-destructive/40 bg-destructive/5">
                <CardContent className="flex flex-col items-start justify-between gap-3 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-destructive">
                      Unable to load vehicle checklists
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {error instanceof Error
                        ? error.message
                        : "Check your connection and try again."}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void refetch()}
                  >
                    Retry
                  </Button>
                </CardContent>
              </Card>
            )}

            {!isLoading && !isError && rows.length > 0 && (
              <section aria-label="Search checklists" className="space-y-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={searchText}
                    onChange={(event) => {
                      setSearchText(event.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Search by registration, vehicle, driver, location, or date..."
                    aria-label="Search checklists"
                    className="h-11 rounded-xl pl-9"
                  />
                </div>

                {visibleRows.length > 0 ? (
                  <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {visibleRows.map((record) => {
                      const isRowDeleting =
                        deleteMutation.isPending &&
                        deleteMutation.variables?.$id === record.$id;

                      return (
                        <ChecklistRecordCard
                          key={record.$id}
                          record={record}
                          bucketId={APPWRITE_CONFIG.photosBucketId}
                          currentUserId={user?.$id}
                          isDeleting={isRowDeleting}
                          compact
                          onEdit={handleEdit}
                          onDelete={handleDelete}
                        />
                      );
                    })}
                  </div>
                ) : (
                  <Card className="border-dashed bg-card/60">
                    <CardContent className="py-10 text-center">
                      <p className="font-medium">No matching checklists</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Try a different registration, vehicle, driver, location,
                        or date.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {filteredRows.length > POSTS_PER_PAGE && (
                  <nav
                    aria-label="Checklist pages"
                    className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
                  >
                    <p
                      className="text-sm text-muted-foreground"
                      aria-live="polite"
                    >
                      Showing {(activePage - 1) * POSTS_PER_PAGE + 1}–
                      {Math.min(activePage * POSTS_PER_PAGE, filteredRows.length)}{" "}
                      of {filteredRows.length}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={activePage === 1}
                        onClick={() => setCurrentPage(activePage - 1)}
                      >
                        Previous
                      </Button>
                      <span className="min-w-20 text-center text-sm tabular-nums">
                        Page {activePage} of {totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={activePage === totalPages}
                        onClick={() => setCurrentPage(activePage + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </nav>
                )}
              </section>
            )}

            {!isLoading && !isError && rows.length === 0 && (
              <Card className="border-dashed bg-card/60">
                <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <div className="rounded-2xl bg-muted p-3.5 text-muted-foreground">
                    <ClipboardCheck className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold">
                      No vehicle checklists yet
                    </h2>
                    <p className="max-w-sm text-sm text-muted-foreground">
                      Submit your first pre-trip or handover inspection with
                      photos and defect notes.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setView("create")}
                    className="mt-1 gap-1.5 rounded-full"
                  >
                    <Plus className="h-4 w-4" />
                    Create First Checklist
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </main>

      {/* Edit Modal */}
      {editingRecord && editingDefaultValues && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit checklist for ${editingRecord.registration}`}
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-xs sm:p-6"
          onClick={() => setEditingRecord(null)}
        >
          <div
            className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl border bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/95 px-4 py-3.5 backdrop-blur-xs sm:px-6">
              <div>
                <h3 className="text-base font-semibold">
                  Edit Checklist — {editingRecord.registration}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Uploading new photos will replace existing photos in storage.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingRecord(null)}
                aria-label="Close editor"
                className="rounded-full"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="max-h-[82vh] overflow-y-auto">
              <VehicleChecklistForm
                mode="edit"
                editingRecord={editingRecord}
                initialValues={editingDefaultValues}
                onCompleted={() => setEditingRecord(null)}
                onCancel={() => setEditingRecord(null)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const ChecklistFeedPage = ChecklistFeed;