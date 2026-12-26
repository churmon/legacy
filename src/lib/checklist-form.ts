import type {
  InspectionStatus,
  VehicleChecklistValues,
} from "@/lib/schemas/vehicle-checklist-schema";
import {
  parseInspectionItems,
  type AppwriteChecklistRow,
} from "@/lib/types/checklist-record";

type ChecklistItemKey = keyof VehicleChecklistValues["items"];

const VALID_STATUSES = new Set<InspectionStatus>(["OK", "DEFECT", "NA"]);

function normalizeStatus(status: unknown): InspectionStatus {
  return typeof status === "string" && VALID_STATUSES.has(status as InspectionStatus)
    ? (status as InspectionStatus)
    : "OK";
}

export function buildFormValuesFromRecord(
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