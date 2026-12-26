import {
  ArrowLeft,
  ClipboardCheck,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { ChecklistRecordCard } from "@/components/ChecklistRecordCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { useVehicleChecklistQuery } from "@/hooks/use-vehicle-checklists";

export function ChecklistDetailPage() {
  const { checklistId } = useParams<{ checklistId: string }>();
  const { user } = useAuth();
  const { data: record, isLoading, isError, error, refetch, isFetching } =
    useVehicleChecklistQuery(checklistId);

  return (
    <div className="min-h-screen bg-gradient-to-b from-muted/40 via-background to-background">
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
          <Card className="border-destructive/30 bg-destructive/[0.03]">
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
          <ChecklistRecordCard
            key={record.$id}
            record={record}
            currentUserId={user?.$id}
            showAllItemsByDefault
            linkRegistration={false}
          />
        )}
      </main>
    </div>
  );
}