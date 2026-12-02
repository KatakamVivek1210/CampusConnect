import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    classRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true,
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Faculty',
      required: true,
      index: true,
    },
    date: {
      type: Date,
      required: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be YYYY-MM-DD'],
    },
    period: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'on-leave'],
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    correctionRequest: {
      status: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none',
      },
      requestedStatus: {
        type: String,
        enum: ['present', 'absent', 'on-leave', null],
        default: null,
      },
      reason: { type: String, trim: true, default: '' },
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      requestedAt: { type: Date, default: null },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
      reviewNote: { type: String, trim: true, default: '' },
    },
  },
  { timestamps: true }
);

// Prevent duplicate attendance records for the same student, subject, date and period
attendanceSchema.index({ student: 1, subject: 1, dateKey: 1, period: 1 }, { unique: true });
attendanceSchema.index({ classRef: 1, subject: 1, dateKey: 1 });
attendanceSchema.index({ 'correctionRequest.status': 1, department: 1 });

const Attendance = mongoose.model('Attendance', attendanceSchema);
export default Attendance;
