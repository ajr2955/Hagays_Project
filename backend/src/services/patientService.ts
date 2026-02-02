import { ObjectId, WithId } from 'mongodb';
import { getDb } from '../db/config.js';

export interface Patient {
  _id?: ObjectId;
  name_display: string;
  phone: string | null;
  email: string;
  hourly_rate: number | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreatePatientInput {
  name_display: string;
  email: string;
  phone?: string;
  hourly_rate?: number;
}

export interface UpdatePatientInput {
  name_display?: string;
  email?: string;
  phone?: string;
  hourly_rate?: number;
  is_active?: boolean;
}

function formatPatient(patient: WithId<Patient>): Patient & { id: string } {
  return {
    ...patient,
    id: patient._id.toString(),
  };
}

export async function createPatient(input: CreatePatientInput): Promise<Patient & { id: string }> {
  const db = await getDb();
  const patients = db.collection<Patient>('patients');

  const now = new Date();
  const patient: Patient = {
    name_display: input.name_display,
    email: input.email,
    phone: input.phone || null,
    hourly_rate: input.hourly_rate || null,
    is_active: true,
    created_at: now,
    updated_at: now,
  };

  const result = await patients.insertOne(patient);
  return { ...patient, id: result.insertedId.toString() };
}

export async function getAllPatients(): Promise<(Patient & { id: string })[]> {
  const db = await getDb();
  const patients = db.collection<Patient>('patients');

  const result = await patients.find().sort({ name_display: 1 }).toArray();
  return result.map(formatPatient);
}

export async function getPatientById(id: string): Promise<(Patient & { id: string }) | null> {
  const db = await getDb();
  const patients = db.collection<Patient>('patients');

  try {
    const patient = await patients.findOne({ _id: new ObjectId(id) });
    return patient ? formatPatient(patient) : null;
  } catch {
    return null;
  }
}

export async function updatePatient(id: string, input: UpdatePatientInput): Promise<(Patient & { id: string }) | null> {
  const db = await getDb();
  const patients = db.collection<Patient>('patients');

  const updateFields: Partial<Patient> = { updated_at: new Date() };

  if (input.name_display !== undefined) updateFields.name_display = input.name_display;
  if (input.email !== undefined) updateFields.email = input.email;
  if (input.phone !== undefined) updateFields.phone = input.phone;
  if (input.hourly_rate !== undefined) updateFields.hourly_rate = input.hourly_rate;
  if (input.is_active !== undefined) updateFields.is_active = input.is_active;

  try {
    const result = await patients.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: updateFields },
      { returnDocument: 'after' }
    );
    return result ? formatPatient(result) : null;
  } catch {
    return null;
  }
}

export async function deactivatePatient(id: string): Promise<(Patient & { id: string }) | null> {
  return updatePatient(id, { is_active: false });
}

export async function searchPatients(searchTerm: string): Promise<(Patient & { id: string })[]> {
  if (!searchTerm.trim()) {
    return getAllPatients();
  }

  const db = await getDb();
  const patients = db.collection<Patient>('patients');

  const regex = new RegExp(searchTerm, 'i');
  const result = await patients.find({
    $or: [
      { name_display: regex },
      { email: regex },
      { phone: regex },
    ],
  }).sort({ name_display: 1 }).toArray();

  return result.map(formatPatient);
}
