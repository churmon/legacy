import type { InspectionStatus } from "@/lib/schemas/vehicle-checklist-schema";

export interface AppwriteChecklistRow {
  $id: string;
  $createdAt?: string;
  registration: string;
  vehicleModel: string;
  driver?: string | null;
  location: string;
  odometerStart: number;
  fuelStart: string;
  odometerEnd?: number | null;
  fuelChargeEnd?: string | null;
  newDamage: "NO" | "YES" | string;
  defectReportedTo?: string | null;
  timePhotoRef?: string | null;
  driverSignature?: string | null;
  managerCoordinator?: string | null;
  date: string;
  inspectionTime: string;
  inspectionItems?: string[];
  handoverChecks?: string[];
  imageIds?: string[];
  imageUrls?: string[];
  submittedByUserId?: string | null;
}

export interface ParsedInspectionItem {
  key: string;
  label: string;
  status: InspectionStatus | string;
  note: string;
}

const ITEM_LABELS: Record<string, string> = {
  licenceDiscAndOperatingLicence: "Licence disc & operating licence",
  driversLicenceAndPrDP: "Driver's licence & PrDP",
  noDashboardWarningLights: "No dashboard warning lights",
  lightsWorking: "Headlights, indicators, brake & hazard lights",
  tyresSafe: "Tyres tread, cuts, bulges & damage",
  wipersAndWasherFluid: "Wipers & washer fluid",
  hooterWorking: "Hooter",
  brakesSteeringHandbrake: "Brakes, steering & handbrake",
  airConditioning: "Air-conditioning / climate control",
  doorsBootLocks: "Doors, sliding doors, boot & locks",
  washedAndPresentationReady: "Washed & presentation-ready",
  guestAmenitiesStocked: "Guest amenities stocked",
  firstAidKit: "First-aid kit",
  fireExtinguisher: "Fire extinguisher",
  warningTriangleAndVest: "Warning triangle & reflective vest",
  jackWheelBraceSpare: "Jack, wheel brace & spare / repair kit",
};

export function parseInspectionItems(
  entries: string[] = []
): ParsedInspectionItem[] {
  return entries.map((entry) => {
    const [key = "", status = "OK", ...noteParts] = entry.split("|");
    return {
      key,
      label: ITEM_LABELS[key] ?? key,
      status,
      note: noteParts.join("|").trim(),
    };
  });
}

const HANDOVER_LABELS: Record<string, string> = {
  refuelledOrCharged: "Refuelled / charged",
  cleaned: "Cleaned",
  lostPropertyChecked: "Lost property checked",
};

export function formatHandoverCheck(key: string): string {
  return HANDOVER_LABELS[key] ?? key;
}