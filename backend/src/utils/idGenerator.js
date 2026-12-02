import Student from '../models/Student.js';
import Faculty from '../models/Faculty.js';

export const generateRollNumber = async (deptCode, admissionYear) => {
  const yr = String(admissionYear || new Date().getFullYear()).slice(-2);
  const prefix = `CC${yr}${String(deptCode || 'GEN').toUpperCase()}`;
  const regex = new RegExp(`^${prefix}(\\d+)$`);

  const latest = await Student.findOne({ rollNumber: regex })
    .sort({ rollNumber: -1 })
    .select('rollNumber')
    .lean();

  let seq = 1;
  if (latest?.rollNumber) {
    const match = latest.rollNumber.match(regex);
    if (match) {
      seq = Number.parseInt(match[1], 10) + 1;
    }
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
};

export const generateEmployeeId = async (deptCode) => {
  const prefix = `EMP${String(deptCode || 'GEN').toUpperCase()}`;
  const regex = new RegExp(`^${prefix}(\\d+)$`);

  const latest = await Faculty.findOne({ employeeId: regex })
    .sort({ employeeId: -1 })
    .select('employeeId')
    .lean();

  let seq = 1;
  if (latest?.employeeId) {
    const match = latest.employeeId.match(regex);
    if (match) {
      seq = Number.parseInt(match[1], 10) + 1;
    }
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
};
