import { query } from '../db/config.js';

interface PatientMatch {
  id: string;
}

/**
 * Matches an extracted name to a patient in the database.
 * Performs case-insensitive exact match against patients.name_display.
 * Only matches active patients (is_active = true).
 *
 * @param extractedName - The name extracted from an event title
 * @returns The patient_id if matched, or null if no match found
 */
export async function matchPatientByName(extractedName: string | null): Promise<string | null> {
  if (!extractedName || extractedName.trim() === '') {
    return null;
  }

  const normalizedName = extractedName.trim();

  const result = await query<PatientMatch>(
    `SELECT id FROM patients
     WHERE LOWER(name_display) = LOWER($1)
     AND is_active = true
     LIMIT 1`,
    [normalizedName]
  );

  return result[0]?.id ?? null;
}
