const mongoose = require('mongoose');
const { Drive, Company, Student, Application } = require('../models');
const { notifyDrivePublished } = require('../utils/notificationService');
const { getEndOfDayIST } = require('../utils/pipelineService');
const { parseISTDateTime } = require('../utils/dateTime');
const { canStudentSeeDrive, studentVisibilityConditions } = require('../services/driveAudience');
const { evaluateOpenDrive, shouldAutoHide } = require('../services/openDriveGuard');
const { sanitizeRoundPlan } = require('../services/roundPlan');

/**
 * Helper to automatically close drives whose application deadline has passed & initialize pipeline
 * Auto-freeze strictly occurs when the current time is after the end of the deadline day in IST.
 */
const autoCloseExpiredDrives = async () => {
  try {
    const now = new Date();
    const candidateDrives = await Drive.find({
      $or: [
        { status: 'open' },
        { applicationsClosed: false },
      ],
    });

    for (const d of candidateDrives) {
      const deadlineEnd = getEndOfDayIST(d.lastDateToApply);
      if (deadlineEnd && now > deadlineEnd) {
        d.status = 'closed';
        d.applicationsClosed = true;
        if (!d.listFrozenAt) d.listFrozenAt = now;
        await d.save();

        // Initialize rounds and populate Round 1
        try {
          const { initializeDriveRoundsAndRound1 } = require('../utils/pipelineService');
          await initializeDriveRoundsAndRound1(d._id);
        } catch (pipeErr) {
          console.error(`Pipeline init error for drive ${d._id}:`, pipeErr.message);
        }
      }
    }
  } catch (error) {
    console.error('Error auto-closing expired drives:', error.message);
  }
};

/**
 * @desc    Create a new placement drive
 * @route   POST /api/drives
 * @access  Private (Admin only)
 */
const createDrive = async (req, res, next) => {
  try {
    const {
      company,
      role,
      packageLpa,
      location,
      minCgpa,
      maxBacklogs,
      allowedBranches,
      lastDateToApply,
      driveDate,
      status,
      requiredSkills,
      preferredSkills,
      colleges,
    } = req.body;

    // Validate company existence
    if (!company) {
      return res.status(400).json({
        success: false,
        message: 'Company ID is required',
      });
    }

    const companyExists = await Company.findById(company);
    if (!companyExists) {
      return res.status(404).json({
        success: false,
        message: 'Referenced company does not exist',
      });
    }

    // Process allowedBranches
    let branches = [];
    if (Array.isArray(allowedBranches)) {
      branches = allowedBranches.map((b) => b.trim().toUpperCase());
    } else if (typeof allowedBranches === 'string') {
      branches = allowedBranches
        .split(',')
        .map((b) => b.trim().toUpperCase())
        .filter(Boolean);
    }

    if (branches.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one allowed branch is required',
      });
    }

    const applyDeadline = getEndOfDayIST(lastDateToApply);
    const isPastDeadline = applyDeadline ? new Date() > applyDeadline : false;
    const driveStatus = isPastDeadline ? 'closed' : status || 'open';

    // Disallow linking recruiter job requirements or drive requests via direct drive creation
    if (req.body.jobRequirement || req.body.driveRequest) {
      return res.status(400).json({
        success: false,
        message: 'Direct drive creation cannot be linked to recruiter job requirements or drive requests. Recruiter-originated drives must follow the mutual approval workflow.',
      });
    }

    const collegeId = req.user.college?._id || req.user.college;

    const { sanitizeSkillList } = require('../services/ai');

    const drive = await Drive.create({
      college: collegeId,
      colleges: Array.isArray(colleges) && colleges.length > 0 ? colleges : (collegeId ? [collegeId] : []),
      company,
      jobRequirement: null,
      driveRequest: null,
      role: role.trim(),
      packageLpa: Number(packageLpa),
      location: location.trim(),
      minCgpa: minCgpa !== undefined ? Number(minCgpa) : 0,
      maxBacklogs: maxBacklogs !== undefined ? Number(maxBacklogs) : 0,
      requiredSkills: sanitizeSkillList(requiredSkills, 50),
      preferredSkills: sanitizeSkillList(preferredSkills, 50),
      allowedBranches: branches,
      lastDateToApply: applyDeadline,
      driveDate: parseISTDateTime(driveDate),
      status: driveStatus,
      isPublished: req.body.isPublished !== undefined ? Boolean(req.body.isPublished) : driveStatus === 'open',
      publishedAt: driveStatus === 'open' ? new Date() : null,
      applicationsClosed: isPastDeadline,
      listFrozenAt: isPastDeadline ? new Date() : null,
    });

    const populatedDrive = await Drive.findById(drive._id).populate('company');

    // Notify eligible students asynchronously (tracked in pending set, non-blocking HTTP response)
    if (populatedDrive.status === 'open') {
      notifyDrivePublished(populatedDrive).catch((err) => {
        console.error('Background notifyDrivePublished error:', err.message);
      });
    }

    res.status(201).json({
      success: true,
      message: 'Drive created successfully',
      drive: populatedDrive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Recruiter publishes an OPEN drive (any student on the platform may apply)
 * @route   POST /api/drives/open
 * @access  Private (Recruiter of a verified company). Off unless ENABLE_OPEN_DRIVES=true.
 */
const createOpenDrive = async (req, res, next) => {
  try {
    if (process.env.ENABLE_OPEN_DRIVES !== 'true') {
      return res.status(404).json({ success: false, message: 'Open hiring is not enabled yet' });
    }

    const companyId = req.user.company?._id || req.user.company;
    const company = companyId ? await Company.findById(companyId) : null;
    if (!company) {
      return res.status(403).json({ success: false, message: 'Your account is not linked to a company' });
    }
    if (!company.verified) {
      return res.status(403).json({
        success: false,
        message: 'Your company must be verified before you can post open drives',
      });
    }

    const {
      role, packageLpa, location, minCgpa, maxBacklogs, allowedBranches,
      lastDateToApply, driveDate, requiredSkills, preferredSkills, venueOrMeetingLink,
    } = req.body;

    if (!role || !String(role).trim() || !location || !String(location).trim()) {
      return res.status(400).json({ success: false, message: 'Role and location are required' });
    }
    if (packageLpa === undefined || Number.isNaN(Number(packageLpa)) || Number(packageLpa) < 0) {
      return res.status(400).json({ success: false, message: 'A valid package (LPA) is required' });
    }

    const branches = (Array.isArray(allowedBranches) ? allowedBranches : String(allowedBranches || '').split(','))
      .map((b) => String(b).trim().toUpperCase())
      .filter(Boolean);
    if (branches.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one allowed branch is required' });
    }

    const applyDeadline = getEndOfDayIST(lastDateToApply);
    const driveDateValue = parseISTDateTime(driveDate);
    if (!applyDeadline || !driveDateValue || Number.isNaN(driveDateValue.getTime())) {
      return res.status(400).json({ success: false, message: 'Last date to apply and drive date are required' });
    }
    if (new Date() > applyDeadline) {
      return res.status(400).json({ success: false, message: 'Last date to apply must be in the future' });
    }

    const planResult = sanitizeRoundPlan(req.body.roundPlan);
    if (planResult.error) {
      return res.status(400).json({ success: false, message: planResult.error });
    }

    const { sanitizeSkillList } = require('../services/ai');
    const skills = sanitizeSkillList(requiredSkills, 50);
    const preferred = sanitizeSkillList(preferredSkills, 50);

    // Safety rules: trusted companies publish instantly; suspicious or first-time posts wait for admin review
    const [postedLast24h, approvedBefore] = await Promise.all([
      Drive.countDocuments({
        company: company._id,
        audience: 'all_students',
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
      Drive.exists({ company: company._id, audience: 'all_students', 'moderation.status': 'live' }),
    ]);
    const verdict = evaluateOpenDrive({
      drive: { role, location, venueOrMeetingLink, requiredSkills: skills, preferredSkills: preferred, packageLpa },
      postedLast24h,
      hasApprovedOpenDrive: Boolean(approvedBefore),
    });
    const held = verdict.status === 'held';

    const drive = await Drive.create({
      audience: 'all_students',
      roundPlan: planResult.plan,
      moderation: { status: verdict.status, reasons: verdict.reasons },
      college: null,
      colleges: [],
      company: company._id,
      role: String(role).trim(),
      packageLpa: Number(packageLpa),
      location: String(location).trim(),
      venueOrMeetingLink: venueOrMeetingLink ? String(venueOrMeetingLink).trim() : '',
      mode: 'virtual',
      minCgpa: minCgpa !== undefined ? Number(minCgpa) : 0,
      maxBacklogs: maxBacklogs !== undefined ? Number(maxBacklogs) : 0,
      requiredSkills: skills,
      preferredSkills: preferred,
      allowedBranches: branches,
      lastDateToApply: applyDeadline,
      driveDate: driveDateValue,
      status: 'open',
      isPublished: !held,
      publishedAt: held ? null : new Date(),
    });

    res.status(201).json({
      success: true,
      held,
      message: held
        ? 'Submitted for a quick review. It goes live as soon as an admin approves it.'
        : 'Open drive published',
      drive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all drives (supports company & status filters; students only see open drives)
 * @route   GET /api/drives
 * @access  Private (Admin and Student)
 */
const getDrives = async (req, res, next) => {
  try {
    // 1. Automatically close any expired drives
    await autoCloseExpiredDrives();

    const { company, status, search } = req.query;
    const query = {};

    // College-based scoping for multi-tenant isolation
    if (req.user.role === 'tpo' || req.user.role === 'admin') {
      const collegeId = req.user.college?._id || req.user.college;
      if (collegeId) {
        query.$or = [{ college: collegeId }, { colleges: collegeId }];
      }
    } else if (req.user.role === 'student') {
      // Students only see open, published drives from their own college
      query.status = 'open';
      query.isPublished = { $ne: false };
      const studentCollegeId = req.user.college?._id || req.user.college;
      query.$or = studentVisibilityConditions(studentCollegeId);
    } else if (req.user.role === 'recruiter') {
      // Recruiters only see drives belonging to their own company
      const companyId = req.user.company?._id || req.user.company;
      if (companyId) {
        query.company = companyId;
      }
    } else if (req.user.role === 'superadmin') {
      // Superadmins can filter by specific status
      if (status) {
        query.status = status;
      }
    } else {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view drives',
      });
    }

    // Filter by company
    if (company && req.user.role !== 'recruiter') {
      if (mongoose.Types.ObjectId.isValid(company)) {
        query.company = company;
      } else {
        // Search company by name
        const matchingCompanies = await Company.find({
          name: { $regex: company.trim(), $options: 'i' },
        }).select('_id');
        query.company = { $in: matchingCompanies.map((c) => c._id) };
      }
    }

    // Search by role or location
    if (search && search.trim() !== '') {
      // Combine with $and so the college/audience scope set above is never overwritten
      const term = search.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { role: { $regex: term, $options: 'i' } },
            { location: { $regex: term, $options: 'i' } },
          ],
        },
      ];
    }

    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const total = await Drive.countDocuments(query);
    const drives = await Drive.find(query)
      .populate('company', 'name logoUrl industry website hrContact')
      .populate('college', 'name code city state contactEmail contactPhone')
      .populate('jobRequirement', 'title packageLpa selectionRounds')
      .sort({ driveDate: 1 })
      .skip(skip)
      .limit(limitNum);

    const formattedDrives = drives.map((d) => {
      const obj = d.toObject();
      if (req.user.role === 'student') {
        obj.isPublished = d.isPublished !== undefined ? d.isPublished : true;
      }
      return obj;
    });

    res.status(200).json({
      success: true,
      data: formattedDrives,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      count: formattedDrives.length,
      drives: formattedDrives,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get drives the logged-in student is eligible for
 * @route   GET /api/drives/eligible
 * @access  Private (Student only)
 */
const getEligibleDrives = async (req, res, next) => {
  try {
    // 1. Auto-close expired drives
    await autoCloseExpiredDrives();

    // 2. Fetch student profile
    const student = await Student.findOne({ user: req.user._id });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found',
      });
    }

    const now = new Date();

    // Eligibility criteria:
    // - college matches student's college
    // - status is 'open'
    // - lastDateToApply >= now
    // - minCgpa <= student.cgpa
    // - maxBacklogs >= student.backlogs
    // - student.branch is in drive's allowedBranches
    const studentCollegeId =
      student.college?._id || student.college || req.user.college?._id || req.user.college;

    const eligibleQuery = {
      status: 'open',
      isPublished: { $ne: false },
      minCgpa: { $lte: student.cgpa },
      maxBacklogs: { $gte: student.backlogs },
      allowedBranches: student.branch.toUpperCase(),
    };

    eligibleQuery.$or = studentVisibilityConditions(studentCollegeId);

    const drives = await Drive.find(eligibleQuery)
      .populate('company')
      .sort({ lastDateToApply: 1 });

    const { computeMatchScore, buildRuleBasedExplanation } = require('../services/ai');

    // Return matching drives whose deadline hasn't passed in IST, with applicationsClosed flag and match analysis
    let eligibleDrives = drives
      .filter((d) => {
        const deadlineEnd = getEndOfDayIST(d.lastDateToApply);
        return deadlineEnd && deadlineEnd >= now;
      })
      .map((d) => {
        const obj = d.toObject();
        obj.applicationsClosed = Boolean(d.applicationsClosed);
        // Normalize historical legacy drives (where isPublished is undefined in DB) to true under backward compatibility policy
        obj.isPublished = d.isPublished !== undefined ? d.isPublished : true;
        try {
          const matchResult = computeMatchScore(student, d);
          const whyRec = buildRuleBasedExplanation(matchResult, d.role);
          obj.match = {
            ...matchResult,
            whyRecommended: whyRec,
          };
          obj.whyRecommended = whyRec;
        } catch (_) {
          obj.match = null;
          obj.whyRecommended = null;
        }
        return obj;
      });

    // Handle sorting: recommended (best match score), package, or default (closest deadline)
    const sortParam = (req.query.sort || '').toLowerCase();
    if (sortParam === 'recommended') {
      eligibleDrives.sort((a, b) => {
        const scoreA = typeof a.match?.score === 'number' ? a.match.score : -1;
        const scoreB = typeof b.match?.score === 'number' ? b.match.score : -1;
        if (scoreB !== scoreA) {
          return scoreB - scoreA;
        }
        return new Date(a.lastDateToApply) - new Date(b.lastDateToApply);
      });
    } else if (sortParam === 'package') {
      eligibleDrives.sort((a, b) => (Number(b.packageLpa) || 0) - (Number(a.packageLpa) || 0));
    }

    const total = eligibleDrives.length;
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const paginatedDrives = eligibleDrives.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.status(200).json({
      success: true,
      data: paginatedDrives,
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      count: paginatedDrives.length,
      studentCriteria: {
        cgpa: student.cgpa,
        backlogs: student.backlogs,
        branch: student.branch,
      },
      drives: paginatedDrives,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single drive by ID
 * @route   GET /api/drives/:id
 * @access  Private (Admin and Student)
 */
const getDriveById = async (req, res, next) => {
  try {
    await autoCloseExpiredDrives();

    const drive = await Drive.findById(req.params.id).populate('company');

    if (!drive) {
      return res.status(404).json({
        success: false,
        message: 'Drive not found',
      });
    }

    // Role-based tenant scoping
    if (req.user.role !== 'superadmin') {
      const driveCollegeIds = drive.getAllCollegeIds ? drive.getAllCollegeIds() : Drive.getDriveCollegeIds(drive);
      if (req.user.role === 'tpo' || req.user.role === 'admin') {
        const userCollegeId = (req.user.college?._id || req.user.college)?.toString();
        if (!userCollegeId || !driveCollegeIds.includes(userCollegeId)) {
          return res.status(403).json({
            success: false,
            message: 'Not authorized to view drives from another college',
          });
        }
      } else if (req.user.role === 'recruiter') {
        const userCompanyId = (req.user.company?._id || req.user.company)?.toString();
        const driveCompanyId = (drive.company?._id || drive.company)?.toString();
        if (!userCompanyId || !driveCompanyId || userCompanyId !== driveCompanyId) {
          return res.status(403).json({
            success: false,
            message: 'Not authorized to view drives from another company',
          });
        }
      } else if (req.user.role === 'student') {
        const studentCollegeId = (req.student?.college?._id || req.student?.college || req.user.college?._id || req.user.college)?.toString();
        if (!canStudentSeeDrive(drive, studentCollegeId)) {
          return res.status(403).json({
            success: false,
            message: 'Not authorized to view drives from another college',
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      drive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update drive details
 * @route   PUT /api/drives/:id
 * @access  Private (Admin only)
 */
const updateDrive = async (req, res, next) => {
  try {
    const drive = await Drive.findById(req.params.id);

    if (!drive) {
      return res.status(404).json({
        success: false,
        message: 'Drive not found',
      });
    }

    // Role-based scoping: non-superadmin can only update their own college's drive
    if (req.user.role !== 'superadmin') {
      const driveCollegeIds = drive.getAllCollegeIds ? drive.getAllCollegeIds() : Drive.getDriveCollegeIds(drive);
      const userCollegeId = (req.user.college?._id || req.user.college)?.toString();
      if (!userCollegeId || !driveCollegeIds.includes(userCollegeId)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to manage drives for another college',
        });
      }
    }

    const {
      company,
      role,
      packageLpa,
      location,
      minCgpa,
      maxBacklogs,
      allowedBranches,
      lastDateToApply,
      driveDate,
      status,
      requiredSkills,
      preferredSkills,
      colleges,
    } = req.body;

    if (company) {
      const companyExists = await Company.findById(company);
      if (!companyExists) {
        return res.status(404).json({
          success: false,
          message: 'Referenced company does not exist',
        });
      }
      drive.company = company;
    }

    if (role !== undefined) drive.role = role.trim();
    if (packageLpa !== undefined) drive.packageLpa = Number(packageLpa);
    if (location !== undefined) drive.location = location.trim();
    if (minCgpa !== undefined) drive.minCgpa = Number(minCgpa);
    if (maxBacklogs !== undefined) drive.maxBacklogs = Number(maxBacklogs);

    if (requiredSkills !== undefined) {
      const { sanitizeSkillList } = require('../services/ai');
      drive.requiredSkills = sanitizeSkillList(requiredSkills, 50);
    }
    if (preferredSkills !== undefined) {
      const { sanitizeSkillList } = require('../services/ai');
      drive.preferredSkills = sanitizeSkillList(preferredSkills, 50);
    }
    if (Array.isArray(colleges)) {
      drive.colleges = colleges;
    }

    if (allowedBranches !== undefined) {
      if (Array.isArray(allowedBranches)) {
        drive.allowedBranches = allowedBranches.map((b) => b.trim().toUpperCase());
      } else if (typeof allowedBranches === 'string') {
        drive.allowedBranches = allowedBranches
          .split(',')
          .map((b) => b.trim().toUpperCase())
          .filter(Boolean);
      }
    }

    if (lastDateToApply !== undefined) {
      drive.lastDateToApply = getEndOfDayIST(lastDateToApply);
      // Auto-set closed if date has passed
      if (new Date() > drive.lastDateToApply) {
        drive.status = 'closed';
        drive.applicationsClosed = true;
        if (!drive.listFrozenAt) drive.listFrozenAt = new Date();
      }
    }

    if (driveDate !== undefined) drive.driveDate = parseISTDateTime(driveDate);

    // If explicit status passed and not expired
    if (status !== undefined) {
      if (status === 'open' && new Date() > drive.lastDateToApply) {
        return res.status(400).json({
          success: false,
          message: 'Cannot open a drive whose last date to apply has already passed',
        });
      }
      drive.status = status;
    }

    await drive.save();

    const updatedDrive = await Drive.findById(drive._id).populate('company');

    res.status(200).json({
      success: true,
      message: 'Drive updated successfully',
      drive: updatedDrive,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    TPO reopens applications for a closed/frozen drive
 * @route   PUT /api/drives/:id/reopen
 * @access  Private (TPO, Admin, Superadmin)
 */
const reopenDrive = async (req, res, next) => {
  try {
    const drive = await Drive.findById(req.params.id);
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Placement drive not found' });
    }

    // Authorization: Superadmin or same college TPO
    if (req.user.role !== 'superadmin') {
      const userCollegeId = (req.user.college?._id || req.user.college)?.toString();
      const driveCollegeId = (drive.college?._id || drive.college)?.toString();
      if (!userCollegeId || !driveCollegeId || userCollegeId !== driveCollegeId) {
        return res.status(403).json({ success: false, message: 'Not authorized to manage drives for another college' });
      }
    }

    // 1. Check if deadline has already passed (end of day in IST)
    const deadlineEnd = getEndOfDayIST(drive.lastDateToApply);
    if (deadlineEnd && new Date() > deadlineEnd) {
      return res.status(400).json({
        success: false,
        message: `Cannot reopen applications: The application deadline (${new Date(drive.lastDateToApply).toLocaleDateString()}) has already passed.`,
      });
    }

    // 2. Check if any round has started
    const { Round, RoundBatch, RoundParticipant } = require('../models');
    const rounds = await Round.find({ drive: drive._id });

    const roundIds = rounds.map((r) => r._id);
    const roundStarted = rounds.some(
      (r) => r.status === 'ongoing' || r.status === 'completed' || r.resultsPublished === true
    );

    const participantActionRecorded = await RoundParticipant.findOne({
      round: { $in: roundIds },
      $or: [
        { attendance: { $in: ['present', 'absent'] } },
        { result: { $in: ['cleared', 'rejected'] } },
      ],
    });

    if (roundStarted || participantActionRecorded) {
      return res.status(400).json({
        success: false,
        message: 'Cannot reopen applications: Recruitment rounds have already begun for this drive.',
      });
    }

    // 3. Reopen applications
    drive.applicationsClosed = false;
    drive.listFrozenAt = null;
    drive.status = 'open';
    await drive.save();

    // Clean up unstarted rounds, batches, and participants so pipeline re-initializes cleanly on next freeze
    if (roundIds.length > 0) {
      await RoundBatch.deleteMany({ round: { $in: roundIds } });
      await RoundParticipant.deleteMany({ round: { $in: roundIds } });
      await Round.deleteMany({ drive: drive._id });
    }

    const populated = await Drive.findById(drive._id).populate('company');

    res.status(200).json({
      success: true,
      message: 'Applications reopened successfully. Students can now apply until the deadline.',
      drive: populated,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete drive
 * @route   DELETE /api/drives/:id
 * @access  Private (Admin only)
 */
const deleteDrive = async (req, res, next) => {
  try {
    const drive = await Drive.findById(req.params.id);

    if (!drive) {
      return res.status(404).json({
        success: false,
        message: 'Drive not found',
      });
    }

    // Role-based scoping: non-superadmin can only delete their own college's drive
    if (req.user.role !== 'superadmin') {
      const driveCollegeIds = drive.getAllCollegeIds ? drive.getAllCollegeIds() : Drive.getDriveCollegeIds(drive);
      const userCollegeId = (req.user.college?._id || req.user.college)?.toString();
      if (!userCollegeId || !driveCollegeIds.includes(userCollegeId)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to delete drives for another college',
        });
      }
    }

    // Delete associated applications
    await Application.deleteMany({ drive: drive._id });

    // Delete drive
    await Drive.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Drive and its associated applications deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Recruiter-side college-wise recruitment applicant analytics for multi-college and single-college drives
 * @route   GET /api/drives/:id/applicant-analytics
 * @access  Private (Recruiter from hiring company, Superadmin, TPO from participating college)
 */
const getDriveApplicantAnalytics = async (req, res, next) => {
  try {
    const driveId = req.params.id || req.params.driveId;
    const drive = await Drive.findById(driveId).populate('company college colleges');
    if (!drive) {
      return res.status(404).json({ success: false, message: 'Drive not found' });
    }

    // Authorization: recruiter must belong to hiring company; superadmin allowed; TPO must be from participating college
    if (req.user.role === 'recruiter') {
      const recruiterCompId = (req.user.company?._id || req.user.company)?.toString();
      const driveCompId = (drive.company?._id || drive.company)?.toString();
      if (!recruiterCompId || !driveCompId || recruiterCompId !== driveCompId) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized: You can only view applicant analytics for your company drives',
        });
      }
    } else if (req.user.role === 'tpo' || req.user.role === 'admin') {
      const userColId = (req.user.college?._id || req.user.college)?.toString();
      const driveCollegeIds = [
        (drive.college?._id || drive.college)?.toString(),
        ...(Array.isArray(drive.colleges) ? drive.colleges.map((c) => (c._id || c).toString()) : []),
      ].filter(Boolean);
      if (!userColId || !driveCollegeIds.includes(userColId)) {
        return res.status(403).json({
          success: false,
          message: 'Not authorized: You can only view analytics for drives associated with your college',
        });
      }
    } else if (req.user.role !== 'superadmin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access recruitment applicant analytics',
      });
    }

    // 1. Resolve authoritative invited colleges
    const invitedCollegeMap = new Map();
    if (drive.college) {
      invitedCollegeMap.set(drive.college._id.toString(), {
        _id: drive.college._id.toString(),
        name: drive.college.name,
        code: drive.college.code || '',
        city: drive.college.city || '',
        state: drive.college.state || '',
      });
    }
    if (Array.isArray(drive.colleges)) {
      for (const col of drive.colleges) {
        if (col && col._id) {
          invitedCollegeMap.set(col._id.toString(), {
            _id: col._id.toString(),
            name: col.name,
            code: col.code || '',
            city: col.city || '',
            state: col.state || '',
          });
        }
      }
    }

    // 2. Fetch all applications for this drive
    const applications = await Application.find({ drive: drive._id })
      .populate({
        path: 'student',
        populate: [
          { path: 'user', select: 'name email phone' },
          { path: 'college', select: 'name code city state' },
        ],
      })
      .sort({ createdAt: -1 })
      .lean();

    // 3. Initialize metrics per invited college
    const collegeAnalytics = {};
    for (const [colId, colMeta] of invitedCollegeMap.entries()) {
      collegeAnalytics[colId] = {
        collegeId: colId,
        collegeName: colMeta.name,
        collegeCode: colMeta.code,
        city: colMeta.city,
        state: colMeta.state,
        totalApplications: 0,
        uniqueApplicants: 0,
        uniqueStudentSet: new Set(),
        statuses: {
          applied: 0,
          shortlisted: 0,
          interview: 0,
          selected: 0,
          rejected: 0,
        },
        branches: {},
        cgpaSum: 0,
        cgpaCount: 0,
      };
    }

    // Track overall drive metrics
    const overallUniqueStudentSet = new Set();
    const overallStatuses = {
      applied: 0,
      shortlisted: 0,
      interview: 0,
      selected: 0,
      rejected: 0,
    };

    // 4. Process applications
    const transformedApplicants = [];

    for (const app of applications) {
      const student = app.student;
      if (!student) continue;

      const studentId = student._id.toString();
      const studentCollege = student.college;
      const studentCollegeId = (studentCollege?._id || studentCollege)?.toString();

      overallUniqueStudentSet.add(studentId);
      if (overallStatuses[app.status] !== undefined) {
        overallStatuses[app.status]++;
      }

      // If the student's college is one of the invited colleges (or dynamic fallback)
      if (studentCollegeId) {
        if (!collegeAnalytics[studentCollegeId]) {
          const cName = studentCollege?.name || 'Affiliated College';
          collegeAnalytics[studentCollegeId] = {
            collegeId: studentCollegeId,
            collegeName: cName,
            collegeCode: studentCollege?.code || '',
            city: studentCollege?.city || '',
            state: studentCollege?.state || '',
            totalApplications: 0,
            uniqueApplicants: 0,
            uniqueStudentSet: new Set(),
            statuses: { applied: 0, shortlisted: 0, interview: 0, selected: 0, rejected: 0 },
            branches: {},
            cgpaSum: 0,
            cgpaCount: 0,
          };
        }

        const colStat = collegeAnalytics[studentCollegeId];
        colStat.totalApplications++;
        colStat.uniqueStudentSet.add(studentId);

        if (colStat.statuses[app.status] !== undefined) {
          colStat.statuses[app.status]++;
        }

        if (student.branch) {
          colStat.branches[student.branch] = (colStat.branches[student.branch] || 0) + 1;
        }

        if (student.cgpa !== undefined && student.cgpa !== null && !isNaN(student.cgpa)) {
          colStat.cgpaSum += Number(student.cgpa);
          colStat.cgpaCount++;
        }
      }

      transformedApplicants.push({
        _id: app._id,
        applicationId: app._id,
        studentId: student._id,
        name: student.user?.name || 'Candidate',
        email: student.user?.email || '',
        phone: student.user?.phone || student.phone || '',
        enrollmentNo: student.enrollmentNo || '',
        branch: student.branch || '',
        cgpa: student.cgpa ?? null,
        collegeId: studentCollegeId || null,
        collegeName: studentCollege?.name || collegeAnalytics[studentCollegeId]?.collegeName || 'N/A',
        status: app.status,
        appliedAt: app.createdAt,
        resumeUrl: app.resumeUrl || student.resumeUrl || null,
        snapshotResume: app.snapshotResume || null,
      });
    }

    // Finalize college array
    const collegesReport = Object.values(collegeAnalytics).map((col) => {
      const uniqueCount = col.uniqueStudentSet.size;
      const avgCgpa = col.cgpaCount > 0 ? Math.round((col.cgpaSum / col.cgpaCount) * 100) / 100 : null;
      const selectionRate = uniqueCount > 0 ? Math.round((col.statuses.selected / uniqueCount) * 1000) / 10 : 0;
      return {
        collegeId: col.collegeId,
        collegeName: col.collegeName,
        collegeCode: col.collegeCode,
        city: col.city,
        state: col.state,
        totalApplications: col.totalApplications,
        uniqueApplicants: uniqueCount,
        statuses: col.statuses,
        branches: col.branches,
        averageCgpa: avgCgpa,
        selectionRate,
      };
    });

    // Sort colleges by unique applicants descending
    collegesReport.sort((a, b) => b.uniqueApplicants - a.uniqueApplicants);

    // Apply filtering and pagination to applicant list
    const filterCollegeId = req.query.collegeId;
    const filterStatus = req.query.status;
    const search = (req.query.search || '').toLowerCase().trim();

    let filteredApplicants = transformedApplicants;

    if (filterCollegeId && filterCollegeId !== 'all') {
      filteredApplicants = filteredApplicants.filter((a) => a.collegeId === filterCollegeId);
    }

    if (filterStatus && filterStatus !== 'all') {
      filteredApplicants = filteredApplicants.filter((a) => a.status === filterStatus);
    }

    if (search) {
      filteredApplicants = filteredApplicants.filter((a) => {
        return (
          a.name.toLowerCase().includes(search) ||
          a.enrollmentNo.toLowerCase().includes(search) ||
          a.branch.toLowerCase().includes(search) ||
          a.email.toLowerCase().includes(search) ||
          a.collegeName.toLowerCase().includes(search)
        );
      });
    }

    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
    const totalCount = filteredApplicants.length;
    const totalPages = Math.ceil(totalCount / limit) || 1;
    const paginatedApplicants = filteredApplicants.slice((page - 1) * limit, page * limit);

    res.status(200).json({
      success: true,
      drive: {
        _id: drive._id,
        role: drive.role,
        companyName: drive.company?.name || 'Company',
        status: drive.status,
        driveDate: drive.driveDate,
        packageLpa: drive.packageLpa,
        allowedBranches: drive.allowedBranches,
      },
      summary: {
        totalApplications: applications.length,
        uniqueApplicants: overallUniqueStudentSet.size,
        invitedCollegesCount: invitedCollegeMap.size,
        participatingCollegesCount: collegesReport.filter((c) => c.totalApplications > 0).length,
        statuses: overallStatuses,
      },
      colleges: collegesReport,
      applicants: paginatedApplicants,
      pagination: {
        total: totalCount,
        page,
        limit,
        pages: totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Tells the recruiter UI whether open hiring is available for this account
 * @route   GET /api/drives/open/status
 * @access  Private (Recruiter)
 */
const getOpenDriveStatus = async (req, res, next) => {
  try {
    const enabled = process.env.ENABLE_OPEN_DRIVES === 'true';
    const companyId = req.user.company?._id || req.user.company;
    const company = enabled && companyId ? await Company.findById(companyId).select('verified') : null;
    res.status(200).json({ success: true, enabled, companyVerified: Boolean(company?.verified) });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Student reports an open drive; enough distinct reports hide it for review
 * @route   POST /api/drives/:id/report
 * @access  Private (Student)
 */
const reportDrive = async (req, res, next) => {
  try {
    const student = await Student.findOne({ user: req.user._id });
    if (!student) return res.status(404).json({ success: false, message: 'Student profile not found' });

    const drive = await Drive.findById(req.params.id);
    if (!drive || drive.audience !== 'all_students') {
      return res.status(404).json({ success: false, message: 'Drive not found' });
    }
    if ((drive.reports || []).some((r) => String(r.student) === String(student._id))) {
      return res.status(200).json({ success: true, message: 'You have already reported this drive' });
    }

    const reason = String(req.body.reason || '').trim().slice(0, 300);
    drive.reports.push({ student: student._id, reason });

    let hidden = false;
    if (shouldAutoHide(drive.reports) && drive.moderation.status === 'live') {
      drive.isPublished = false;
      drive.moderation.status = 'held';
      if (!drive.moderation.reasons.includes('reported')) drive.moderation.reasons.push('reported');
      hidden = true;
    }
    await drive.save();

    res.status(200).json({ success: true, hidden, message: 'Thanks. We will review this drive.' });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Open drives waiting for admin review (oldest first)
 * @route   GET /api/drives/moderation/queue
 * @access  Private (Superadmin)
 */
const getModerationQueue = async (req, res, next) => {
  try {
    const drives = await Drive.find({ audience: 'all_students', 'moderation.status': 'held' })
      .populate('company', 'name website industry verified')
      .sort({ createdAt: 1 })
      .lean();
    res.status(200).json({
      success: true,
      count: drives.length,
      drives: drives.map((d) => ({ ...d, reportCount: (d.reports || []).length })),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Approve or reject a held open drive
 * @route   PUT /api/drives/:id/moderation
 * @access  Private (Superadmin)
 */
const reviewOpenDrive = async (req, res, next) => {
  try {
    const { action } = req.body;
    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: "Action must be 'approve' or 'reject'" });
    }
    const drive = await Drive.findById(req.params.id);
    if (!drive || drive.audience !== 'all_students') {
      return res.status(404).json({ success: false, message: 'Open drive not found' });
    }

    drive.moderation.reviewedBy = req.user._id;
    drive.moderation.reviewedAt = new Date();
    if (action === 'approve') {
      drive.moderation.status = 'live';
      drive.isPublished = true;
      if (!drive.publishedAt) drive.publishedAt = new Date();
      drive.reports = []; // cleared once an admin has looked at it
    } else {
      drive.moderation.status = 'rejected';
      drive.isPublished = false;
      drive.status = 'closed';
      drive.applicationsClosed = true;
    }
    await drive.save();
    res.status(200).json({ success: true, message: action === 'approve' ? 'Drive approved' : 'Drive rejected', drive });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createOpenDrive,
  getOpenDriveStatus,
  reportDrive,
  getModerationQueue,
  reviewOpenDrive,
  createDrive,
  getDrives,
  getEligibleDrives,
  getDriveById,
  updateDrive,
  deleteDrive,
  autoCloseExpiredDrives,
  reopenDrive,
  getDriveApplicantAnalytics,
};

