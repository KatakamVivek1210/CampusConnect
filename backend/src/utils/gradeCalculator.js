import { DEFAULT_GRADING_RULES } from '../models/AcademicYear.js';

/**
 * Computes percentage, grade, gradePoint, and pass/fail status dynamically
 * using configurable examination grading rules and passing marks.
 */
export const evaluateGrade = ({ marksObtained, maxMarks, passingMarks, gradingRules }) => {
  const safeMax = Number(maxMarks) || 100;
  const obtained = Number(marksObtained) || 0;
  const percentage = Number(((obtained / safeMax) * 100).toFixed(2));
  const rules = Array.isArray(gradingRules) && gradingRules.length > 0 ? gradingRules : DEFAULT_GRADING_RULES;

  const sortedRules = [...rules].sort((a, b) => b.minPercentage - a.minPercentage);
  const matched =
    sortedRules.find((r) => percentage >= r.minPercentage && percentage <= r.maxPercentage) ||
    sortedRules[sortedRules.length - 1];

  const meetsPassingMarks = obtained >= Number(passingMarks ?? 0);
  const isPass = Boolean(meetsPassingMarks && matched.pass);

  return {
    percentage,
    grade: isPass ? matched.grade : 'F',
    gradePoint: isPass ? matched.gradePoint : 0,
    isPass,
  };
};
