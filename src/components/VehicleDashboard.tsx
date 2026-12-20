import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { vehicleService, type VehicleWithUrls } from '../services/vehicleService';
import type { Vehicle } from '@/lib/types/models';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

const getFileKey = (f: File) => `${f.name}-${f.size}-${f.lastModified}`;

export const VehicleDashboard: React.FC = () => {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const [vehicles, setVehicles] = useState<VehicleWithUrls[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  const [model, setModel] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [itemsInput, setItemsInput] = useState('');
  const [comments, setComments] = useState('');
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{ title: string; url: string } | null>(null);

  const draftPreviews = useMemo(
    () =>
      imageFiles.map((file) => ({
        key: getFileKey(file),
        file,
        url: URL.createObjectURL(file),
      })),
    [imageFiles]
  );

  useEffect(() => {
    return () => {
      draftPreviews.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, [draftPreviews]);

  const userId = user?.$id;

  const loadVehicles = useCallback(async () => {
    if (!userId) return;
    setLoadingVehicles(true);
    setError(null);
    try {
      const data = await vehicleService.getUserVehicle(userId);
      setVehicles(data);
      if (data.length === 0) setShowAddForm(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vehicles');
    } finally {
      setLoadingVehicles(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  const totalPhotos = useMemo(
    () => vehicles.reduce((sum, v) => sum + (v.images?.length ?? 0), 0),
    [vehicles]
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    setImageFiles((prev) => {
      const existingKeys = new Set(prev.map(getFileKey));
      const deduped = picked.filter((f) => !existingKeys.has(getFileKey(f)));
      return [...prev, ...deduped];
    });
    setFileInputKey((k) => k + 1);
  };

  const handleRemoveDraftFile = (targetKey: string) => {
    setImageFiles((prev) => prev.filter((f) => getFileKey(f) !== targetKey));
  };

  const resetForm = () => {
    setModel('');
    setRegNumber('');
    setItemsInput('');
    setComments('');
    setImageFiles([]);
    setFileInputKey((k) => k + 1);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSubmitting(true);
    setError(null);

    const parsedItems = Array.from(
      new Set(
        itemsInput
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      )
    );

    try {
      const created = await vehicleService.createVehicle(userId, {
        model: model.trim() || undefined,
        regNumber: regNumber.trim().toUpperCase(),
        items: parsedItems,
        comments: comments.trim() || undefined,
        images: imageFiles,
      });
      setVehicles((prev) => [created, ...prev]);
      resetForm();
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create vehicle');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddImagesToVehicle = async (vehicle: Vehicle, files: File[]) => {
    if (files.length === 0) return;
    setBusyKey(`add-${vehicle.$id}`);
    setError(null);
    try {
      const updated = await vehicleService.addImages(vehicle, files);
      setVehicles((prev) =>
        prev.map((v) => (v.$id === vehicle.$id ? updated : v))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload photos');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemoveImage = async (vehicle: Vehicle, fileId: string) => {
    setBusyKey(`img-${vehicle.$id}-${fileId}`);
    setError(null);
    try {
      const updated = await vehicleService.removeImage(vehicle, fileId);
      setBrokenImages((prev) => {
        const next = { ...prev };
        delete next[fileId];
        return next;
      });
      setVehicles((prev) =>
        prev.map((v) => (v.$id === vehicle.$id ? updated : v))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove photo');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteVehicle = async (vehicle: Vehicle) => {
    setBusyKey(`del-${vehicle.$id}`);
    setError(null);
    try {
      await vehicleService.deleteVehicle(vehicle);
      setVehicles((prev) => prev.filter((v) => v.$id !== vehicle.$id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete vehicle');
    } finally {
      setBusyKey(null);
    }
  };

  const displayName = profile
    ? `${profile.name} ${profile.surname}`.trim()
    : user?.name ?? 'Driver';

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/70">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight sm:text-xl">
                {displayName}
              </h1>
              {profile?.role && (
                <Badge variant="secondary" className="hidden capitalize sm:inline-flex">
                  {profile.role}
                </Badge>
              )}
            </div>
            <p className="truncate text-xs text-muted-foreground sm:text-sm">
              {profile?.email ?? user?.email}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {profile?.role === 'admin' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate('/admin')}
              >
                Admin
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => setShowAddForm((prev) => !prev)}
            >
              {showAddForm ? 'Close' : '+ Add vehicle'}
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Error Banner */}
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Something went wrong</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3 sm:max-w-md sm:gap-4">
          <div className="rounded-lg border bg-card px-4 py-3 shadow-xs">
            <p className="text-xs font-medium text-muted-foreground">Vehicles</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              {loadingVehicles ? '—' : vehicles.length}
            </p>
          </div>
          <div className="rounded-lg border bg-card px-4 py-3 shadow-xs">
            <p className="text-xs font-medium text-muted-foreground">Total photos</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              {loadingVehicles ? '—' : totalPhotos}
            </p>
          </div>
        </div>

        {/* Collapsible Add Vehicle Card */}
        {showAddForm && (
          <Card className="border-primary/20 shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Add a vehicle</CardTitle>
              <CardDescription>
                Enter registration details, inspection items, comments, and photos.
              </CardDescription>
            </CardHeader>

            <form onSubmit={handleAddVehicle}>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="v-reg">Registration number</Label>
                    <Input
                      id="v-reg"
                      placeholder="CA 123-456"
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="v-model">
                      Model <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="v-model"
                      placeholder="Toyota Corolla"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="v-items">
                      Items <span className="text-muted-foreground">(comma-separated)</span>
                    </Label>
                    <Input
                      id="v-items"
                      placeholder="Jack, Spare tire, First-aid kit"
                      value={itemsInput}
                      onChange={(e) => setItemsInput(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="v-comments">
                      Comments <span className="text-muted-foreground">(optional)</span>
                    </Label>
                    <Input
                      id="v-comments"
                      placeholder="Minor scratch on rear bumper"
                      value={comments}
                      onChange={(e) => setComments(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="v-photos">Photos</Label>
                  <label
                    htmlFor="v-photos"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-muted/50"
                  >
                    <span className="text-sm font-medium">
                      Click to upload photos
                    </span>
                    <span className="mt-1 text-xs text-muted-foreground">
                      Select one or more images
                    </span>
                    <input
                      key={fileInputKey}
                      id="v-photos"
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFilesSelected}
                      className="sr-only"
                    />
                  </label>

                  {draftPreviews.length > 0 && (
                    <div className="grid grid-cols-4 gap-2 pt-2 sm:grid-cols-6 md:grid-cols-8">
                      {draftPreviews.map(({ key, file, url }) => (
                        <div
                          key={key}
                          className="group relative aspect-square overflow-hidden rounded-md border bg-background"
                        >
                          <img
                            src={url}
                            alt={file.name}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveDraftFile(key)}
                            aria-label={`Remove ${file.name}`}
                            className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-xs text-white transition-opacity hover:bg-black"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>

              <Separator />

              <CardFooter className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full sm:w-auto"
                  disabled={submitting}
                  onClick={() => {
                    resetForm();
                    setShowAddForm(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="w-full sm:w-auto"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Uploading & saving...'
                    : `Save vehicle${imageFiles.length ? ` (${imageFiles.length})` : ''}`}
                </Button>
              </CardFooter>
            </form>
          </Card>
        )}

        {/* Vehicle Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Your vehicles
            </h2>
            {vehicles.length > 0 && (
              <span className="text-xs text-muted-foreground">
                {vehicles.length} {vehicles.length === 1 ? 'entry' : 'entries'}
              </span>
            )}
          </div>

          {loadingVehicles ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Card key={n} className="overflow-hidden">
                  <CardHeader className="space-y-2 pb-3">
                    <div className="h-5 w-28 animate-pulse rounded bg-muted" />
                    <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="h-28 w-full animate-pulse rounded-md bg-muted" />
                    <div className="flex gap-2">
                      <div className="h-5 w-16 animate-pulse rounded-full bg-muted" />
                      <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <p className="text-sm font-medium">No vehicles yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add your first vehicle to start tracking details and photos.
                </p>
                {!showAddForm && (
                  <Button
                    size="sm"
                    className="mt-4"
                    onClick={() => setShowAddForm(true)}
                  >
                    + Add vehicle
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {vehicles.map((v) => {
                const fileIds = v.images ?? [];
                const urls = v.imageUrls ?? [];
                const isRowBusy =
                  busyKey === `del-${v.$id}` || busyKey === `add-${v.$id}`;
                const title = v.model ? `${v.regNumber} · ${v.model}` : v.regNumber;

                return (
                  <Card
                    key={v.$id}
                    className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">
                            {v.regNumber}
                          </CardTitle>
                          {v.model && (
                            <CardDescription className="truncate">
                              {v.model}
                            </CardDescription>
                          )}
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          {fileIds.length} {fileIds.length === 1 ? 'photo' : 'photos'}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="flex-1 space-y-3">
                      {fileIds.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {fileIds.map((fileId, idx) => {
                            const url = urls[idx] ?? vehicleService.getFileUrl(fileId);
                            const imgBusy = busyKey === `img-${v.$id}-${fileId}`;
                            const isBroken = Boolean(brokenImages[fileId]);

                            return (
                              <div
                                key={fileId}
                                className="group relative aspect-[4/3] overflow-hidden rounded-md border bg-muted"
                              >
                                {isBroken ? (
                                  <div className="flex h-full w-full items-center justify-center p-1 text-center text-[10px] text-muted-foreground">
                                    Unavailable
                                  </div>
                                ) : (
                                  <img
                                    src={url}
                                    alt={`${title} photo ${idx + 1}`}
                                    className="h-full w-full cursor-pointer object-cover transition-transform duration-200 group-hover:scale-105"
                                    onError={() =>
                                      setBrokenImages((prev) => ({
                                        ...prev,
                                        [fileId]: true,
                                      }))
                                    }
                                    onClick={() =>
                                      setLightbox({
                                        title: `${title} — Photo ${idx + 1}`,
                                        url,
                                      })
                                    }
                                  />
                                )}
                                {/* <button
                                  type="button"
                                  disabled={imgBusy || isRowBusy}
                                  onClick={() => handleRemoveImage(v, fileId)}
                                  aria-label="Remove image"
                                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-xs text-white transition-opacity hover:bg-black disabled:opacity-50"
                                >
                                  {imgBusy ? '…' : '×'}
                                </button> */}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex h-24 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                          No photos uploaded
                        </div>
                      )}

                      {v.items?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {v.items.map((item, idx) => (
                            <Badge key={`${item}-${idx}`} variant="secondary">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      )}

                      {v.comments && (
                        <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                          {v.comments}
                        </p>
                      )}
                    </CardContent>

                    <CardFooter className="flex items-center justify-between gap-2 border-t bg-muted/20 px-4 py-3">
                      <label
                        className={
                          isRowBusy
                            ? 'pointer-events-none opacity-50'
                            : 'cursor-pointer'
                        }
                      >
                        <span className="inline-flex h-8 items-center justify-center rounded-md border border-input bg-background px-3 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground">
                          {busyKey === `add-${v.$id}` ? 'Uploading...' : '+ Add photos'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={isRowBusy}
                          className="sr-only"
                          onChange={(e) => {
                            const files = Array.from(e.target.files ?? []);
                            e.target.value = '';
                            void handleAddImagesToVehicle(v, files);
                          }}
                        />
                      </label>

                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={isRowBusy}
                        onClick={() => handleDeleteVehicle(v)}
                      >
                        {busyKey === `del-${v.$id}` ? 'Deleting...' : 'Delete'}
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Image Lightbox */}
      {/* Image Lightbox */}
      <Dialog
        open={Boolean(lightbox)}
        onOpenChange={(open) => !open && setLightbox(null)}
      >
        <DialogContent className="flex h-[92dvh] w-[96vw] max-w-[96vw] flex-col gap-3 overflow-hidden p-3 sm:h-[90dvh] sm:w-[92vw] sm:max-w-6xl sm:p-6">
          <DialogHeader className="shrink-0">
            <DialogTitle className="truncate pr-8 text-base sm:text-lg">
              {lightbox?.title}
            </DialogTitle>
          </DialogHeader>
          {lightbox && (
            <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-lg bg-muted/40 p-1 sm:p-2">
              <img
                src={lightbox.url}
                alt={lightbox.title}
                className="h-full w-full rounded-md object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};