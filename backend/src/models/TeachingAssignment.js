import mongoose from 'mongoose';

const teachingAssignmentSchema = new mongoose.Schema(
  {
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
      index: true,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    classRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AcademicYear',
      required: true,
      index: true,
    },
    weeklyHours: {
      type: Number,
      min: 1,
      max: 20,
      default: 4,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

teachingAssignmentSchema.index({ subject: 1, classRef: 1, academicYear: 1 }, { unique: true });

const TeachingAssignment = mongoose.model('TeachingAssignment', teachingAssignmentSchema);
export default TeachingAssignment;
