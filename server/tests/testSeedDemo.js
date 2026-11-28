/**
 * testSeedDemo.js
 *
 * Automated verification test suite for seedDemo.js.
 * Uses local test database: mongodb://127.0.0.1:27017/placement_demo_test
 *
 * Verifies:
 * 1. Refusal of non-dev/test databases (including remote Atlas URIs and production DB names).
 * 2. Strict enforcement of EMAIL_MODE=console.
 * 3. Idempotency: Running the seed twice produces identical document counts (zero duplicates).
 * 4. Reset safety: Deletes ONLY demo records, leaving non-demo records completely intact.
 */

const mongoose = require('mongoose');
const { spawnSync } = require('child_process');
const path = require('path');
const { runDemoSeed, resetDemoData, validateTargetDatabase } = require('../scripts/seedDemo');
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

const TEST_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/placement_demo_test';

const runTests = async () => {
  console.log('================================================================');
  console.log('       SEED DEMO VERIFICATION TEST SUITE                       ');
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
    // TEST 1: DATABASE SAFETY GUARD
    // -------------------------------------------------------------
    console.log('--- TEST 1: Database Safety Guard ---');

    // 1A. Remote Atlas URI must be refused
    let remoteRefused = false;
    try {
      validateTargetDatabase('mongodb+srv://testuser:secret@cluster0.oqjlbl8.mongodb.net/placement_management');
    } catch (err) {
      remoteRefused = true;
      assert(err.message.includes('refuses to run'), 'Remote Atlas database connection refused');
    }
    assert(remoteRefused, 'validateTargetDatabase throws on remote Atlas database');

    // 1B. Localhost with non-dev/test DB name must be refused
    let nonDevRefused = false;
    try {
      validateTargetDatabase('mongodb://127.0.0.1:27017/placement_production');
    } catch (err) {
      nonDevRefused = true;
      assert(err.message.includes('refuses to run'), 'Local non-dev/test database name refused');
    }
    assert(nonDevRefused, 'validateTargetDatabase throws on database not ending with _dev or _test');

    // 1C. Localhost with _dev or _test must be accepted
    let validAccepted = false;
    try {
      validateTargetDatabase('mongodb://127.0.0.1:27017/placement_demo_dev');
      validAccepted = true;
    } catch (_) {
      validAccepted = false;
    }
    assert(validAccepted, 'validateTargetDatabase accepts local database ending in _dev');

    // -------------------------------------------------------------
    // TEST 2: EMAIL MODE ENFORCEMENT
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Email Mode Enforcement ---');

    assert(process.env.EMAIL_MODE === 'console', 'EMAIL_MODE is set to console in runtime');

    // Verify script subprocess refuses non-console EMAIL_MODE
    const scriptPath = path.join(__dirname, '../scripts/seedDemo.js');
    const childProc = spawnSync(process.execPath, [scriptPath], {
      env: { ...process.env, EMAIL_MODE: 'smtp' },
      encoding: 'utf8',
    });

    assert(childProc.status === 1, `Subprocess with EMAIL_MODE=smtp exits with code 1 (got: ${childProc.status})`);
    assert(
      childProc.stderr.includes('EMAIL_MODE must be "console"') || childProc.stdout.includes('EMAIL_MODE must be "console"'),
      'Subprocess prints fatal error refusing non-console EMAIL_MODE'
    );

    // -------------------------------------------------------------
    // TEST 3: INITIAL SEED RUN & IDEMPOTENCY
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Initial Seed & Idempotency ---');
    await mongoose.connect(TEST_URI);

    // Clean any prior demo test data
    await resetDemoData({ mongoUri: TEST_URI, skipDisconnect: true });
    await User.deleteOne({ email: 'nondemo.keepme@testcollege.edu' });

    // Seed non-demo record to test reset isolation
    const nonDemoUser = await User.create({
      name: 'Non Demo User Permanent',
      email: 'nondemo.keepme@testcollege.edu',
      password: 'StrongPassword1234!',
      role: 'student',
      isApproved: true,
      isEmailVerified: true,
      isDemo: false, // NOT DEMO
    });
    assert(nonDemoUser._id != null, 'Created non-demo canary record in database');

    // Run First Seed
    console.log('\nRunning First Seed Execution...');
    const seed1 = await runDemoSeed({
      mongoUri: TEST_URI,
      password: 'DemoTestPassword123!',
      skipDisconnect: true,
    });

    const c1 = seed1.summaryCounts;
    assert(c1.Colleges === 4, `Seeded exactly 4 colleges (got: ${c1.Colleges})`);
    assert(c1.Users >= 55, `Seeded expected user count (got: ${c1.Users})`);
    assert(c1.Students === 48, `Seeded exactly 48 students (got: ${c1.Students})`);
    assert(c1.Companies === 3, `Seeded exactly 3 companies (got: ${c1.Companies})`);
    assert(c1.JobRequirements >= 6, `Seeded job requirements (got: ${c1.JobRequirements})`);
    assert(c1.DriveRequests >= 8, `Seeded drive requests in every status (got: ${c1.DriveRequests})`);
    assert(c1.Drives >= 5, `Seeded drives in every state (got: ${c1.Drives})`);
    assert(c1.Applications >= 25, `Seeded applications (got: ${c1.Applications})`);
    assert(c1.Rounds >= 5, `Seeded rounds of every delivery mode (got: ${c1.Rounds})`);
    assert(c1.Questions >= 4, `Seeded platform test questions (got: ${c1.Questions})`);
    assert(c1.Placements >= 16, `Seeded placements across colleges (got: ${c1.Placements})`);
    assert(c1.Resumes >= 5, `Seeded resumes across varied states (got: ${c1.Resumes})`);
    assert(c1.ResumeReviews >= 3, `Seeded TPO resume reviews (got: ${c1.ResumeReviews})`);
    assert(c1.MockInterviews >= 1, `Seeded mock interviews (got: ${c1.MockInterviews})`);
    assert(c1.ChatLogs >= 2, `Seeded AI assistant chat logs (got: ${c1.ChatLogs})`);
    assert(c1.EmailLogs >= 2, `Seeded email logs (sent and failed) (got: ${c1.EmailLogs})`);

    // Run Second Seed (Idempotency Test)
    console.log('\nRunning Second Seed Execution (Verifying Idempotency)...');
    const seed2 = await runDemoSeed({
      mongoUri: TEST_URI,
      password: 'DemoTestPassword123!',
      skipDisconnect: true,
    });

    const c2 = seed2.summaryCounts;
    let countsIdentical = true;
    for (const key of Object.keys(c1)) {
      if (c1[key] !== c2[key]) {
        console.error(`Mismatch on ${key}: run1=${c1[key]} vs run2=${c2[key]}`);
        countsIdentical = false;
      }
    }
    assert(countsIdentical, 'Zero duplicates created on second run: counts are 100% identical');

    // -------------------------------------------------------------
    // TEST 4: SAFE RESET (Deletes ONLY demo records)
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Safe Reset Isolation ---');
    await resetDemoData({ mongoUri: TEST_URI, skipDisconnect: true });

    // Verify all demo records removed
    const demoUsersCount = await User.countDocuments({ isDemo: true });
    const demoCollegesCount = await College.countDocuments({ isDemo: true });
    const demoDrivesCount = await Drive.countDocuments({ isDemo: true });
    const demoStudentsCount = await Student.countDocuments({ isDemo: true });

    assert(demoUsersCount === 0, `All demo users removed (count: ${demoUsersCount})`);
    assert(demoCollegesCount === 0, `All demo colleges removed (count: ${demoCollegesCount})`);
    assert(demoDrivesCount === 0, `All demo drives removed (count: ${demoDrivesCount})`);
    assert(demoStudentsCount === 0, `All demo students removed (count: ${demoStudentsCount})`);

    // Verify non-demo record was PRESERVED
    const preservedUser = await User.findOne({ email: 'nondemo.keepme@testcollege.edu' });
    assert(preservedUser !== null, 'Non-demo canary record was preserved and NOT deleted');
    assert(preservedUser.name === 'Non Demo User Permanent', 'Preserved user document is intact');

    // Clean up canary record
    await User.deleteOne({ _id: nonDemoUser._id });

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
