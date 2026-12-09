import type { ReviewStatusKey } from "@/lib/labels";

/**
 * Business rules for who may change what. Pure functions (no I/O) so they can
 * be unit tested and reused by services.
 */

/** Statuses in which a university may still edit / withdraw its own record. */
export const UNIVERSITY_EDITABLE_STATUSES: readonly ReviewStatusKey[] = ["APPLIED", "DRAFT", "SUBMITTED", "REVISION_REQUIRED"];

/** Statuses an admin may set while reviewing. */
export const ADMIN_REVIEW_STATUSES: readonly ReviewStatusKey[] = ["PENDING", "APPROVED", "REJECTED", "REVISION_REQUIRED"];

/** Admin decisions that require a written reason. */
export const STATUSES_REQUIRING_NOTE: readonly ReviewStatusKey[] = ["REJECTED", "REVISION_REQUIRED"];

export function canUniversityModify(status: ReviewStatusKey): boolean {
  return UNIVERSITY_EDITABLE_STATUSES.includes(status);
}

export interface OpenFlags {
  sportOpen: boolean;
  eventOpen?: boolean;
}

export function isRegistrationOpenFor(flags: OpenFlags): boolean {
  return flags.sportOpen && (flags.eventOpen ?? true);
}

/** Eligibility of an athlete for an event by gender. */
export function genderAllowed(eventGender: "MALE" | "FEMALE" | "MIXED" | "OPEN", gender: "MALE" | "FEMALE"): boolean {
  if (eventGender === "MALE") return gender === "MALE";
  if (eventGender === "FEMALE") return gender === "FEMALE";
  return true;
}

export function ageAllowed(age: number | null, minAge: number | null, maxAge: number | null): boolean {
  if (minAge === null && maxAge === null) return true;
  if (age === null) return false;
  if (minAge !== null && age < minAge) return false;
  if (maxAge !== null && age > maxAge) return false;
  return true;
}
