const mongoose = require('mongoose');

const driveSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: [true, 'Company reference is required'],
    },
    college: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
    },
    colleges: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'College',
      },
    ],
    // Who may apply: 'colleges' = only students of the listed colleges (on-campus),
    // 'all_students' = any student on the platform (off-campus / open hiring).
    audience: {
      type: String,
      enum: ['colleges', 'all_students'],
      default: 'colleges',
      index: true,
    },
    // Rounds chosen when the drive was posted. Empty means the platform default rounds are used.
    roundPlan: {
      type: [
        {
          _id: false,
          name: { type: String, trim: true, maxlength: 60 },
          type: { type: String },
          deliveryMode: { type: String },
        },
      ],
      default: [],
    },
    // Safety review for open drives. Campus drives and old data stay 'live'.
    moderation: {
      status: { type: String, enum: ['live', 'held', 'rejected'], default: 'live' },
      reasons: { type: [String], default: [] },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
    },
    reports: [
      {
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
        reason: { type: String, trim: true, maxlength: 300, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    requiredSkills: {
      type: [String],
      default: [],
    },
    preferredSkills: {
      type: [String],
      default: [],
    },
    jobRequirement: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'JobRequirement',
      default: null,
    },
    driveRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DriveRequest',
      default: null,
    },
    role: {
      type: String,
      required: [true, 'Job role is required'],
      trim: true,
    },
    packageLpa: {
      type: Number,
      required: [true, 'Package (LPA) is required'],
      min: [0, 'Package (LPA) cannot be negative'],
    },
    location: {
      type: String,
      required: [true, 'Job location is required'],
      trim: true,
    },
    venueOrMeetingLink: {
      type: String,
      trim: true,
      default: '',
    },
    mode: {
      type: String,
      enum: ['on-campus', 'virtual'],
      default: 'on-campus',
    },
    minCgpa: {
      type: Number,
      required: [true, 'Minimum CGPA requirement is required'],
      default: 0,
      min: [0, 'Minimum CGPA cannot be negative'],
      max: [10, 'Minimum CGPA cannot exceed 10'],
    },
    maxBacklogs: {
      type: Number,
      required: [true, 'Maximum backlogs limit is required'],
      default: 0,
      min: [0, 'Maximum backlogs cannot be negative'],
    },
    allowedBranches: {
      type: [String],
      required: [true, 'At least one allowed branch must be specified'],
      validate: {
        validator: function (val) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'Drive must allow at least one branch',
      },
    },
    lastDateToApply: {
      type: Date,
      required: [true, 'Last date to apply is required'],
    },
    driveDate: {
      type: Date,
      required: [true, 'Drive date is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'closed'],
        message: '{VALUE} is not a valid status. Allowed: open, closed',
      },
      default: 'open',
    },
    applicationsClosed: {
      type: Boolean,
      default: false,
    },
    listFrozenAt: {
      type: Date,
      default: null,
    },
    excludedStudents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Student',
      },
    ],
    isPublished: {
      type: Boolean,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Unique partial index: exactly one Drive can be associated with a DriveRequest
driveSchema.index(
  { driveRequest: 1 },
  {
    unique: true,
    partialFilterExpression: { driveRequest: { $type: 'objectId' } },
    background: true,
  }
);

// Pre-save hook: default isPublished to false ONLY for newly created documents,
// preserving historical documents where isPublished is undefined in the database.
driveSchema.pre('save', function (next) {
  if (this.isNew && this.isPublished === undefined) {
    this.isPublished = false;
  }
  next();
});

// Indexes for drive querying by college/company and student eligibility
driveSchema.index({ college: 1, status: 1 });
driveSchema.index({ company: 1, status: 1 });
driveSchema.index({ college: 1, applicationsClosed: 1, status: 1 });
driveSchema.index({ college: 1, createdAt: -1 });
driveSchema.index({ company: 1, createdAt: -1 });

// Multi-college helper methods to treat drive colleges as a list
driveSchema.methods.getAllCollegeIds = function () {
  const ids = new Set();
  if (this.college) {
    ids.add((this.college._id || this.college).toString());
  }
  if (Array.isArray(this.colleges)) {
    for (const c of this.colleges) {
      if (c) ids.add((c._id || c).toString());
    }
  }
  return Array.from(ids);
};

driveSchema.statics.getDriveCollegeIds = function (drive) {
  if (!drive) return [];
  if (typeof drive.getAllCollegeIds === 'function') {
    return drive.getAllCollegeIds();
  }
  const ids = new Set();
  if (drive.college) {
    ids.add((drive.college._id || drive.college).toString());
  }
  if (Array.isArray(drive.colleges)) {
    for (const c of drive.colleges) {
      if (c) ids.add((c._id || c).toString());
    }
  }
  return Array.from(ids);
};

const Drive = mongoose.model('Drive', driveSchema);

module.exports = Drive;

