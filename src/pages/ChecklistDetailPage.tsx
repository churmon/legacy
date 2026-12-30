import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ClipboardCheck,
  LoaderCircle,
  RefreshCw,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { ChecklistRecordCard } from "@/components/ChecklistRecordCard";
import { VehicleChecklistForm } from "@/components/VehicleChecklistForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import {
  useDeleteVehicleChecklistMutation,
  useVehicleChecklistQuery,
} from "@/hooks/use-vehicle-checklists";
import { APPWRITE_CONFIG } from "@/lib/appwrite";
import { buildFormValuesFromRecord } from "@/lib/checklist-form";
import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
import { isWithinChecklistEditWindow } from "@/services/checklist-service";

export function ChecklistDetailPage() {
  const { checklistId } = useParams<{ checklistId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: record, isLoading, isError, error, refetch, isFetching } =
    useVehicleChecklistQuery(checklistId);
  const [editingRecord, setEditingRecord] =
    useState<AppwriteChecklistRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const deleteMutation = useDeleteVehicleChecklistMutation(user?.$id);
  const editingDefaultValues = useMemo(
    () => (editingRecord ? buildFormValuesFromRecord(editingRecord) : null),
    [editingRecord]
  );

  useEffect(() => {
    if (!editingRecord) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditingRecord(null);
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
    target: AppwriteChecklistRow,
    action: "edit" | "delete"
  ) => {
    if (!user?.$id || target.submittedByUserId !== user.$id) {
      setActionError(`Only the owner can ${action} this checklist.`);
      return false;
    }
    if (!isWithinChecklistEditWindow(target)) {
      setActionError(
        `The ${action} window has expired. Checklists can only be ${action === "edit" ? "edited" : "deleted"} within 10 minutes of submission.`
      );
      return false;
    }
    return true;
  };

  const handleEdit = (target: AppwriteChecklistRow) => {
    setActionError(null);
    if (assertCanModify(target, "edit")) setEditingRecord(target);
  };

  const handleDelete = (target: AppwriteChecklistRow) => {
    setActionError(null);
    if (!assertCanModify(target, "delete")) return;

    if (!window.confirm(`Delete checklist for ${target.registration} and its photos?`)) {
      return;
    }

    deleteMutation.mutate(target, {
      onSuccess: () => navigate("/my-checklists", { replace: true }),
      onError: (mutationError) => {
        setActionError(
          mutationError instanceof Error
            ? mutationError.message
            : "Failed to delete checklist."
        );
      },
    });
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-muted/40 via-background to-background">
      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-10 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <Link
          to="/my-checklists"
          className="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Checklists
        </Link>

        <section className="relative isolate overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="absolute -right-12 -top-20 -z-10 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="flex items-center gap-4 p-5 sm:p-8">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary sm:h-14 sm:w-14">
              <ClipboardCheck className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Inspection record</p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {record ? record.registration : "Checklist details"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {record
                  ? `${record.vehicleModel} · ${record.date} · ${record.inspectionTime}`
                  : "Full vehicle inspection and handover information"}
              </p>
            </div>
          </div>
        </section>

        {isLoading && (
          <Card className="overflow-hidden border-border/70">
            <div className="h-1.5 animate-pulse bg-primary/30" />
            <CardContent className="space-y-5 p-5 sm:p-7" role="status" aria-label="Loading checklist details">
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Loading inspection record…
              </div>
              <div className="h-20 animate-pulse rounded-xl bg-muted/60" />
              <div className="h-40 animate-pulse rounded-xl bg-muted/60" />
            </CardContent>
          </Card>
        )}

        {isError && (
          <Card className="border-destructive/30 bg-destructive/3">
            <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <h2 className="font-semibold">This checklist couldn’t be opened</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {error instanceof Error ? error.message : "The record may have been removed or is temporarily unavailable."}
                </p>
              </div>
              <Button type="button" variant="outline" onClick={() => void refetch()} disabled={isFetching}>
                <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {record && (
          <>
            {actionError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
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
            <ChecklistRecordCard
              key={record.$id}
              record={record}
              bucketId={APPWRITE_CONFIG.photosBucketId}
              currentUserId={user?.$id}
              isDeleting={deleteMutation.isPending}
              onEdit={handleEdit}
              onDelete={handleDelete}
              showAllItemsByDefault
              expandableItems
              showPhotos
              linkRegistration={false}
            />
          </>
        )}
      </main>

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
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/95 px-4 py-3.5 backdrop-blur-xs sm:px-6">
              <div>
                <h2 className="text-base font-semibold">
                  Edit Checklist — {editingRecord.registration}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Editing is allowed only while the submission window is open.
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