import { Router, Request, Response } from 'express';
import {
  createPatient,
  getAllPatients,
  getPatientById,
  updatePatient,
  deactivatePatient,
  searchPatients,
} from '../services/patientService.js';

const router = Router();

// GET /api/patients/search - Search patients by name/email/phone
router.get('/search', async (req: Request, res: Response) => {
  const q = (req.query.q as string) || '';

  try {
    const patients = await searchPatients(q);
    res.json(patients);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to search patients' });
  }
});

// POST /api/patients - Create a new patient
router.post('/', async (req: Request, res: Response) => {
  const { name_display, email, phone, hourly_rate } = req.body;

  if (!name_display || !email) {
    res.status(400).json({ success: false, error: 'name_display and email are required' });
    return;
  }

  try {
    const patient = await createPatient({ name_display, email, phone, hourly_rate });
    res.status(201).json(patient);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to create patient' });
  }
});

// GET /api/patients - Get all patients
router.get('/', async (_req: Request, res: Response) => {
  try {
    const patients = await getAllPatients();
    res.json(patients);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch patients' });
  }
});

// GET /api/patients/:id - Get a single patient by ID
router.get('/:id', async (req: Request, res: Response) => {
  const id = req.params.id as string;

  try {
    const patient = await getPatientById(id);
    if (!patient) {
      res.status(404).json({ success: false, error: 'Patient not found' });
      return;
    }
    res.json(patient);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to fetch patient' });
  }
});

// PUT /api/patients/:id - Update a patient
router.put('/:id', async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const { name_display, email, phone, hourly_rate, is_active } = req.body;

  try {
    const patient = await updatePatient(id, { name_display, email, phone, hourly_rate, is_active });
    if (!patient) {
      res.status(404).json({ success: false, error: 'Patient not found' });
      return;
    }
    res.json(patient);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to update patient' });
  }
});

// PATCH /api/patients/:id/deactivate - Deactivate a patient
router.patch('/:id/deactivate', async (req: Request, res: Response) => {
  const id = req.params.id as string;

  try {
    const patient = await deactivatePatient(id);
    if (!patient) {
      res.status(404).json({ success: false, error: 'Patient not found' });
      return;
    }
    res.json(patient);
  } catch (error) {
    res.status(500).json({ success: false, error: 'Failed to deactivate patient' });
  }
});

export default router;
