import { z } from "zod";

export const inspectionStatusEnum = z.enum(["OK", "DEFECT", "NA"]);
export type InspectionStatus = z.infer<typeof inspectionStatusEnum>;

export const inspectionItemSchema = z.object({
  status: inspectionStatusEnum,
  note: z.string().optional(),
});

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per image
const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

export const vehicleChecklistSchema = z.object({
  // Header Details (DATE & INSPECTION TIME intentionally omitted)
  registration: z.string().min(1, "Registration is required"),
  vehicleModel: z.string().min(1, "Vehicle / Model is required"),
  driver: z.string().optional(), // Optional as requested
  location: z.string().min(1, "Location is required"),
  odometerStart: z.coerce
    .number()
    .min(0, "Odometer cannot be negative"),
  fuelStart: z.string().min(1, "Fuel start level is required"),

  // Inspection Items
  items: z.object({
    // Documents & Vehicle Status
    licenceDiscAndOperatingLicence: inspectionItemSchema,
    driversLicenceAndPrDP: inspectionItemSchema,
    noDashboardWarningLights: inspectionItemSchema,

    // Exterior & Roadworthiness
    lightsWorking: inspectionItemSchema,
    tyresSafe: inspectionItemSchema,
    wipersAndWasherFluid: inspectionItemSchema,
    hooterWorking: inspectionItemSchema,
    brakesSteeringHandbrake: inspectionItemSchema,

    // Interior & Luxury Presentation
    airConditioning: inspectionItemSchema,
    doorsBootLocks: inspectionItemSchema,
    washedAndPresentationReady: inspectionItemSchema,
    guestAmenitiesStocked: inspectionItemSchema,

    // Safety & Equipment
    firstAidKit: inspectionItemSchema,
    fireExtinguisher: inspectionItemSchema,
    warningTriangleAndVest: inspectionItemSchema,
    jackWheelBraceSpare: inspectionItemSchema,
  }),

  // End-of-Shift Handover
  odometerEnd: z.coerce
    .number()
    .min(0)
    .optional()
    .or(z.literal("")),
  fuelChargeEnd: z.string().optional(),
  handoverChecks: z.object({
    refuelledOrCharged: z.boolean().default(false),
    cleaned: z.boolean().default(false),
    lostPropertyChecked: z.boolean().default(false),
  }),
  newDamage: z.enum(["NO", "YES"]).default("NO"),
  defectReportedTo: z.string().optional(),
  timePhotoRef: z.string().optional(),

  // Signatures
  driverSignature: z.string().optional(),
  managerCoordinator: z.string().optional(),

  // Multiple Image Uploads
  images: z
    .array(
      z
        .instanceof(File)
        .refine((file) => file.size <= MAX_FILE_SIZE, {
          message: "Each image must be 10MB or smaller.",
        })
        .refine((file) => ACCEPTED_IMAGE_TYPES.includes(file.type), {
          message: "Only .jpg, .jpeg, .png, and .webp formats are supported.",
        })
    )
    .default([]),
});

export type VehicleChecklistValues = z.infer<typeof vehicleChecklistSchema>;