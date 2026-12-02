import mongoose from 'mongoose';

const gradingRuleSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true, trim: true },
    minPercentage: { type: Number, required: true, min: 0, max: 100 },
    maxPercentage: { type: Number, required: true, min: 0, max: 100 },
    gradePoint: { type: Number, required: true, min: 0, max: 10 },
    pass: { type: Boolean, default: true },
  },
  { _id: false }
);

export const DEFAULT_GRADING_RULES = [
  { grade: 'A+', minPercentage: 90, maxPercentage: 100, gradePoint: 10, pass: true },
  { grade: 'A', minPercentage: 80, maxPercentage: 89.99, gradePoint: 9, pass: true },
  { grade: 'B+', minPercentage: 70, maxPercentage: 79.99, gradePoint: 8, pass: true },
  { grade: 'B', minPercentage: 60, maxPercentage: 69.99, gradePoint: 7, pass: true },
  { grade: 'C', minPercentage: 50, maxPercentage: 59.99, gradePoint: 6, pass: true },
  { grade: 'D', minPercentage: 40, maxPercentage: 49.99, gradePoint: 5, pass: true },
  { grade: 'F', minPercentage: 0, maxPercentage: 39.99, gradePoint: 0, pass: false },
];

const academicYearSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Academic year name is required (e.g., 2026-2027)'],
      unique: true,
      trim: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    isCurrent: {
      type: Boolean,
      default: false,
      index: true,
    },
    attendanceThreshold: {
      type: Number,
      default: 75,
      min: 0,
      max: 100,
    },
    gradingRules: {
      type: [gradingRuleSchema],
      default: () => DEFAULT_GRADING_RULES,
    },
  },
  { timestamps: true }
);

const AcademicYear = mongoose.model('AcademicYear', academicYearSchema);
export default AcademicYear;
