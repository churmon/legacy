// "VehicleChecklistForm.tsx"

import React, { useEffect, useState } from "react";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Upload, X, AlertTriangle, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  vehicleChecklistSchema,
  type VehicleChecklistValues,
} from "@/lib/schemas/vehicle-checklist-schema";
import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
import {
  useSubmitVehicleChecklistMutation,
  useUpdateVehicleChecklistMutation,
} from "@/hooks/use-vehicle-checklists";
import { useAuth } from "@/context/AuthContext";

type ItemKey = keyof VehicleChecklistValues["items"];

const CHECKLIST_SECTIONS: {
  title: string;
  rows: { key: ItemKey; label: string }[];
}[] = [
  {
    title: "DOCUMENTS & VEHICLE STATUS",
    rows: [
      {
        key: "licenceDiscAndOperatingLicence",
        label: "Licence disc and operating licence present / valid",
      },
      {
        key: "driversLicenceAndPrDP",
        label: "Driver's licence and PrDP present / valid",
      },
      {
        key: "noDashboardWarningLights",
        label: "No dashboard warning lights after start-up",
      },
    ],
  },
  {
    title: "EXTERIOR & ROADWORTHINESS",
    rows: [
      {
        key: "lightsWorking",
        label: "Headlights, indicators, brake and hazard lights working",
      },
      {
        key: "tyresSafe",
        label: "Tyres have safe tread and no cuts, bulges or visible damage",
      },
      {
        key: "wipersAndWasherFluid",
        label: "Wipers and washer fluid working",
      },
      { key: "hooterWorking", label: "Hooter working" },
      {
        key: "brakesSteeringHandbrake",
        label: "Brakes, steering and handbrake feel normal",
      },
    ],
  },
  {
    title: "INTERIOR & LUXURY PRESENTATION",
    rows: [
      {
        key: "airConditioning",
        label: "Air-conditioning / climate control working",
      },
      {
        key: "doorsBootLocks",
        label: "Doors, sliding doors, boot and locks operate correctly",
      },
      {
        key: "washedAndPresentationReady",
        label: "Interior and exterior washed and presentation-ready",
      },
      {
        key: "guestAmenitiesStocked",
        label:
          "Guest water, tissues, wet wipes, snacks, charging cables and umbrella stocked",
      },
    ],
  },
  {
    title: "SAFETY & EQUIPMENT",
    rows: [
      {
        key: "firstAidKit",
        label: "First-aid kit sealed / stocked and accessible",
      },
      {
        key: "fireExtinguisher",
        label: "Fire extinguisher present, secure and in date",
      },
      {
        key: "warningTriangleAndVest",
        label: "Warning triangle and reflective vest present",
      },
      {
        key: "jackWheelBraceSpare",
        label: "Jack, wheel brace and spare wheel / repair kit present",
      },
    ],
  },
];

const defaultItem = { status: "OK" as const, note: "" };

const CREATE_DEFAULT_VALUES: VehicleChecklistValues = {
  registration: "",
  vehicleModel: "",
  driver: "",
  location: "",
  odometerStart: 0,
  fuelStart: "",
  items: {
    licenceDiscAndOperatingLicence: defaultItem,
    driversLicenceAndPrDP: defaultItem,
    noDashboardWarningLights: defaultItem,
    lightsWorking: defaultItem,
    tyresSafe: defaultItem,
    wipersAndWasherFluid: defaultItem,
    hooterWorking: defaultItem,
    brakesSteeringHandbrake: defaultItem,
    airConditioning: defaultItem,
    doorsBootLocks: defaultItem,
    washedAndPresentationReady: defaultItem,
    guestAmenitiesStocked: defaultItem,
    firstAidKit: defaultItem,
    fireExtinguisher: defaultItem,
    warningTriangleAndVest: defaultItem,
    jackWheelBraceSpare: defaultItem,
  },
  odometerEnd: "",
  fuelChargeEnd: "",
  handoverChecks: {
    refuelledOrCharged: false,
    cleaned: false,
    lostPropertyChecked: false,
  },
  newDamage: "NO",
  defectReportedTo: "",
  timePhotoRef: "",
  driverSignature: "",
  managerCoordinator: "",
  images: [],
};

export interface VehicleChecklistFormProps {
  mode?: "create" | "edit";
  editingRecord?: AppwriteChecklistRow;
  initialValues?: VehicleChecklistValues;
  onCompleted?: () => void;
  onCancel?: () => void;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs font-medium text-destructive">{message}</p>;
}

export function VehicleChecklistForm({
  mode = "create",
  editingRecord,
  initialValues,
  onCompleted,
  onCancel,
}: VehicleChecklistFormProps) {
  const isEditMode = mode === "edit" && Boolean(editingRecord);
  const { user, profile, loading: authLoading } = useAuth();
  const currentUserName =
    [profile?.name, profile?.surname].filter(Boolean).join(" ") ||
    user?.name?.trim() ||
    "";
  const [previews, setPreviews] = useState<string[]>([]);
  const [submittedRowId, setSubmittedRowId] = useState<string | null>(null);

  const activeDefaults = initialValues ?? CREATE_DEFAULT_VALUES;

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    formState: { errors },
  } = useForm<VehicleChecklistValues, unknown, VehicleChecklistValues>({
    resolver: zodResolver(
      vehicleChecklistSchema
    ) as Resolver<VehicleChecklistValues>,
    defaultValues: activeDefaults,
  });

  useEffect(() => {
    reset(initialValues ?? CREATE_DEFAULT_VALUES);
    setPreviews([]);
    setSubmittedRowId(null);
  }, [initialValues, editingRecord?.$id, reset]);

  const watchedImages = watch("images");

  useEffect(() => {
    const urls = watchedImages.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [watchedImages]);

  const handleReset = () => {
    reset(activeDefaults);
    setPreviews([]);
    setSubmittedRowId(null);
  };

  const submitMutation = useSubmitVehicleChecklistMutation({
    userId: user?.$id,
    onSuccess: (result) => {
      setSubmittedRowId(result.rowId);
      handleReset();
      onCompleted?.();
    },
  });

  const updateMutation = useUpdateVehicleChecklistMutation(user?.$id);

  const isPending = submitMutation.isPending || updateMutation.isPending;
  const activeError = isEditMode ? updateMutation.error : submitMutation.error;
  const isError = isEditMode ? updateMutation.isError : submitMutation.isError;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setSubmittedRowId(null);
    const current = getValues("images");
    setValue("images", [...current, ...files], { shouldValidate: true });
    e.target.value = "";
  };

  const removeImage = (index: number) => {
    const current = getValues("images");
    setValue(
      "images",
      current.filter((_, i) => i !== index),
      { shouldValidate: true }
    );
  };

  const onSubmit = (data: VehicleChecklistValues) => {
    setSubmittedRowId(null);
    const values = {
      ...data,
      driver: data.driver?.trim() || currentUserName,
    };

    if (isEditMode && editingRecord) {
      updateMutation.mutate(
        {
          row: editingRecord,
          values,
          // Delete old photos and upload new ones when the user attaches replacements
          replacePhotos: data.images.length > 0,
        },
        {
          onSuccess: (result) => {
            setSubmittedRowId(result.rowId);
            onCompleted?.();
          },
        }
      );
      return;
    }

    submitMutation.mutate(values);
  };

  const imageErrors = errors.images as
    | { message?: string }
    | Array<{ message?: string } | undefined>
    | undefined;
  const imageErrorMessage = Array.isArray(imageErrors)
    ? imageErrors.find((err) => err?.message)?.message
    : imageErrors?.message;

  const existingPhotoCount = editingRecord?.imageIds?.length ?? 0;

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="mx-auto w-full max-w-4xl space-y-4 p-3 pb-10 sm:space-y-6 sm:p-4 md:p-6"
    >
      {/* Header Details */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-lg leading-snug tracking-tight sm:text-2xl">
            {isEditMode
              ? `Update Checklist — ${editingRecord?.registration}`
              : "Legacy Shuttle Services — Daily Vehicle Checklist"}
          </CardTitle>
          <CardDescription className="space-y-2.5 pt-1 text-xs sm:text-sm">
            <span className="block">
              {isEditMode
                ? "Modify inspection details or upload new photos to replace existing storage files."
                : "Complete before the first trip and again at handover. Tick one result per item and record every defect."}
            </span>
            <span className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-destructive">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>STOP:</strong> Do not operate the vehicle if a
                safety-critical defect or new unexplained damage is found.
                Photograph it and notify management before departure.
              </span>
            </span>
          </CardDescription>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-4 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0">
          <div className="space-y-1.5">
            <Label htmlFor="registration">Registration</Label>
            <Input
              id="registration"
              placeholder="e.g. CA 123-456"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("registration")}
            />
            <FieldError message={errors.registration?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vehicleModel">Vehicle / Model</Label>
            <Input
              id="vehicleModel"
              placeholder="e.g. Mercedes V-Class"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("vehicleModel")}
            />
            <FieldError message={errors.vehicleModel?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="driver">
              Driver{" "}
              <span className="text-xs font-normal text-muted-foreground">
                (Optional)
              </span>
            </Label>
            <Input
              id="driver"
              placeholder={currentUserName || "Driver name"}
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("driver")}
            />
            <FieldError message={errors.driver?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              placeholder="Depot / pickup location"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("location")}
            />
            <FieldError message={errors.location?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="odometerStart">Odometer Start</Label>
            <Input
              id="odometerStart"
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="km"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("odometerStart")}
            />
            <FieldError message={errors.odometerStart?.message} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fuelStart">Fuel Start</Label>
            <Input
              id="fuelStart"
              placeholder="e.g. Full / 75%"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("fuelStart")}
            />
            <FieldError message={errors.fuelStart?.message} />
          </div>
        </CardContent>
      </Card>

      {/* Inspection Items */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">
            Inspection Items
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 p-4 pt-0 sm:space-y-6 sm:p-6 sm:pt-0">
          {CHECKLIST_SECTIONS.map((section) => (
            <div key={section.title} className="space-y-2.5 sm:space-y-3">
              <div className="rounded-md bg-muted px-3 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground sm:text-xs">
                {section.title}
              </div>

              <div className="divide-y rounded-md border">
                {section.rows.map((row) => (
                  <div
                    key={row.key}
                    className="grid grid-cols-1 items-start gap-3 p-3 sm:p-3.5 lg:grid-cols-12 lg:items-center"
                  >
                    <div className="text-sm font-medium leading-snug lg:col-span-5">
                      {row.label}
                    </div>

                    <div className="w-full lg:col-span-4">
                      <Controller
                        control={control}
                        name={`items.${row.key}.status`}
                        render={({ field }) => (
                          <RadioGroup
                            onValueChange={field.onChange}
                            value={field.value}
                            disabled={isPending}
                            className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:gap-4"
                          >
                            <Label
                              htmlFor={`${row.key}-ok`}
                              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 sm:min-h-0 sm:justify-start sm:border-0 sm:p-0 sm:has-[[data-state=checked]]:bg-transparent"
                            >
                              <RadioGroupItem value="OK" id={`${row.key}-ok`} />
                              OK
                            </Label>

                            <Label
                              htmlFor={`${row.key}-defect`}
                              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium text-destructive transition-colors has-[[data-state=checked]]:border-destructive has-[[data-state=checked]]:bg-destructive/5 sm:min-h-0 sm:justify-start sm:border-0 sm:p-0 sm:has-[[data-state=checked]]:bg-transparent"
                            >
                              <RadioGroupItem
                                value="DEFECT"
                                id={`${row.key}-defect`}
                              />
                              Defect
                            </Label>

                            <Label
                              htmlFor={`${row.key}-na`}
                              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 sm:min-h-0 sm:justify-start sm:border-0 sm:p-0 sm:has-[[data-state=checked]]:bg-transparent"
                            >
                              <RadioGroupItem value="NA" id={`${row.key}-na`} />
                              N/A
                            </Label>
                          </RadioGroup>
                        )}
                      />
                    </div>

                    <div className="w-full lg:col-span-3">
                      <Input
                        placeholder="Note / Ref"
                        disabled={isPending}
                        className="h-10 text-base sm:h-8 sm:text-xs"
                        {...register(`items.${row.key}.note`)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* End-of-Shift Handover */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">
            End-of-Shift Handover
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="odometerEnd">Odometer End</Label>
              <Input
                id="odometerEnd"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="km"
                disabled={isPending}
                className="h-11 text-base sm:h-10 sm:text-sm"
                {...register("odometerEnd")}
              />
              <FieldError message={errors.odometerEnd?.message} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fuelChargeEnd">Fuel / Charge End</Label>
              <Input
                id="fuelChargeEnd"
                placeholder="e.g. 50%"
                disabled={isPending}
                className="h-11 text-base sm:h-10 sm:text-sm"
                {...register("fuelChargeEnd")}
              />
              <FieldError message={errors.fuelChargeEnd?.message} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Handover Check</Label>
            <div className="grid grid-cols-1 gap-3 rounded-md border p-3 sm:flex sm:flex-wrap sm:gap-6">
              <Controller
                control={control}
                name="handoverChecks.refuelledOrCharged"
                render={({ field }) => (
                  <label
                    htmlFor="refuelledOrCharged"
                    className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm sm:min-h-0"
                  >
                    <Checkbox
                      id="refuelledOrCharged"
                      checked={field.value}
                      disabled={isPending}
                      onCheckedChange={field.onChange}
                    />
                    Refuelled / charged
                  </label>
                )}
              />

              <Controller
                control={control}
                name="handoverChecks.cleaned"
                render={({ field }) => (
                  <label
                    htmlFor="cleaned"
                    className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm sm:min-h-0"
                  >
                    <Checkbox
                      id="cleaned"
                      checked={field.value}
                      disabled={isPending}
                      onCheckedChange={field.onChange}
                    />
                    Cleaned
                  </label>
                )}
              />

              <Controller
                control={control}
                name="handoverChecks.lostPropertyChecked"
                render={({ field }) => (
                  <label
                    htmlFor="lostPropertyChecked"
                    className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm sm:min-h-0"
                  >
                    <Checkbox
                      id="lostPropertyChecked"
                      checked={field.value}
                      disabled={isPending}
                      onCheckedChange={field.onChange}
                    />
                    Lost property checked
                  </label>
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2 sm:col-span-2 lg:col-span-1">
              <Label>New Damage?</Label>
              <Controller
                control={control}
                name="newDamage"
                render={({ field }) => (
                  <RadioGroup
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={isPending}
                    className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:gap-4"
                  >
                    <Label
                      htmlFor="damage-no"
                      className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-normal sm:min-h-0 sm:justify-start sm:border-0 sm:p-0"
                    >
                      <RadioGroupItem value="NO" id="damage-no" />
                      No
                    </Label>
                    <Label
                      htmlFor="damage-yes"
                      className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-normal sm:min-h-0 sm:justify-start sm:border-0 sm:p-0"
                    >
                      <RadioGroupItem value="YES" id="damage-yes" />
                      Yes – map overleaf
                    </Label>
                  </RadioGroup>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="defectReportedTo">Defect Reported To</Label>
              <Input
                id="defectReportedTo"
                placeholder="Name / manager"
                disabled={isPending}
                className="h-11 text-base sm:h-10 sm:text-sm"
                {...register("defectReportedTo")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="timePhotoRef">Time / Photo Ref</Label>
              <Input
                id="timePhotoRef"
                placeholder="Ref number"
                disabled={isPending}
                className="h-11 text-base sm:h-10 sm:text-sm"
                {...register("timePhotoRef")}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Multi-Image Upload */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">
            Inspection Photos
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            {isEditMode && existingPhotoCount > 0
              ? `Currently stored: ${existingPhotoCount} photo${existingPhotoCount === 1 ? "" : "s"}. Attach new photos below to delete the old ones and replace them.`
              : "Upload multiple photos of the vehicle, odometer, or any defects."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="space-y-1.5">
            <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 p-5 text-center transition hover:bg-muted/50 active:bg-muted">
              <Upload className="mb-2 h-7 w-7 text-muted-foreground sm:h-8 sm:w-8" />
              <span className="text-sm font-medium">
                {isEditMode ? "Tap to upload replacement images" : "Tap to upload images"}
              </span>
              <span className="mt-0.5 text-xs text-muted-foreground">
                JPG, PNG, or WEBP (max 10MB each)
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={isPending}
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>
            <FieldError message={imageErrorMessage} />
          </div>

          {previews.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {watchedImages.map((file, idx) => (
                <div
                  key={`${file.name}-${file.lastModified}-${idx}`}
                  className="group relative aspect-square overflow-hidden rounded-md border bg-muted"
                >
                  <img
                    src={previews[idx]}
                    alt={`Upload preview ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    disabled={isPending}
                    aria-label={`Remove image ${idx + 1}`}
                    className="absolute right-1.5 top-1.5 rounded-full bg-black/70 p-1.5 text-white opacity-90 transition hover:bg-black"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Signatures */}
      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle className="text-base sm:text-lg">Signatures</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0">
          <div className="space-y-1.5">
            <Label htmlFor="driverSignature">Driver Signature</Label>
            <Input
              id="driverSignature"
              placeholder="Full name / signature"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("driverSignature")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="managerCoordinator">Manager / Coordinator</Label>
            <Input
              id="managerCoordinator"
              placeholder="Full name / signature"
              disabled={isPending}
              className="h-11 text-base sm:h-10 sm:text-sm"
              {...register("managerCoordinator")}
            />
          </div>
        </CardContent>
      </Card>

      {isPending && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-md border bg-muted/50 p-3 text-sm text-muted-foreground"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>
            {isEditMode
              ? watchedImages.length > 0
                ? "Replacing photos in storage and updating checklist..."
                : "Saving checklist updates..."
              : watchedImages.length > 0
                ? `Uploading ${watchedImages.length} photo${watchedImages.length === 1 ? "" : "s"} and saving checklist...`
                : "Saving checklist to Appwrite..."}
          </span>
        </div>
      )}

      {isError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {activeError instanceof Error
            ? activeError.message
            : isEditMode
              ? "Failed to update checklist."
              : "Failed to submit checklist."}
        </div>
      )}

      {submittedRowId && !isEditMode && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          Checklist saved to Appwrite (ID:{" "}
          <span className="font-mono">{submittedRowId}</span>).
        </div>
      )}

      <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end sm:gap-3">
        {isEditMode && onCancel && (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={isPending}
            className="h-11 w-full sm:h-10 sm:w-auto"
          >
            Cancel
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={handleReset}
          disabled={isPending}
          className="h-11 w-full sm:h-10 sm:w-auto"
        >
          Reset Form
        </Button>
        <Button
          type="submit"
          disabled={isPending || authLoading}
          aria-busy={isPending}
          className="h-11 w-full gap-2 sm:h-10 sm:w-auto"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {isEditMode ? "Updating..." : "Submitting..."}
            </>
          ) : isEditMode ? (
            "Save Changes"
          ) : (
            "Submit Checklist"
          )}
        </Button>
      </div>
    </form>
  );
}