import { describe, it, expect } from 'vitest';
import { extractPatientName } from './eventTitleParser.js';

describe('extractPatientName', () => {
  describe('delimiter splitting', () => {
    it('extracts name after dash delimiter', () => {
      expect(extractPatientName('Couples Therapy - Hali and Moshe')).toBe('Hali and Moshe');
    });

    it('extracts name after colon delimiter', () => {
      expect(extractPatientName('Coaching: Shlomo')).toBe('Shlomo');
    });

    it('extracts name after pipe delimiter', () => {
      expect(extractPatientName('Session | David')).toBe('David');
    });

    it('handles multiple delimiters by using the first one found', () => {
      expect(extractPatientName('Therapy - John: Extra')).toBe('John: Extra');
    });

    it('handles multiple occurrences of same delimiter', () => {
      expect(extractPatientName('Pre - Mid - Post')).toBe('Mid - Post');
    });
  });

  describe('prefix removal fallback', () => {
    it('removes "Couples Therapy" prefix', () => {
      expect(extractPatientName('Couples Therapy Rachel')).toBe('Rachel');
    });

    it('removes "Individual Therapy" prefix', () => {
      expect(extractPatientName('Individual Therapy Shani')).toBe('Shani');
    });

    it('removes "Coaching" prefix', () => {
      expect(extractPatientName('Coaching Michael')).toBe('Michael');
    });

    it('removes "Session" prefix', () => {
      expect(extractPatientName('Session Yael')).toBe('Yael');
    });

    it('prefix matching is case-insensitive', () => {
      expect(extractPatientName('COUPLES THERAPY Sarah')).toBe('Sarah');
      expect(extractPatientName('coaching Dan')).toBe('Dan');
    });
  });

  describe('trailing context removal', () => {
    it('removes (Zoom) suffix', () => {
      expect(extractPatientName('Therapy - John (Zoom)')).toBe('John');
    });

    it('removes (in-person) suffix', () => {
      expect(extractPatientName('Session - Mary (in-person)')).toBe('Mary');
    });

    it('removes any parenthetical suffix', () => {
      expect(extractPatientName('Meeting - Alex (Online Call)')).toBe('Alex');
    });

    it('handles multiple parentheses - removes trailing one only', () => {
      expect(extractPatientName('Therapy - John (Smith) (Zoom)')).toBe('John (Smith)');
    });
  });

  describe('normalization', () => {
    it('trims leading and trailing whitespace', () => {
      expect(extractPatientName('Therapy -   Sarah  ')).toBe('Sarah');
    });

    it('collapses multiple spaces into one', () => {
      expect(extractPatientName('Therapy - Jane    Doe')).toBe('Jane Doe');
    });

    it('handles tabs and other whitespace', () => {
      expect(extractPatientName('Coaching:\t\t Mike')).toBe('Mike');
    });
  });

  describe('PRD examples', () => {
    it('Couples Therapy - Hali and Moshe → Hali and Moshe', () => {
      expect(extractPatientName('Couples Therapy - Hali and Moshe')).toBe('Hali and Moshe');
    });

    it('Coaching: Shlomo → Shlomo', () => {
      expect(extractPatientName('Coaching: Shlomo')).toBe('Shlomo');
    });

    it('Individual Therapy Shani → Shani', () => {
      expect(extractPatientName('Individual Therapy Shani')).toBe('Shani');
    });

    it('Session | David → David', () => {
      expect(extractPatientName('Session | David')).toBe('David');
    });

    it('Therapy - John (Zoom) → John', () => {
      expect(extractPatientName('Therapy - John (Zoom)')).toBe('John');
    });
  });

  describe('edge cases', () => {
    it('returns null for null input', () => {
      expect(extractPatientName(null)).toBeNull();
    });

    it('returns null for undefined input', () => {
      expect(extractPatientName(undefined)).toBeNull();
    });

    it('returns null for empty string', () => {
      expect(extractPatientName('')).toBeNull();
    });

    it('returns null when no pattern matches', () => {
      expect(extractPatientName('Team Meeting')).toBeNull();
    });

    it('returns null when extracted name is empty after processing', () => {
      expect(extractPatientName('Therapy - ')).toBeNull();
    });

    it('returns null when only delimiter present', () => {
      expect(extractPatientName('- ')).toBeNull();
    });

    it('returns null when only trailing context after extraction', () => {
      expect(extractPatientName('Session - (Zoom)')).toBeNull();
    });

    it('handles delimiter priority: dash checked before colon', () => {
      // Dash comes first in the delimiter array, so it's checked first
      expect(extractPatientName('A - B : C')).toBe('B : C');
    });
  });
});
