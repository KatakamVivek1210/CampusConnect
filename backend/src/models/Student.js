import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    rollNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    dateOfBirth: {
      type: Date,
      required: true,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      required: true,
    },
    address: {
      line1: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      postalCode: { type: String, trim: true, default: '' },
    },
    parentDetails: {
      fatherName: { type: String, trim: true, default: '' },
      motherName: { type: String, trim: true, default: '' },
      guardianName: { type: String, trim: true, default: '' },
      guardianPhone: { type: String, trim: true, default: '' },
      guardianEmail: { type: String, trim: true, lowercase: true, default: '' },
    },
    profilePhotoUrl: {
      type: String,
      default: '',
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    classRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null,
      index: true,
    },
    year: {
      type: Number,
      required: true,
      min: 1,
      max: 6,
      index: true,
    },
    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
      index: true,
    },
    section: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    admissionYear: {
      type: Number,
      required: true,
    },
    academicHistory: [
      {
        semester: Number,
        academicYear: String,
        sgpa: Number,
        status: { type: String, enum: ['promoted', 'passed', 'detained', 'in-progress'], default: 'in-progress' },
        remarks: String,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

studentSchema.index({ department: 1, year: 1, semester: 1, section: 1 });

const Student = mongoose.model('Student', studentSchema);
export default Student;
