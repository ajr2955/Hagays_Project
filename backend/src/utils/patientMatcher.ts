import { ObjectId } from 'mongodb';
import { getDb } from '../db/config.js';

interface Patient {
  _id: ObjectId;
  name_display: string;
  is_active: boolean;
}

/**
 * Escapes special regex characters in a string
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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

  const db = await getDb();
  const patients = db.collection<Patient>('patients');

  // Case-insensitive exact match using regex
  const regex = new RegExp(`^${escapeRegex(extractedName.trim())}$`, 'i');

  const patient = await patients.findOne({
    name_display: regex,
    is_active: true,
  });

  return patient?._id?.toString() ?? null;
}
