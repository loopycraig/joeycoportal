// Where portal data lands in Clarify. Matches api/joey-apply-tally.js, so portal and
// Tally applicants look the same to the team.

/** Fields on the Person record */
export const PERSON = {
  dateOfBirth: "date_of_birth",
  newsOptIn: "news_updates_opt_in",
} as const;

/** The custom Joey object, linked to the Person through joey_id */
export const JOEY = {
  object: "c_joey",
  personLink: "joey_id", // relationship field to the person

  name: "name",
  stage: "vetting_stage", // single select; Clarify owns this after the first push
  applicationStatus: "application_status",
  schoolDegree: "school_degree",
  motivation: "motivation",
  hostPreference: "host_preference",
  workAuthorization: "work_authorization",
  workAuthorizationExplanation: "work_authorization_explanation", // text, when work_authorization is "Other"
  moveInTimeline: "move_in_timeline", // single select, worked out from the earliest move-in date
  earliestMoveInDate: "earliest_move_in_date", // date
  applicationSource: "application_source",
  codeOfConductSigned: "code_of_conduct_signed",
  preferredTasks: "preferred_tasks", // multi-select
  preferredCities: "preferred_cities", // multi-select
  backgroundCheckStatus: "background_check_status", // Not Started, In Progress, Passed, Failed (read)
} as const;

/**
 * Match Attempts: one per Joey proposed for a Host's search. Read while a Joey is at Match Ready to
 * tell "Joining the JoeyCo Community" from "Matching with Your Host".
 */
export const MATCH_ATTEMPT = {
  object: "c_match_attempt",
  joeyLink: "candidate_joey_id",
  status: "status",
  furthestStage: "furthest_stage_reached",
  /** Statuses of an attempt that's still going. */
  liveStatuses: ["Under consideration", "Active", "Verbal agreement reached"],
  /** Furthest stages that mean the Joey and Host are meeting (one-pager Step 3). */
  meetingStages: ["Virtual meeting", "In-person meetup", "Verbal agreement"],
} as const;

/**
 * Acknowledgement signatures (background check disclosures and Code of Conduct), on the
 * c_joey record (null means "not sent"). JOEY.codeOfConductSigned is sent as well.
 * Clarify custom fields have no date-time type, so the signed-at fields hold the Pacific
 * calendar date; the exact timestamp stays in joey_applications.*_signed_at.
 */
export const DISCLOSURE_FIELDS: Record<"bgSignedAt" | "caSignedAt" | "caCopyRequested" | "conductSignedAt", string | null> = {
  bgSignedAt: "background_check_disclosure_signed_at", // date
  caSignedAt: "ca_icr_disclosure_signed_at", // date
  caCopyRequested: "ca_icr_report_copy_requested", // boolean
  conductSignedAt: "code_of_conduct_signed_at", // date
};

/**
 * The References object. Each portal reference becomes one record, linked to the Joey's
 * c_joey record and to a Person record for the reference. Names checked against Clarify's schema.
 */
export const REFERENCE = {
  object: "c_reference",
  joeyLink: "joey_id", // relationship to c_joey
  personLink: "person_id", // relationship to the reference's Person record

  name: "name",
  type: "type", // single select: Professional, Institutional, Landlord, Housemate, Personal
  email: "email",
  phone: "phone",
  bio: "bio", // "Manager at Bruin Café. Known for 2 years."
  // stage, notes and interview notes are left for the team
} as const;

/**
 * The custom Host object. Fields match api/host-apply.js (the Tally host form handler), so portal
 * and Tally Hosts look the same to the team. Checked against Clarify's schema.
 */
export const HOST = {
  object: "c_host",
  personLink: "host_person_id", // many-to-one relationship to the Host's Person record

  name: "name",
  email: "email", // text; the team sometimes puts two addresses here
  phone: "phone_number",
  zip: "zip_code",
  latitude: "latitude",
  longitude: "longitude",
  stage: "stage", // single select; Clarify owns this after the first push
  helpTypes: "type_of_help_needed", // multi-select
  childcare: "childcare_needs", // single select
  medical: "medical_needs",
  otherHelp: "other_help",
  helpDetails: "help_details",
  weeklyHours: "weekly_hours_needed", // single select
  amenities: "amenities", // multi-select
  hsaSignedDate: "hsa_signed_date", // date: the Pacific date the Host signed the HSA in the portal
  streetAddress: "street_address", // from the HSA's "Your address"
  household: "household", // one-to-many to person: the other adults in the home
  householdType: "household_type", // single select: Solo, Multiple, Family
  cognitive: "cognitive_challenges", // multi-select
  healthQuestionnaire: "health_questionnaire", // markdown: every answer, written by the portal
  healthCompleted: "health_questionnaire_completed", // date
} as const;

/** A Host's references are Reference records too, linked to the Host instead of a Joey. */
export const HOST_REFERENCE_LINK = "host_id";

/**
 * Written when a Host submits, as the Tally handler does: on a new record, or on one still at
 * HOST_LEAD_STAGE. Once the team has moved the stage anywhere else, it's theirs.
 */
export const HOST_INITIAL_STAGE = "Assignment";

/** Where Meta lead ad Hosts start (joeyco repo, api/meta-leadgen.js), before they've applied. */
export const HOST_LEAD_STAGE = "Lead";

/** Written when someone picks Joey in the portal: their Joey record starts at Sign Up. */
export const SIGN_UP_VALUES = {
  stage: "Sign Up",
  applicationStatus: "Pending",
} as const;

/**
 * Written when the application is submitted, if the record is still at Sign Up (or is new).
 * Once the team has moved the stage on, pushes never touch it.
 */
export const INITIAL_VALUES = {
  stage: "Assignment",
  applicationStatus: "Complete",
} as const;

/**
 * The team's move-in checklist on the Match (deal): Host Binder Step 4, ticked in Clarify and shown
 * on the Host's Getting ready list. Values are the field's option labels.
 */
export const DEAL_MOVE_IN_PREP = {
  field: "move_in_prep_done", // multi-select
  ein: "EIN",
  edd: "EDD account",
  workersComp: "Workers' comp",
  payroll: "Payroll set up",
  houseManual: "House Manual",
  hostTraining: "Host training",
  joeyTraining: "Joey training",
  i9w4: "I-9 and W-4",
  preMoveIn: "Pre-move-in sync",
  movedIn: "Moved in",
  firstLookAhead: "First Look-Ahead",
} as const;
