export const PLATFORM_COMMISSION_BPS = 500;

export const PUBLIC_MAP_SERVICE_TYPES = ["taxi"] as const;

export const DRIVER_REQUIRED_DOCUMENTS = {
  taxi: [
    "driver_identity",
    "driving_license",
    "dgt_driver_record",
    "taxi_license",
    "vehicle_registration",
    "insurance",
    "itv",
  ],
  vtc: [
    "driver_identity",
    "driving_license",
    "dgt_driver_record",
    "vtc_authorization",
    "vehicle_registration",
    "insurance",
    "itv",
  ],
} as const;

// Needed only when the taxi licence / VTC authorisation is registered to someone other than the driver.
export const LICENCE_HOLDER_DOCUMENTS = ["holder_identity", "holder_authorization"] as const;

// These documents must carry an expiry date, and an expired one never supports an approval.
export const DOCUMENTS_REQUIRING_EXPIRY = ["driving_license", "dgt_driver_record", "itv", "insurance"] as const;
// Permits may be issued without an expiry date; the database accepts them only as validity_type = "indefinite".
export const DOCUMENTS_MAY_BE_INDEFINITE = ["taxi_license", "vtc_authorization"] as const;

export const REQUIRE_LOCAL_COMPLIANCE_REVIEW = true;

// Until the legal review for each municipality/province is signed off,
// the platform must not activate any driver or vehicle automatically.
export const REQUIRE_ADMIN_APPROVAL_BEFORE_DISPATCH = true;

// Public map locations are not exposed for VTC before the service is booked.
// VTC vehicles are only revealed through the assigned-trip flow after contract.
export const VTC_REQUIRES_PREBOOKING_BEFORE_LOCATION_DISCLOSURE = true;
