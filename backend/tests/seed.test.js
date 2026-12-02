import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { setupTestDB, teardownTestDB } from './helpers/testDb.js';
import { seedDatabase } from '../src/seed/seed.js';
import User from '../src/models/User.js';
import Student from '../src/models/Student.js';
import Faculty from '../src/models/Faculty.js';
import Department from '../src/models/Department.js';
import Examination from '../src/models/Examination.js';
import Timetable from '../src/models/Timetable.js';

describe('Phase 13: Seed Data Verification', () => {
  beforeAll(async () => {
    await setupTestDB();
  }, 60000);

  afterAll(async () => {
    await teardownTestDB();
  });

  it('seeds all institutional collections cleanly without validation errors', async () => {
    await seedDatabase();
    expect(await User.countDocuments()).toBe(8);
    expect(await Department.countDocuments()).toBe(2);
    expect(await Faculty.countDocuments()).toBe(3);
    expect(await Student.countDocuments()).toBe(4);
    expect(await Examination.countDocuments()).toBe(1);
    expect(await Timetable.countDocuments()).toBe(3);
  });
});
