/**
 * testBulkDemoData.js
 *
 * Automated verification test suite for bulkDemoData.js.
 * Uses local test database: mongodb://127.0.0.1:27017/placement_bulk_test
 *
 * Verifies:
 * 1. Database Safety: Refusal of non-dev/test databases (including remote Atlas and 'placement_management').
 * 2. Confirmation Guard: Writing without --confirm-db=<exact_db> is strictly refused.
 * 3. Email Guard: Strict refusal and exit(1) when EMAIL_MODE !== 'console'.
 * 4. Dry Run Safety: Dry-run preview writes 0 records to the database.
 * 5. Apply & Idempotency: Running apply twice produces identical document counts (zero duplicates).
 * 6. Reset Isolation: Reset deletes ONLY bulk demo records, preserving non-demo records intact.
 * 7. Data Validity & Distribution:
 *    - 18 colleges (3 tiers across ~10 states)
 *    - 50-60 students per college (~1000 total)
 *    - CGPA normal distribution (mean ~7.4, sd ~0.8, range [5.0, 9.7])
 *    - Placement rates match realistic tier targets (premier 80-90%, mid 60-70%, tier-3 35-50%)
 *    - Package range strictly spans 3.2 to 28.0 LPA with right-skewed outliers
 *    - All 8 DriveRequest lifecycle statuses present
 *    - Drives in all states (open, closed, applications closed, multi-college, unpublished)
 *    - Platform test round scenarios (live, future, results pending, results published)
 *    - Resume Studio artifacts, reviews, cover letters, and application resumeSnapshots
 */

const mongoose = require('mongoose');
const { spawnSync } = require('child_process');
const path = require('path');
const { parseMongoUri } = require('../utils/seedGuard');
const { runBulkSeed, resetBulkData, validateBulkDatabase } = require('../scripts/bulkDemoData');
const {
  User,
  College,
  Company,
  Student,
  JobRequirement,
  DriveRequest,
  Drive,
  Application,
  Round,
  Question,
  RoundParticipant,
  TestAttempt,
  Placement,
  Resume,
  ResumeVersion,
  ResumeReview,
  CoverLetter,
  Notification,
  EmailLog,
  ChatLog,
  MockInterviewSession,
} = require('../models');

const TEST_URI = process.env.MONGO_URI_BULK_TEST || 'mongodb://127.0.0.1:27017/placement_bulk_test';
const TEST_DB_NAME = parseMongoUri(TEST_URI).database || 'placement_bulk_test';
const TEST_PASSWORD = 'DemoBulkTestPassword123!';

const runTests = async () => {
  console.log('================================================================');
  console.log('       BULK DEMO DATA LOADER VERIFICATION TEST SUITE             ');
  console.log('================================================================');
  console.log(`Target Test DB: ${TEST_URI}\n`);

  let passed = 0;
  let failed = 0;

  const assert = (condition, desc) => {
    if (condition) {
      console.log(`  [PASS] ${desc}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${desc}`);
      failed++;
    }
  };

  try {
    // -------------------------------------------------------------
    // TEST 1: DATABASE SAFETY GUARDS
    // -------------------------------------------------------------
    console.log('--- TEST 1: Database Safety Guards ---');

    // 1A. Refuse production DB name 'placement_management'
    let prodRefused = false;
    try {
      validateBulkDatabase('mongodb://127.0.0.1:27017/placement_management', 'placement_management', true);
    } catch (err) {
      prodRefused = true;
      assert(err.message.includes('FATAL SAFETY REFUSAL'), 'Explicitly refuses "placement_management" database');
    }
    assert(prodRefused, 'validateBulkDatabase throws on placement_management');

    // 1B. Refuse database name not ending with _demo, _dev, or _test
    let unallowedRefused = false;
    try {
      validateBulkDatabase('mongodb://127.0.0.1:27017/placement_prod_backup', 'placement_prod_backup', true);
    } catch (err) {
      unallowedRefused = true;
      assert(err.message.includes('FATAL SAFETY REFUSAL'), 'Refuses database not ending in _demo, _dev, or _test');
    }
    assert(unallowedRefused, 'validateBulkDatabase throws on unapproved db name');

    // 1C. Refuse remote Atlas cluster
    let remoteRefused = false;
    try {
      validateBulkDatabase('mongodb+srv://user:secret@cluster0.demo.mongodb.net/placement_demo', 'placement_demo', true);
    } catch (err) {
      remoteRefused = true;
      assert(err.message.toLowerCase().includes('refus') || err.message.includes('Atlas'), 'Refuses remote Atlas MongoDB connection');
    }
    assert(remoteRefused, 'validateBulkDatabase throws on remote Atlas database');

    // 1D. Require --confirm-db=<exact_db> when apply is true
    let confirmRefused = false;
    try {
      validateBulkDatabase(TEST_URI, 'wrong_db_name', true);
    } catch (err) {
      confirmRefused = true;
      assert(err.message.includes('FATAL CONFIRMATION ERROR'), 'Refuses write when --confirm-db does not match target database');
    }
    assert(confirmRefused, 'validateBulkDatabase throws on mismatched confirm-db');

    // 1E. Accept valid local DB ending in _test with matching confirmDb
    let validAccepted = false;
    try {
      validateBulkDatabase(TEST_URI, TEST_DB_NAME, true);
      validAccepted = true;
    } catch (_) {
      validAccepted = false;
    }
    assert(validAccepted, 'validateBulkDatabase accepts local database ending in _test with matching confirm-db');

    // -------------------------------------------------------------
    // TEST 2: EMAIL MODE ENFORCEMENT
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Email Mode Enforcement ---');

    assert(process.env.EMAIL_MODE === 'console', 'EMAIL_MODE runtime variable is forced to "console"');

    const scriptPath = path.join(__dirname, '../scripts/bulkDemoData.js');
    const childProc = spawnSync(process.execPath, [scriptPath], {
      env: { ...process.env, EMAIL_MODE: 'smtp' },
      encoding: 'utf8',
    });

    assert(childProc.status === 1, `Subprocess with EMAIL_MODE=smtp exits with code 1 (got: ${childProc.status})`);
    assert(
      (childProc.stderr && childProc.stderr.includes('EMAIL_MODE must be "console"')) ||
      (childProc.stdout && childProc.stdout.includes('EMAIL_MODE must be "console"')),
      'Subprocess prints fatal error refusing non-console EMAIL_MODE'
    );

    // -------------------------------------------------------------
    // TEST 3: DRY RUN SAFETY (Writes 0 records)
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Dry Run Mode Safety ---');

    await mongoose.connect(TEST_URI);

    // Clean test DB before dry run test
    await resetBulkData({ mongoUri: TEST_URI, confirmDb: TEST_DB_NAME, isApply: true, skipDisconnect: true });

    const dryRunResult = await runBulkSeed({
      mongoUri: TEST_URI,
      isApply: false,
      password: TEST_PASSWORD,
      skipDisconnect: true,
    });

    assert(dryRunResult.dryRun === true, 'runBulkSeed reports dryRun: true');
    assert(dryRunResult.summaryPlan.Colleges === 18, 'Dry run plans 18 colleges');
    assert(dryRunResult.summaryPlan.Students >= 900, 'Dry run plans ~1,000 students');

    // Verify 0 records were written to DB
    const colCountAfterDry = await College.countDocuments({ demoSet: 'bulk' });
    const userCountAfterDry = await User.countDocuments({ demoSet: 'bulk' });
    const driveCountAfterDry = await Drive.countDocuments({ demoSet: 'bulk' });

    assert(colCountAfterDry === 0, 'Zero colleges written during dry run');
    assert(userCountAfterDry === 0, 'Zero users written during dry run');
    assert(driveCountAfterDry === 0, 'Zero drives written during dry run');

    // -------------------------------------------------------------
    // TEST 4: APPLY WRITES & IDEMPOTENCY
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Apply Writes & Idempotency ---');

    console.log('Running First Apply Execution...');
    const run1 = await runBulkSeed({
      mongoUri: TEST_URI,
      confirmDb: TEST_DB_NAME,
      isApply: true,
      password: TEST_PASSWORD,
      skipDisconnect: true,
    });

    const c1 = run1.actualInsertedCounts;
    assert(c1.Colleges === 18, `Seeded exactly 18 colleges (got: ${c1.Colleges})`);
    assert(c1.Users >= 1000, `Seeded >= 1000 users (got: ${c1.Users})`);
    assert(c1.Students >= 900 && c1.Students <= 1100, `Seeded ~1000 students (got: ${c1.Students})`);
    assert(c1.Companies === 22, `Seeded exactly 22 companies (got: ${c1.Companies})`);
    assert(c1.JobRequirements === 50, `Seeded 50 job requirements (got: ${c1.JobRequirements})`);
    assert(c1.DriveRequests >= 60, `Seeded drive requests in all statuses (got: ${c1.DriveRequests})`);
    assert(c1.Drives === 55, `Seeded 55 drives (got: ${c1.Drives})`);
    assert(c1.Applications >= 1000, `Seeded >= 1000 applications (got: ${c1.Applications})`);
    assert(c1.Placements >= 500, `Seeded >= 500 placements (got: ${c1.Placements})`);
    assert(c1.Resumes === 120, `Seeded exactly 120 student resumes (got: ${c1.Resumes})`);
    assert(c1.ResumeVersions === 40, `Seeded 40 AI-tailored resume versions (got: ${c1.ResumeVersions})`);
    assert(c1.ResumeReviews === 30, `Seeded 30 TPO resume reviews (got: ${c1.ResumeReviews})`);
    assert(c1.CoverLetters === 40, `Seeded 40 cover letters (got: ${c1.CoverLetters})`);

    // Verify Idempotency: Second Apply run must yield identical counts
    console.log('\nRunning Second Apply Execution (Verifying Idempotency)...');
    const run2 = await runBulkSeed({
      mongoUri: TEST_URI,
      confirmDb: TEST_DB_NAME,
      isApply: true,
      password: TEST_PASSWORD,
      skipDisconnect: true,
    });

    const c2 = run2.actualInsertedCounts;
    let countsIdentical = true;
    for (const key of Object.keys(c1)) {
      if (c1[key] !== c2[key]) {
        console.error(`Count mismatch on ${key}: run1=${c1[key]} vs run2=${c2[key]}`);
        countsIdentical = false;
      }
    }
    assert(countsIdentical, 'Zero duplicate documents created on second run: counts are 100% identical');

    // -------------------------------------------------------------
    // TEST 5: RESET ISOLATION (Preserves Non-Demo Records)
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Reset Isolation & Preservation of Non-Demo Data ---');

    // Insert non-demo canary record
    await User.deleteOne({ email: 'canary.permanent@testorg.example' });
    const canaryUser = await User.create({
      name: 'Non Demo Permanent Canary',
      email: 'canary.permanent@testorg.example',
      password: 'NonDemoPassword123!',
      role: 'student',
      isApproved: true,
      isEmailVerified: true,
      isDemo: false, // NOT DEMO
      demoSet: null,
    });
    assert(canaryUser._id != null, 'Created non-demo canary record in database');

    // Run Reset with Apply
    await resetBulkData({
      mongoUri: TEST_URI,
      confirmDb: TEST_DB_NAME,
      isApply: true,
      skipDisconnect: true,
    });

    // Verify all bulk demo records removed
    const demoColleges = await College.countDocuments({ isDemo: true, demoSet: 'bulk' });
    const demoUsers = await User.countDocuments({ isDemo: true, demoSet: 'bulk' });
    const demoDrives = await Drive.countDocuments({ isDemo: true, demoSet: 'bulk' });
    const demoStudents = await Student.countDocuments({ isDemo: true, demoSet: 'bulk' });

    assert(demoColleges === 0, `All bulk demo colleges deleted (count: ${demoColleges})`);
    assert(demoUsers === 0, `All bulk demo users deleted (count: ${demoUsers})`);
    assert(demoDrives === 0, `All bulk demo drives deleted (count: ${demoDrives})`);
    assert(demoStudents === 0, `All bulk demo students deleted (count: ${demoStudents})`);

    // Verify Non-Demo Canary record was PRESERVED
    const preserved = await User.findOne({ email: 'canary.permanent@testorg.example' });
    assert(preserved !== null, 'Non-demo canary record is completely PRESERVED');
    assert(preserved.name === 'Non Demo Permanent Canary', 'Canary document data is intact');

    // Clean up canary
    await User.deleteOne({ _id: canaryUser._id });

    // -------------------------------------------------------------
    // TEST 6: DATA VALIDITY & DISTRIBUTIONS
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Data Validity, Distributions & Realism ---');

    // Re-seed dataset for distribution checks
    await runBulkSeed({
      mongoUri: TEST_URI,
      confirmDb: TEST_DB_NAME,
      isApply: true,
      password: TEST_PASSWORD,
      skipDisconnect: true,
    });

    // 6A. Verify Colleges: 18 colleges (5 premier, 7 mid, 6 tier-3 across ~10 states)
    const colleges = await College.find({ demoSet: 'bulk' }).lean();
    assert(colleges.length === 18, `College count is 18 (got: ${colleges.length})`);
    const states = new Set(colleges.map((c) => c.state));
    assert(states.size >= 8, `Colleges span ${states.size} Indian states (expected >= 8)`);

    // 6B. Verify Students per College: 50-60 students per college
    const students = await Student.find({ demoSet: 'bulk' }).populate('college').lean();
    assert(students.length >= 900 && students.length <= 1100, `Total student count: ${students.length}`);

    const countByCollege = {};
    for (const s of students) {
      const cId = s.college._id.toString();
      countByCollege[cId] = (countByCollege[cId] || 0) + 1;
    }
    const studentCounts = Object.values(countByCollege);
    const minPerCollege = Math.min(...studentCounts);
    const maxPerCollege = Math.max(...studentCounts);
    assert(
      minPerCollege >= 50 && maxPerCollege <= 60,
      `Students per college strictly between 50 and 60 (min: ${minPerCollege}, max: ${maxPerCollege})`
    );

    // 6C. Verify CGPA Normal Distribution (mean ~7.4, sd ~0.8, range [5.0, 9.7])
    const cgpas = students.map((s) => s.cgpa);
    const minCgpa = Math.min(...cgpas);
    const maxCgpa = Math.max(...cgpas);
    assert(minCgpa >= 5.0 && maxCgpa <= 9.7, `All CGPAs within [5.0, 9.7] (min: ${minCgpa}, max: ${maxCgpa})`);

    const sumCgpa = cgpas.reduce((a, b) => a + b, 0);
    const meanCgpa = sumCgpa / cgpas.length;
    const variance = cgpas.reduce((acc, val) => acc + Math.pow(val - meanCgpa, 2), 0) / cgpas.length;
    const sdCgpa = Math.sqrt(variance);

    assert(meanCgpa >= 7.1 && meanCgpa <= 7.7, `CGPA mean is ~7.4 (actual: ${meanCgpa.toFixed(2)})`);
    assert(sdCgpa >= 0.6 && sdCgpa <= 1.0, `CGPA standard deviation is ~0.8 (actual: ${sdCgpa.toFixed(2)})`);

    // 6D. Verify Backlogs: ~25% backlog history
    const withBacklogs = students.filter((s) => s.backlogs > 0);
    const backlogPct = (withBacklogs.length / students.length) * 100;
    assert(backlogPct >= 18 && backlogPct <= 32, `Backlog history rate is ~25% (actual: ${backlogPct.toFixed(1)}%)`);

    // 6E. Verify Tier Placement Rates:
    // Premier: 80-90% placed
    // Mid: 60-70% placed
    // Tier-3: 35-50% placed
    const placements = await Placement.find({ demoSet: 'bulk' }).lean();
    const placedSet = new Set(placements.map((p) => p.student.toString()));

    const premierStudents = students.filter((s) => ['BULK-ANIT', 'BULK-VIAT', 'BULK-IDIT', 'BULK-MNIE', 'BULK-KITS'].includes(s.college.code));
    const midStudents = students.filter((s) => ['BULK-SIEP', 'BULK-NECV', 'BULK-DCER', 'BULK-KEIB', 'BULK-VITB', 'BULK-CIEM', 'BULK-PCTK'].includes(s.college.code));
    const tier3Students = students.filter((s) => ['BULK-GVIT', 'BULK-MECJ', 'BULK-SITD', 'BULK-SCEJ', 'BULK-GIEN', 'BULK-BECG'].includes(s.college.code));

    const premierPlacedPct = (premierStudents.filter((s) => placedSet.has(s._id.toString())).length / premierStudents.length) * 100;
    const midPlacedPct = (midStudents.filter((s) => placedSet.has(s._id.toString())).length / midStudents.length) * 100;
    const tier3PlacedPct = (tier3Students.filter((s) => placedSet.has(s._id.toString())).length / tier3Students.length) * 100;

    assert(premierPlacedPct >= 80 && premierPlacedPct <= 90, `Premier tier placement rate: ${premierPlacedPct.toFixed(1)}% (target: 80-90%)`);
    assert(midPlacedPct >= 60 && midPlacedPct <= 70, `Mid tier placement rate: ${midPlacedPct.toFixed(1)}% (target: 60-70%)`);
    assert(tier3PlacedPct >= 35 && tier3PlacedPct <= 50, `Tier-3 placement rate: ${tier3PlacedPct.toFixed(1)}% (target: 35-50%)`);

    // 6F. Verify Package Range: 3.2 to 28.0 LPA
    const packages = placements.map((p) => p.packageLpa);
    const minPkg = Math.min(...packages);
    const maxPkg = Math.max(...packages);
    assert(minPkg >= 3.2, `Minimum placement package >= 3.2 LPA (actual min: ${minPkg} LPA)`);
    assert(maxPkg <= 28.0 && maxPkg >= 20.0, `Maximum placement package reaches high outliers up to 28.0 LPA (actual max: ${maxPkg} LPA)`);

    // 6G. Verify DriveRequest Lifecycle Statuses: all 8 statuses present
    const reqs = await DriveRequest.find({ demoSet: 'bulk' }).lean();
    const reqStatuses = new Set(reqs.map((r) => r.status));
    const expectedStatuses = ['pending', 'accepted', 'rejected', 'reschedule_proposed', 'recruiter_confirmed', 'scheduled', 'completed', 'cancelled'];
    const allStatusesPresent = expectedStatuses.every((st) => reqStatuses.has(st));
    assert(allStatusesPresent, `DriveRequests cover all 8 lifecycle statuses: [${expectedStatuses.join(', ')}]`);

    // 6H. Verify Drives in All States
    const drives = await Drive.find({ demoSet: 'bulk' }).lean();
    const hasOpen = drives.some((d) => d.status === 'open' && d.isPublished && !d.applicationsClosed);
    const hasClosed = drives.some((d) => d.status === 'closed' && d.isPublished);
    const hasFrozen = drives.some((d) => d.status === 'open' && d.applicationsClosed && d.listFrozenAt);
    const hasUnpublished = drives.some((d) => d.isPublished === false);
    const hasMultiCollege = drives.some((d) => Array.isArray(d.colleges) && d.colleges.length > 1);

    assert(hasOpen, 'Has open published drives with active applications');
    assert(hasClosed, 'Has completed closed past drives');
    assert(hasFrozen, 'Has drives with applications closed and list frozen');
    assert(hasUnpublished, 'Has explicitly unpublished drives (isPublished: false)');
    assert(hasMultiCollege, 'Has multi-college drives');

    // 6I. Verify Platform Test Rounds (4 Scenarios)
    const testRounds = await Round.find({ deliveryMode: 'platform_test', demoSet: 'bulk' }).lean();
    const now = new Date();
    const hasLiveRound = testRounds.some((r) => r.testWindowStart <= now && r.testWindowEnd >= now);
    const hasFutureRound = testRounds.some((r) => r.testWindowStart > now);
    const hasPendingResultsRound = testRounds.some((r) => r.testWindowEnd < now && r.resultsPublished === false);
    const hasPublishedResultsRound = testRounds.some((r) => r.testWindowEnd < now && r.resultsPublished === true);

    assert(hasLiveRound, 'Platform test: Live now round verified');
    assert(hasFutureRound, 'Platform test: Future scheduled round verified');
    assert(hasPendingResultsRound, 'Platform test: Completed results pending round verified');
    assert(hasPublishedResultsRound, 'Platform test: Completed published results round verified');

    // 6J. Verify Resume Studio & Application resumeSnapshots
    const resumes = await Resume.find({ demoSet: 'bulk' }).lean();
    const primaryResumes = resumes.filter((r) => r.isPrimary);
    const draftResumes = resumes.filter((r) => r.draftUpdatedAt != null);
    const archivedResumes = resumes.filter((r) => r.archived);
    const trashedResumes = resumes.filter((r) => r.deleted);

    assert(primaryResumes.length > 0, 'Resume Studio: has primary resumes');
    assert(draftResumes.length > 0, 'Resume Studio: has draft resumes');
    assert(archivedResumes.length > 0, 'Resume Studio: has archived resumes');
    assert(trashedResumes.length > 0, 'Resume Studio: has trashed resumes');

    const appSnapshots = await Application.find({ 'resumeSnapshot.data': { $ne: null }, demoSet: 'bulk' }).lean();
    assert(appSnapshots.length > 0, `Applications with populated resumeSnapshot: ${appSnapshots.length}`);

    // Clean up test DB at end of test suite
    await resetBulkData({ mongoUri: TEST_URI, confirmDb: TEST_DB_NAME, isApply: true, skipDisconnect: true });

    console.log('\n======================================================');
    console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
    console.log('======================================================\n');

    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Fatal test error:', err);
    try {
      await mongoose.disconnect();
    } catch (_) {}
    process.exit(1);
  }
};

runTests();
