import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

import { ChecklistRecordCard } from "@/components/ChecklistRecordCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useUserPostsQuery } from "@/hooks/use-admin-users";
import { parseInspectionItems, type AppwriteChecklistRow } from "@/lib/types/checklist-record";

const PAGE_SIZE = 6;

function hasAlert(record: AppwriteChecklistRow): boolean {
  return record.newDamage === "YES" || parseInspectionItems(record.inspectionItems).some(
    (item) => item.status === "DEFECT"
  );
}

export function MyChecklistsPage() {
  const { user, profile } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data: records = [], isLoading, isError, error, refetch, isFetching } =
    useUserPostsQuery(user?.$id ?? null);

  const filteredRecords = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return records;

    return records.filter((record) =>
      [
        record.registration,
        record.vehicleModel,
        record.driver,
        record.location,
        record.date,
        record.inspectionTime,
        record.$id,
      ].some((value) => String(value ?? "").toLocaleLowerCase().includes(term))
    );
  }, [records, search]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const activePage = Math.min(page, totalPages);
  const visibleRecords = filteredRecords.slice(
    (activePage - 1) * PAGE_SIZE,
    activePage * PAGE_SIZE
  );
  const alertCount = useMemo(() => records.filter(hasAlert).length, [records]);
  const displayName = [profile?.name, profile?.surname].filter(Boolean).join(" ") || user?.name || "there";

  const updateSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-muted/40 via-background to-background">
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-10 pt-5 sm:px-6 sm:pt-8 lg:px-8">
        <section className="relative isolate overflow-hidden rounded-3xl border bg-card shadow-sm">
          <div className="absolute -right-14 -top-20 -z-10 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
          <div className="absolute -bottom-28 right-1/4 -z-10 h-56 w-56 rounded-full bg-sky-500/10 blur-3xl" />
          <div className="flex flex-col gap-6 p-5 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
                <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
                YOUR INSPECTION ARCHIVE
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">My Checklists</h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
                Welcome back, {displayName}. Find and review every vehicle inspection you’ve submitted.
              </p>
            </div>
            <Link
              to="/dashboard"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" />
              New checklist
              <ArrowUpRight className="h-4 w-4 opacity-70" />
            </Link>
          </div>
        </section>

        <section aria-label="Checklist summary" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card className="border-border/70 shadow-xs">
            <CardContent className="flex items-center justify-between p-4 sm:p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total submitted</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{isLoading ? "—" : records.length}</p>
              </div>
              <span className="rounded-xl bg-primary/10 p-2.5 text-primary"><ClipboardCheck className="h-5 w-5" /></span>
            </CardContent>
          </Card>
          <Card className="border-border/70 shadow-xs">
            <CardContent className="flex items-center justify-between p-4 sm:p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Clear inspections</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {isLoading ? "—" : records.length - alertCount}
                </p>
              </div>
              <span className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-600 dark:text-emerald-400"><CheckCircle2 className="h-5 w-5" /></span>
            </CardContent>
          </Card>
          <Card className="border-border/70 shadow-xs">
            <CardContent className="flex items-center justify-between p-4 sm:p-5">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Needs attention</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">{isLoading ? "—" : alertCount}</p>
              </div>
              <span className="rounded-xl bg-destructive/10 p-2.5 text-destructive"><AlertTriangle className="h-5 w-5" /></span>
            </CardContent>
          </Card>
        </section>

        <section aria-label="Your checklists" className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border bg-card p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(event) => updateSearch(event.target.value)}
                placeholder="Search registration, vehicle, driver..."
                aria-label="Search your checklists"
                className="h-10 rounded-xl bg-background pl-9 pr-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => updateSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <p className="px-1 text-xs text-muted-foreground sm:text-right">
              {isLoading ? "Loading your archive…" : `${filteredRecords.length} ${filteredRecords.length === 1 ? "checklist" : "checklists"}${search ? " found" : " in your archive"}`}
            </p>
          </div>

          {isLoading && (
            <div className="space-y-4" aria-label="Loading checklists" role="status">
              {[0, 1, 2].map((item) => (
                <div key={item} className="h-64 animate-pulse rounded-2xl border bg-card/70" />
              ))}
            </div>
          )}

          {isError && (
            <Card className="border-destructive/30 bg-destructive/[0.03]">
              <CardContent className="flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <h2 className="font-semibold">We couldn’t load your checklists</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{error instanceof Error ? error.message : "Check your connection and try again."}</p>
                </div>
                <Button type="button" variant="outline" onClick={() => void refetch()} disabled={isFetching}>
                  {isFetching ? "Loading…" : "Try again"}
                </Button>
              </CardContent>
            </Card>
          )}

          {!isLoading && !isError && visibleRecords.length > 0 && (
            <div className="space-y-4">
              {visibleRecords.map((record) => (
                <ChecklistRecordCard key={record.$id} record={record} currentUserId={user?.$id} />
              ))}
            </div>
          )}

          {!isLoading && !isError && filteredRecords.length === 0 && (
            <Card className="overflow-hidden border-dashed shadow-xs">
              <CardContent className="flex flex-col items-center px-5 py-12 text-center sm:py-16">
                <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  {search ? <Search className="h-6 w-6" /> : <ClipboardCheck className="h-6 w-6" />}
                </span>
                <h2 className="text-lg font-semibold">{search ? "No matching checklists" : "Your archive is ready"}</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                  {search
                    ? "Try a different registration, vehicle model, driver, or location."
                    : "Once you submit a vehicle inspection, it will appear here for quick reference."}
                </p>
                {search ? (
                  <Button type="button" variant="outline" className="mt-5" onClick={() => updateSearch("")}>Clear search</Button>
                ) : (
                  <Link to="/dashboard" className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/85">
                    <Plus className="h-4 w-4" /> Create your first checklist
                  </Link>
                )}
              </CardContent>
            </Card>
          )}

          {!isLoading && !isError && filteredRecords.length > 0 && (
            <div className="flex flex-col gap-3 rounded-2xl border bg-card px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Showing <span className="font-medium text-foreground">{(activePage - 1) * PAGE_SIZE + 1}–{Math.min(activePage * PAGE_SIZE, filteredRecords.length)}</span> of <span className="font-medium text-foreground">{filteredRecords.length}</span>
              </p>
              <nav aria-label="Checklist pages" className="flex items-center justify-between gap-2 sm:justify-end">
                <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={activePage <= 1}>
                  <ChevronLeft className="h-4 w-4" /><span className="hidden sm:inline">Previous</span>
                </Button>
                <span className="min-w-20 text-center text-xs font-medium tabular-nums text-muted-foreground">Page {activePage} of {totalPages}</span>
                <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={activePage >= totalPages}>
                  <span className="hidden sm:inline">Next</span><ChevronRight className="h-4 w-4" />
                </Button>
              </nav>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}