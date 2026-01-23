import { query } from '../db/config.js';

export interface Patient {
  id: string;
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

export async function createPatient(input: CreatePatientInput): Promise<Patient> {
  const { name_display, email, phone, hourly_rate } = input;

  const result = await query<Patient>(
    `INSERT INTO patients (id, name_display, email, phone, hourly_rate, created_at, updated_at)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW(), NOW())
     RETURNING *`,
    [name_display, email, phone || null, hourly_rate || null]
  );

  return result[0];
}

export async function getAllPatients(): Promise<Patient[]> {
  const result = await query<Patient>(
    `SELECT * FROM patients ORDER BY name_display ASC`
  );
  return result;
}

export async function getPatientById(id: string): Promise<Patient | null> {
  const result = await query<Patient>(
    `SELECT * FROM patients WHERE id = $1`,
    [id]
  );
  return result[0] || null;
}

export async function updatePatient(id: string, input: UpdatePatientInput): Promise<Patient | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  if (input.name_display !== undefined) {
    fields.push(`name_display = $${paramIndex++}`);
    values.push(input.name_display);
  }
  if (input.email !== undefined) {
    fields.push(`email = $${paramIndex++}`);
    values.push(input.email);
  }
  if (input.phone !== undefined) {
    fields.push(`phone = $${paramIndex++}`);
    values.push(input.phone);
  }
  if (input.hourly_rate !== undefined) {
    fields.push(`hourly_rate = $${paramIndex++}`);
    values.push(input.hourly_rate);
  }
  if (input.is_active !== undefined) {
    fields.push(`is_active = $${paramIndex++}`);
    values.push(input.is_active);
  }

  if (fields.length === 0) {
    return getPatientById(id);
  }

  fields.push(`updated_at = NOW()`);
  values.push(id);

  const result = await query<Patient>(
    `UPDATE patients SET ${fields.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
    values
  );

  return result[0] || null;
}

export async function deactivatePatient(id: string): Promise<Patient | null> {
  const result = await query<Patient>(
    `UPDATE patients SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *`,
    [id]
  );
  return result[0] || null;
}
