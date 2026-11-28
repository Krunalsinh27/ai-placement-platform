/**
 * seedDemo.js
 *
 * Comprehensive, realistic, and idempotent demo data seeding utility for the AI Placement Intelligence Platform.
 *
 * HARD SAFETY GUARDS:
 * 1. Strictly refuses execution against non-local or non-dev/test databases.
 * 2. Forces EMAIL_MODE=console and refuses execution if non-console email mode is attempted.
 * 3. Never writes real person or brand data (uses .example RFC-2606 domain, fictional colleges/companies, Indian names).
 * 4. Idempotent: safe to run repeatedly with zero duplicate records created.
 * 5. Tagged with isDemo: true on all documents for safe, non-destructive reset.
 */

const path = require('path');
const crypto = require('crypto');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

// Load environment variables from server/.env if present
dotenv.config({ path: path.join(__dirname, '../.env') });

// Enforce and guard email mode
if (process.env.EMAIL_MODE && process.env.EMAIL_MODE.trim().toLowerCase() !== 'console') {
  console.error('\n❌ FATAL: EMAIL_MODE must be "console". Refusing to run demo seed script.');
  process.exit(1);
}
process.env.EMAIL_MODE = 'console';

const { isSafeSeedEnvironment, parseMongoUri, assertSafeSeedEnvironment } = require('../utils/seedGuard');
const {
  User,
  Student,
  Company,
  Drive,
  Application,
  Placement,
  College,
  JobRequirement,
  DriveRequest,
  Round,
  RoundBatch,
  RoundParticipant,
  Question,
  TestAttempt,
  Offer,
  InterviewPanel,
  InterviewSlot,
  Evaluation,
  EmailLog,
  Aspirant,
  MockInterviewSession,
  Resume,
  ResumeVersion,
  ResumeReview,
  CoverLetter,
  Notification,
  ChatLog,
} = require('../models');

// -------------------------------------------------------------
// REALISTIC FICTIONAL DATASETS
// -------------------------------------------------------------

const DEMO_COLLEGES = [
  {
    code: 'DEMO-NIT',
    name: 'Nirmaan Institute of Technology, Ahmedabad',
    slug: 'nirmaan',
    city: 'Ahmedabad',
    state: 'Gujarat',
    contactEmail: 'tpo@nirmaan.example',
    contactPhone: '9000000101',
    tpoName: 'Rajesh Varma',
    tpoEmail: 'tpo@nirmaan.example',
  },
  {
    code: 'DEMO-SCE',
    name: 'Sahyadri College of Engineering, Pune',
    slug: 'sahyadri',
    city: 'Pune',
    state: 'Maharashtra',
    contactEmail: 'tpo@sahyadri.example',
    contactPhone: '9000000102',
    tpoName: 'Sunita Deshmukh',
    tpoEmail: 'tpo@sahyadri.example',
  },
  {
    code: 'DEMO-MIT',
    name: 'Malabar Institute of Technology, Kochi',
    slug: 'malabar',
    city: 'Kochi',
    state: 'Kerala',
    contactEmail: 'tpo@malabar.example',
    contactPhone: '9000000103',
    tpoName: 'Kavitha Menon',
    tpoEmail: 'tpo@malabar.example',
  },
  {
    code: 'DEMO-PIT',
    name: 'Pragati Institute of Technology, Bengaluru',
    slug: 'pragati',
    city: 'Bengaluru',
    state: 'Karnataka',
    contactEmail: 'tpo@pragati.example',
    contactPhone: '9000000104',
    tpoName: 'Anand Kulkarni',
    tpoEmail: 'tpo@pragati.example',
  },
];

const DEMO_COMPANIES = [
  {
    name: 'NexaWave Software Technologies',
    industry: 'Cloud Architecture & Enterprise SaaS',
    website: 'https://demo-nexawave.example',
    description: 'Modern enterprise cloud systems, microservices infrastructure, and real-time distributed data pipelines.',
    hrContact: {
      name: 'Neha Chawla',
      email: 'hr@nexawave.example',
      phone: '9000000201',
    },
    recruiterName: 'Alok Mathur',
    recruiterEmail: 'recruiter@nexawave.example',
  },
  {
    name: 'Vayu Robotics & Automation',
    industry: 'Industrial IoT & Embedded Systems',
    website: 'https://demo-vayurobotics.example',
    description: 'Autonomous factory floor robotics, high-precision embedded firmware, and intelligent sensor networks.',
    hrContact: {
      name: 'Girish Shenoy',
      email: 'hr@vayurobotics.example',
      phone: '9000000202',
    },
    recruiterName: 'Karthik Iyer',
    recruiterEmail: 'recruiter@vayurobotics.example',
  },
  {
    name: 'QuantMatrix FinTech Labs',
    industry: 'Quantitative Finance & Trading Infrastructure',
    website: 'https://demo-quantmatrix.example',
    description: 'Ultra-low latency financial execution engines, algorithmic risk modeling, and distributed exchange gateways.',
    hrContact: {
      name: 'Bhavna Kapoor',
      email: 'hr@quantmatrix.example',
      phone: '9000000203',
    },
    recruiterName: 'Siddharth Trivedi',
    recruiterEmail: 'recruiter@quantmatrix.example',
  },
];

// 48 Students (12 per college) with realistic branch, CGPA, backlogs, and passing years
const DEMO_STUDENTS = [
  // College 0: Nirmaan Institute of Technology, Ahmedabad
  { collegeIdx: 0, name: 'Aarav Patel', email: 'aarav.patel@student.nirmaan.example', branch: 'CSE', batchYear: 2026, cgpa: 9.2, backlogs: 0, phone: '9000000301', skills: ['React', 'Node.js', 'Python', 'AWS', 'Docker'] },
  { collegeIdx: 0, name: 'Diya Joshi', email: 'diya.joshi@student.nirmaan.example', branch: 'IT', batchYear: 2026, cgpa: 8.8, backlogs: 0, phone: '9000000302', skills: ['Java', 'Spring Boot', 'MySQL', 'Kafka', 'Git'] },
  { collegeIdx: 0, name: 'Devansh Shah', email: 'devansh.shah@student.nirmaan.example', branch: 'CSE', batchYear: 2025, cgpa: 8.5, backlogs: 0, phone: '9000000303', skills: ['TypeScript', 'React', 'Next.js', 'PostgreSQL'] },
  { collegeIdx: 0, name: 'Khushi Mehta', email: 'khushi.mehta@student.nirmaan.example', branch: 'ECE', batchYear: 2026, cgpa: 7.9, backlogs: 0, phone: '9000000304', skills: ['C++', 'Embedded C', 'IoT', 'Verilog', 'ARM'] },
  { collegeIdx: 0, name: 'Harsh Solanki', email: 'harsh.solanki@student.nirmaan.example', branch: 'MECH', batchYear: 2025, cgpa: 7.4, backlogs: 0, phone: '9000000305', skills: ['AutoCAD', 'SolidWorks', 'ANSYS', 'MATLAB'] },
  { collegeIdx: 0, name: 'Ananya Vora', email: 'ananya.vora@student.nirmaan.example', branch: 'CIVIL', batchYear: 2025, cgpa: 7.1, backlogs: 0, phone: '9000000306', skills: ['STAAD.Pro', 'Revit', 'Surveying', 'GIS'] },
  { collegeIdx: 0, name: 'Manish Prajapati', email: 'manish.prajapati@student.nirmaan.example', branch: 'CSE', batchYear: 2026, cgpa: 8.1, backlogs: 1, phone: '9000000307', skills: ['Python', 'Django', 'MongoDB', 'Git'] },
  { collegeIdx: 0, name: 'Pooja Rathore', email: 'pooja.rathore@student.nirmaan.example', branch: 'IT', batchYear: 2025, cgpa: 7.6, backlogs: 0, phone: '9000000308', skills: ['C++', 'Data Structures', 'Linux', 'SQL'] },
  { collegeIdx: 0, name: 'Pranav Dave', email: 'pranav.dave@student.nirmaan.example', branch: 'ECE', batchYear: 2026, cgpa: 6.8, backlogs: 1, phone: '9000000309', skills: ['Arduino', 'Python', 'Circuit Design', 'IoT'] },
  { collegeIdx: 0, name: 'Rhea Zala', email: 'rhea.zala@student.nirmaan.example', branch: 'MECH', batchYear: 2026, cgpa: 6.4, backlogs: 0, phone: '9000000310', skills: ['Catia', 'Thermodynamics', 'GD&T'] },
  { collegeIdx: 0, name: 'Siddharth Raval', email: 'siddharth.raval@student.nirmaan.example', branch: 'CSE', batchYear: 2027, cgpa: 9.4, backlogs: 0, phone: '9000000311', skills: ['Go', 'Rust', 'Kubernetes', 'Distributed Systems'] },
  { collegeIdx: 0, name: 'Tanvi Shukla', email: 'tanvi.shukla@student.nirmaan.example', branch: 'IT', batchYear: 2026, cgpa: 5.9, backlogs: 2, phone: '9000000312', skills: ['HTML', 'CSS', 'JavaScript', 'MySQL'] },

  // College 1: Sahyadri College of Engineering, Pune
  { collegeIdx: 1, name: 'Soham Kulkarni', email: 'soham.kulkarni@student.sahyadri.example', branch: 'CSE', batchYear: 2026, cgpa: 9.1, backlogs: 0, phone: '9000000313', skills: ['Java', 'Spring Boot', 'Microservices', 'Docker'] },
  { collegeIdx: 1, name: 'Sakshi Deshmukh', email: 'sakshi.deshmukh@student.sahyadri.example', branch: 'IT', batchYear: 2026, cgpa: 8.7, backlogs: 0, phone: '9000000314', skills: ['Python', 'TensorFlow', 'PyTorch', 'SQL'] },
  { collegeIdx: 1, name: 'Omkar Shinde', email: 'omkar.shinde@student.sahyadri.example', branch: 'CSE', batchYear: 2025, cgpa: 8.4, backlogs: 0, phone: '9000000315', skills: ['React', 'Node.js', 'Express', 'MongoDB'] },
  { collegeIdx: 1, name: 'Gaurav Jadhav', email: 'gaurav.jadhav@student.sahyadri.example', branch: 'ECE', batchYear: 2026, cgpa: 7.8, backlogs: 0, phone: '9000000316', skills: ['Embedded C', 'ARM Cortex', 'RTOS', 'PCB Design'] },
  { collegeIdx: 1, name: 'Tanmay More', email: 'tanmay.more@student.sahyadri.example', branch: 'MECH', batchYear: 2025, cgpa: 7.5, backlogs: 0, phone: '9000000317', skills: ['SolidWorks', 'FEA', 'CNC Programming'] },
  { collegeIdx: 1, name: 'Vaishnavi Patil', email: 'vaishnavi.patil@student.sahyadri.example', branch: 'CIVIL', batchYear: 2026, cgpa: 7.2, backlogs: 0, phone: '9000000318', skills: ['ETABS', 'AutoCAD', 'Project Management'] },
  { collegeIdx: 1, name: 'Nikhil Gokhale', email: 'nikhil.gokhale@student.sahyadri.example', branch: 'CSE', batchYear: 2026, cgpa: 8.0, backlogs: 1, phone: '9000000319', skills: ['JavaScript', 'TypeScript', 'GraphQL', 'AWS'] },
  { collegeIdx: 1, name: 'Sanya Chitnis', email: 'sanya.chitnis@student.sahyadri.example', branch: 'IT', batchYear: 2025, cgpa: 7.7, backlogs: 0, phone: '9000000320', skills: ['C#', '.NET Core', 'SQL Server', 'Azure'] },
  { collegeIdx: 1, name: 'Rohan Gaikwad', email: 'rohan.gaikwad@student.sahyadri.example', branch: 'ECE', batchYear: 2025, cgpa: 6.9, backlogs: 0, phone: '9000000321', skills: ['MATLAB', 'Signal Processing', 'VHDL'] },
  { collegeIdx: 1, name: 'Prerna Salunkhe', email: 'prerna.salunkhe@student.sahyadri.example', branch: 'MECH', batchYear: 2026, cgpa: 6.5, backlogs: 1, phone: '9000000322', skills: ['Fluid Dynamics', 'Heat Transfer', 'AutoCAD'] },
  { collegeIdx: 1, name: 'Chaitanya Bapat', email: 'chaitanya.bapat@student.sahyadri.example', branch: 'CSE', batchYear: 2027, cgpa: 9.3, backlogs: 0, phone: '9000000323', skills: ['C++', 'Algorithms', 'System Design', 'Redis'] },
  { collegeIdx: 1, name: 'Zoya Shaikh', email: 'zoya.shaikh@student.sahyadri.example', branch: 'CIVIL', batchYear: 2026, cgpa: 5.8, backlogs: 2, phone: '9000000324', skills: ['Estimating', 'Concrete Technology', 'Surveying'] },

  // College 2: Malabar Institute of Technology, Kochi
  { collegeIdx: 2, name: 'Aryan Nair', email: 'aryan.nair@student.malabar.example', branch: 'CSE', batchYear: 2026, cgpa: 9.0, backlogs: 0, phone: '9000000325', skills: ['Python', 'Machine Learning', 'FastAPI', 'GCP'] },
  { collegeIdx: 2, name: 'Sneha Pillai', email: 'sneha.pillai@student.malabar.example', branch: 'IT', batchYear: 2026, cgpa: 8.6, backlogs: 0, phone: '9000000326', skills: ['React', 'Redux', 'Node.js', 'Tailwind CSS'] },
  { collegeIdx: 2, name: 'Madhav Kurup', email: 'madhav.kurup@student.malabar.example', branch: 'CSE', batchYear: 2025, cgpa: 8.3, backlogs: 0, phone: '9000000327', skills: ['Java', 'Kotlin', 'Android SDK', 'SQLite'] },
  { collegeIdx: 2, name: 'Isha Varma', email: 'isha.varma@student.malabar.example', branch: 'ECE', batchYear: 2026, cgpa: 8.0, backlogs: 0, phone: '9000000328', skills: ['VLSI Design', 'Verilog', 'FPGA', 'C++'] },
  { collegeIdx: 2, name: 'Rishabh Namboodiri', email: 'rishabh.namboodiri@student.malabar.example', branch: 'MECH', batchYear: 2025, cgpa: 7.3, backlogs: 0, phone: '9000000329', skills: ['Mechatronics', 'PLC Programming', 'LabVIEW'] },
  { collegeIdx: 2, name: 'Kavya Warrier', email: 'kavya.warrier@student.malabar.example', branch: 'CIVIL', batchYear: 2025, cgpa: 7.0, backlogs: 0, phone: '9000000330', skills: ['Structural Analysis', 'Primavera', 'AutoCAD'] },
  { collegeIdx: 2, name: 'Tarun Mathew', email: 'tarun.mathew@student.malabar.example', branch: 'CSE', batchYear: 2026, cgpa: 7.9, backlogs: 0, phone: '9000000331', skills: ['JavaScript', 'Express.js', 'Docker', 'Linux'] },
  { collegeIdx: 2, name: 'Nisha George', email: 'nisha.george@student.malabar.example', branch: 'IT', batchYear: 2026, cgpa: 7.5, backlogs: 1, phone: '9000000332', skills: ['PHP', 'Laravel', 'MySQL', 'Apache'] },
  { collegeIdx: 2, name: 'Deepak Thomas', email: 'deepak.thomas@student.malabar.example', branch: 'ECE', batchYear: 2025, cgpa: 6.7, backlogs: 1, phone: '9000000333', skills: ['Microcontrollers', 'ESP32', 'MQTT', 'Sensors'] },
  { collegeIdx: 2, name: 'Meera Panicker', email: 'meera.panicker@student.malabar.example', branch: 'MECH', batchYear: 2026, cgpa: 6.3, backlogs: 0, phone: '9000000334', skills: ['Manufacturing Processes', 'CAD', 'Quality Control'] },
  { collegeIdx: 2, name: 'Aditya Nambiar', email: 'aditya.nambiar@student.malabar.example', branch: 'CSE', batchYear: 2027, cgpa: 9.2, backlogs: 0, phone: '9000000335', skills: ['Rust', 'WebAssembly', 'Cryptography', 'Linux'] },
  { collegeIdx: 2, name: 'Bhavya Kaimal', email: 'bhavya.kaimal@student.malabar.example', branch: 'ECE', batchYear: 2026, cgpa: 6.0, backlogs: 2, phone: '9000000336', skills: ['Circuit Simulation', 'SPICE', 'Digital Electronics'] },

  // College 3: Pragati Institute of Technology, Bengaluru
  { collegeIdx: 3, name: 'Sarthak Hegde', email: 'sarthak.hegde@student.pragati.example', branch: 'CSE', batchYear: 2026, cgpa: 9.3, backlogs: 0, phone: '9000000337', skills: ['React', 'TypeScript', 'GraphQL', 'Node.js', 'AWS'] },
  { collegeIdx: 3, name: 'Shreya Rao', email: 'shreya.rao@student.pragati.example', branch: 'IT', batchYear: 2026, cgpa: 8.9, backlogs: 0, phone: '9000000338', skills: ['Python', 'Data Science', 'Pandas', 'Spark'] },
  { collegeIdx: 3, name: 'Varun Bhat', email: 'varun.bhat@student.pragati.example', branch: 'CSE', batchYear: 2025, cgpa: 8.5, backlogs: 0, phone: '9000000339', skills: ['Java', 'Spring Boot', 'Hibernate', 'Kubernetes'] },
  { collegeIdx: 3, name: 'Anushka Kamath', email: 'anushka.kamath@student.pragati.example', branch: 'ECE', batchYear: 2026, cgpa: 8.1, backlogs: 0, phone: '9000000340', skills: ['Embedded Systems', 'Linux Kernel', 'C', 'I2C/SPI'] },
  { collegeIdx: 3, name: 'Abhishek Pai', email: 'abhishek.pai@student.pragati.example', branch: 'MECH', batchYear: 2025, cgpa: 7.6, backlogs: 0, phone: '9000000341', skills: ['Robotics', 'ROS', 'Kinematics', 'Python'] },
  { collegeIdx: 3, name: 'Vidhi Shenoy', email: 'vidhi.shenoy@student.pragati.example', branch: 'CIVIL', batchYear: 2026, cgpa: 7.3, backlogs: 0, phone: '9000000342', skills: ['Geotechnical Engineering', 'AutoCAD', 'GIS'] },
  { collegeIdx: 3, name: 'Utkarsh Shetty', email: 'utkarsh.shetty@student.pragati.example', branch: 'CSE', batchYear: 2026, cgpa: 8.2, backlogs: 0, phone: '9000000343', skills: ['Go', 'Microservices', 'MongoDB', 'Prometheus'] },
  { collegeIdx: 3, name: 'Aastha Prabhu', email: 'aastha.prabhu@student.pragati.example', branch: 'IT', batchYear: 2025, cgpa: 7.8, backlogs: 1, phone: '9000000344', skills: ['Swift', 'iOS Development', 'CoreData', 'Git'] },
  { collegeIdx: 3, name: 'Rahul Nayak', email: 'rahul.nayak@student.pragati.example', branch: 'ECE', batchYear: 2026, cgpa: 7.0, backlogs: 0, phone: '9000000345', skills: ['Wireless Communications', '5G', 'MATLAB'] },
  { collegeIdx: 3, name: 'Jaya Somayaji', email: 'jaya.somayaji@student.pragati.example', branch: 'MECH', batchYear: 2025, cgpa: 6.6, backlogs: 1, phone: '9000000346', skills: ['Computational Fluid Dynamics', 'OpenFOAM', 'Linux'] },
  { collegeIdx: 3, name: 'Ishaan Urs', email: 'ishaan.urs@student.pragati.example', branch: 'CSE', batchYear: 2027, cgpa: 9.1, backlogs: 0, phone: '9000000347', skills: ['C++', 'CUDA', 'High-Performance Computing'] },
  { collegeIdx: 3, name: 'Mohit Acharya', email: 'mohit.acharya@student.pragati.example', branch: 'CIVIL', batchYear: 2026, cgpa: 6.1, backlogs: 2, phone: '9000000348', skills: ['Construction Management', 'Safety Standards'] },
];

/**
 * Validates and guarantees database safety before running seed or reset.
 */
const validateTargetDatabase = (rawUri) => {
  const parsed = parseMongoUri(rawUri);
  const dbName = (parsed.database || '').toLowerCase();
  const isLocal =
    parsed.hosts.length > 0 &&
    parsed.hosts.every((h) => h === 'localhost' || h === '127.0.0.1' || h === '::1');
  const isDevOrTest = dbName.endsWith('_dev') || dbName.endsWith('_test');

  if (!isLocal || !isDevOrTest) {
    const errorMsg =
      `\n❌ FATAL: seedDemo refuses to run against non-local or non-dev/test database:\n` +
      `   Target Host: ${parsed.hostString}\n` +
      `   Database:    ${parsed.database || '(default)'}\n` +
      `   Allowed:     Only localhost/127.0.0.1 with database name ending in _dev or _test.\n`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }

  assertSafeSeedEnvironment(rawUri);
  return { parsed, dbName };
};

/**
 * Resets ONLY demo data records (isDemo: true or DEMO- prefix).
 */
const resetDemoData = async (options = {}) => {
  const rawUri =
    options.mongoUri ||
    process.env.MONGO_URI_DEMO ||
    (process.env.MONGO_URI && !process.env.MONGO_URI.includes('cluster0') && !process.env.MONGO_URI.includes('placement_management')
      ? process.env.MONGO_URI
      : 'mongodb://127.0.0.1:27017/placement_demo_dev');

  validateTargetDatabase(rawUri);

  const shouldDisconnect = !options.skipDisconnect;
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(rawUri);
  }

  console.log('\n--- RESETTING DEMO DATA (Removing isDemo: true records only) ---');

  const modelsToClean = [
    { model: Evaluation, name: 'Evaluation' },
    { model: InterviewSlot, name: 'InterviewSlot' },
    { model: InterviewPanel, name: 'InterviewPanel' },
    { model: TestAttempt, name: 'TestAttempt' },
    { model: Question, name: 'Question' },
    { model: RoundParticipant, name: 'RoundParticipant' },
    { model: RoundBatch, name: 'RoundBatch' },
    { model: Round, name: 'Round' },
    { model: Application, name: 'Application' },
    { model: Placement, name: 'Placement' },
    { model: Offer, name: 'Offer' },
    { model: Drive, name: 'Drive' },
    { model: DriveRequest, name: 'DriveRequest' },
    { model: JobRequirement, name: 'JobRequirement' },
    { model: ResumeReview, name: 'ResumeReview' },
    { model: CoverLetter, name: 'CoverLetter' },
    { model: ResumeVersion, name: 'ResumeVersion' },
    { model: Resume, name: 'Resume' },
    { model: MockInterviewSession, name: 'MockInterviewSession' },
    { model: ChatLog, name: 'ChatLog' },
    { model: EmailLog, name: 'EmailLog' },
    { model: Notification, name: 'Notification' },
    { model: Aspirant, name: 'Aspirant' },
    { model: Student, name: 'Student' },
    { model: User, name: 'User' },
    { model: Company, name: 'Company' },
    { model: College, name: 'College' },
  ];

  const resetSummary = {};

  for (const item of modelsToClean) {
    const res = await item.model.deleteMany({
      $or: [
        { isDemo: true },
        { code: { $regex: '^DEMO-' } },
        { enrollmentNo: { $regex: '^DEMO-' } },
        { email: { $regex: '\\.example$' } },
        { contactEmail: { $regex: '\\.example$' } },
      ],
    });
    resetSummary[item.name] = res.deletedCount;
  }

  console.log('Reset complete. Deleted counts per collection:');
  console.table(resetSummary);

  if (shouldDisconnect) {
    await mongoose.disconnect();
  }

  return resetSummary;
};

/**
 * Main idempotent demo data seeder.
 */
const runDemoSeed = async (options = {}) => {
  const rawUri =
    options.mongoUri ||
    process.env.MONGO_URI_DEMO ||
    (process.env.MONGO_URI && !process.env.MONGO_URI.includes('cluster0') && !process.env.MONGO_URI.includes('placement_management')
      ? process.env.MONGO_URI
      : 'mongodb://127.0.0.1:27017/placement_demo_dev');

  validateTargetDatabase(rawUri);

  const shouldDisconnect = !options.skipDisconnect;
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(rawUri);
  }

  // Determine seed password: from options, env, or generate a safe strong one
  let seedPassword = options.password || process.env.DEMO_SEED_PASSWORD;
  let isGeneratedPassword = false;
  if (!seedPassword) {
    seedPassword = `DemoPass@${crypto.randomBytes(3).toString('hex')}2026`;
    isGeneratedPassword = true;
  }

  console.log('================================================================');
  console.log('       AI PLACEMENT INTELLIGENCE PLATFORM — DEMO DATA SEEDER    ');
  console.log('================================================================');
  console.log(`Target Database: ${rawUri}`);
  console.log(`Email Mode:      ${process.env.EMAIL_MODE}`);
  if (isGeneratedPassword) {
    console.log(`[AUTH] Generated DEMO_SEED_PASSWORD for all seeded demo users:`);
    console.log(`       >>> ${seedPassword} <<<`);
    console.log(`(Set DEMO_SEED_PASSWORD in your environment to override)`);
  } else {
    console.log(`[AUTH] Using DEMO_SEED_PASSWORD from environment.`);
  }
  console.log('================================================================\n');

  const now = new Date();

  // -------------------------------------------------------------
  // 1. COLLEGES & TPO USERS
  // -------------------------------------------------------------
  console.log('[1/13] Seeding 4 Demo Colleges & TPO Accounts...');
  const collegeDocs = [];
  const tpoUserDocs = [];

  for (const c of DEMO_COLLEGES) {
    let college = await College.findOne({ code: c.code });
    if (!college) {
      college = await College.create({
        name: c.name,
        code: c.code,
        city: c.city,
        state: c.state,
        contactEmail: c.contactEmail,
        contactPhone: c.contactPhone,
        isDemo: true,
      });
    }
    collegeDocs.push(college);

    let tpoUser = await User.findOne({ email: c.tpoEmail });
    if (!tpoUser) {
      tpoUser = await User.create({
        name: c.tpoName,
        email: c.tpoEmail,
        password: seedPassword,
        role: 'tpo',
        college: college._id,
        phone: c.contactPhone,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
      });
    }
    tpoUserDocs.push(tpoUser);
  }

  // Edge cases: Pending-Approval TPO & Unverified-Email TPO
  let pendingTpo = await User.findOne({ email: 'pending.tpo@nirmaan.example' });
  if (!pendingTpo) {
    pendingTpo = await User.create({
      name: 'Vikram Singhania',
      email: 'pending.tpo@nirmaan.example',
      password: seedPassword,
      role: 'tpo',
      college: collegeDocs[0]._id,
      phone: '9000000109',
      isApproved: false,
      isEmailVerified: true,
      isDemo: true,
    });
  }

  let unverifiedTpo = await User.findOne({ email: 'unverified.tpo@sahyadri.example' });
  if (!unverifiedTpo) {
    unverifiedTpo = await User.create({
      name: 'Pooja Sengupta',
      email: 'unverified.tpo@sahyadri.example',
      password: seedPassword,
      role: 'tpo',
      college: collegeDocs[1]._id,
      phone: '9000000110',
      isApproved: true,
      isEmailVerified: false,
      otpPurpose: 'verify_email',
      otpExpiresAt: new Date(now.getTime() + 15 * 60 * 1000),
      isDemo: true,
    });
  }

  // -------------------------------------------------------------
  // 2. SUPERADMIN, ANALYSTS, ASPIRANTS
  // -------------------------------------------------------------
  console.log('[2/13] Seeding Superadmin, Analysts & Aspirants...');
  let superadminUser = await User.findOne({ email: 'superadmin@platform.example' });
  if (!superadminUser) {
    superadminUser = await User.create({
      name: 'Arunabh Sen',
      email: 'superadmin@platform.example',
      password: seedPassword,
      role: 'superadmin',
      isApproved: true,
      isEmailVerified: true,
      isDemo: true,
    });
  }

  const analystData = [
    {
      name: 'Deepa Narayanan',
      email: 'analyst.south@platform.example',
      designation: 'Senior Higher Education Analyst',
      organisation: 'EdTech Research Council',
      organisationType: 'Researcher',
    },
    {
      name: 'Harish Saxena',
      email: 'analyst.west@platform.example',
      designation: 'Director of Policy Analytics',
      organisation: 'Western Academic Accreditation Board',
      organisationType: 'Accreditation body',
    },
  ];

  const analystUsers = [];
  for (const a of analystData) {
    let analyst = await User.findOne({ email: a.email });
    if (!analyst) {
      analyst = await User.create({
        name: a.name,
        email: a.email,
        password: seedPassword,
        role: 'analyst',
        designation: a.designation,
        organisation: a.organisation,
        organisationType: a.organisationType,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
      });
    }
    analystUsers.push(analyst);
  }

  const aspirantData = [
    {
      name: 'Rohan Bhattacharya',
      email: 'aspirant.rohan@aspirant.example',
      state: 'Maharashtra',
      branches: ['CSE', 'IT'],
      shortlist: [collegeDocs[0]._id, collegeDocs[1]._id],
      compName: 'Tech Hubs: Pune vs Ahmedabad',
    },
    {
      name: 'Meera Nambiar',
      email: 'aspirant.meera@aspirant.example',
      state: 'Kerala',
      branches: ['ECE', 'CSE'],
      shortlist: [collegeDocs[2]._id, collegeDocs[3]._id],
      compName: 'Southern Institutes',
    },
    {
      name: 'Tanvi Agrawal',
      email: 'aspirant.tanvi@aspirant.example',
      state: 'Gujarat',
      branches: ['IT', 'CSE', 'ECE'],
      shortlist: [collegeDocs[0]._id, collegeDocs[2]._id, collegeDocs[3]._id],
      compName: 'Metropolitan Campuses',
    },
  ];

  for (const asp of aspirantData) {
    let aspUser = await User.findOne({ email: asp.email });
    if (!aspUser) {
      aspUser = await User.create({
        name: asp.name,
        email: asp.email,
        password: seedPassword,
        role: 'aspirant',
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
      });
    }

    let aspirantProfile = await Aspirant.findOne({ user: aspUser._id });
    if (!aspirantProfile) {
      await Aspirant.create({
        user: aspUser._id,
        state: asp.state,
        interestedBranches: asp.branches,
        twelfthStream: 'Science PCM',
        shortlistedColleges: asp.shortlist,
        savedComparisons: [
          {
            name: asp.compName,
            colleges: asp.shortlist.slice(0, 3),
          },
        ],
        isDemo: true,
      });
    }
  }

  // -------------------------------------------------------------
  // 3. RECRUITERS & COMPANIES
  // -------------------------------------------------------------
  console.log('[3/13] Seeding 3 Demo Companies & Verified Recruiters...');
  const companyDocs = [];
  const recruiterUserDocs = [];

  for (const comp of DEMO_COMPANIES) {
    let company = await Company.findOne({ name: comp.name });
    if (!company) {
      company = await Company.create({
        name: comp.name,
        industry: comp.industry,
        website: comp.website,
        description: comp.description,
        verified: true,
        hrContact: comp.hrContact,
        isDemo: true,
      });
    }
    companyDocs.push(company);

    let recUser = await User.findOne({ email: comp.recruiterEmail });
    if (!recUser) {
      recUser = await User.create({
        name: comp.recruiterName,
        email: comp.recruiterEmail,
        password: seedPassword,
        role: 'recruiter',
        company: company._id,
        phone: comp.hrContact.phone,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
      });
      company.owner = recUser._id;
      await company.save();
    }
    recruiterUserDocs.push(recUser);
  }

  // -------------------------------------------------------------
  // 4. STUDENTS (12 per college = 48 students)
  // -------------------------------------------------------------
  console.log('[4/13] Seeding 48 Students across Colleges & Branches...');
  const studentDocs = [];
  const studentEntries = [];

  for (let i = 0; i < DEMO_STUDENTS.length; i++) {
    const s = DEMO_STUDENTS[i];
    const college = collegeDocs[s.collegeIdx];
    const rollNumber = `DEMO-ROL-${String(i + 1).padStart(3, '0')}`;
    const enrollmentNo = `DEMO-ENR-${String(i + 1).padStart(3, '0')}`;

    let studentUser = await User.findOne({ email: s.email });
    if (!studentUser) {
      studentUser = await User.create({
        name: s.name,
        email: s.email,
        password: seedPassword,
        role: 'student',
        college: college._id,
        phone: s.phone,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
      });
    }

    let studentProfile = await Student.findOne({ user: studentUser._id });
    if (!studentProfile) {
      studentProfile = await Student.create({
        user: studentUser._id,
        college: college._id,
        rollNumber,
        enrollmentNo,
        department: s.branch,
        branch: s.branch,
        batchYear: s.batchYear,
        cgpa: s.cgpa,
        backlogs: s.backlogs,
        phone: s.phone,
        skills: s.skills,
        sendReminderEmails: true,
        resumeProfile: {
          skills: s.skills.map((sk) => ({
            name: sk,
            confirmedByStudent: true,
            foundInResume: true,
            projectCount: 1,
            inProjects: true,
            weight: 0.8,
          })),
          education: [
            {
              degree: 'Bachelor of Technology',
              field: s.branch,
              institution: college.name,
              year: String(s.batchYear),
            },
          ],
          experience: [],
        },
        isDemo: true,
      });
    }
    studentDocs.push(studentProfile);
    studentEntries.push({ profile: studentProfile, user: studentUser, collegeIdx: s.collegeIdx, cgpa: s.cgpa });
  }

  // -------------------------------------------------------------
  // 5. JOB REQUIREMENTS (Draft, Published, Closed, Multi-College)
  // -------------------------------------------------------------
  console.log('[5/13] Seeding Job Requirements (Single & Multi-College)...');
  const jobRequirements = [];

  const reqConfigs = [
    {
      companyIdx: 0,
      title: 'Cloud Infrastructure Systems Engineer',
      description: 'Design and deploy robust distributed backend services, high-throughput message brokers, and containerized microservices.',
      packageLpa: 12.0,
      openings: 15,
      skills: ['React', 'Node.js', 'Python', 'AWS', 'Docker'],
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: ['CSE', 'IT'],
      batchYear: 2026,
      selectionRounds: ['Aptitude Platform Test', 'Technical Architecture', 'HR Discussion'],
      status: 'published',
    },
    {
      companyIdx: 0,
      title: 'Associate Full Stack Developer',
      description: 'Build responsive web dashboards, RESTful APIs, and integration layers with cloud relational databases.',
      packageLpa: 7.5,
      openings: 20,
      skills: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'Git'],
      minCgpa: 6.5,
      maxBacklogs: 1,
      allowedBranches: ['CSE', 'IT', 'ECE'],
      batchYear: 2026,
      selectionRounds: ['Online Assessment', 'Live Coding Round', 'Technical Interview'],
      status: 'published',
    },
    {
      companyIdx: 1,
      title: 'Embedded Firmware & Autonomous Systems Engineer',
      description: 'Develop low-level C/C++ firmware, RTOS device drivers, and real-time control algorithms for industrial robotic platforms.',
      packageLpa: 10.5,
      openings: 8,
      skills: ['Embedded C', 'C++', 'RTOS', 'ARM Cortex', 'IoT'],
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: ['ECE', 'MECH', 'CSE'],
      batchYear: 2026,
      selectionRounds: ['Firmware Platform Test', 'Hardware Interfacing', 'Technical Interview'],
      status: 'published',
    },
    {
      companyIdx: 2,
      title: 'Quantitative Systems & Algorithmic Trading Developer',
      description: 'Engineer high-frequency trading execution software, ultra-low latency network pipelines, and automated exchange market makers.',
      packageLpa: 18.0,
      openings: 5,
      skills: ['C++', 'Algorithms', 'Distributed Systems', 'Linux', 'Python'],
      minCgpa: 8.5,
      maxBacklogs: 0,
      allowedBranches: ['CSE', 'IT'],
      batchYear: 2026,
      selectionRounds: ['Math & Code Test', 'Low Latency Systems Round', 'Partner Interview'],
      status: 'published',
    },
    {
      companyIdx: 1,
      title: 'Junior Mechatronics Associate',
      description: 'Draft mechatronic assembly designs, test PLC controllers, and assist in automated machinery commissioning.',
      packageLpa: 4.5,
      openings: 12,
      skills: ['AutoCAD', 'SolidWorks', 'PLC Programming', 'Mechatronics'],
      minCgpa: 6.0,
      maxBacklogs: 1,
      allowedBranches: ['MECH', 'CIVIL'],
      batchYear: 2025,
      selectionRounds: ['CAD Test', 'Technical Interview'],
      status: 'draft',
    },
    {
      companyIdx: 2,
      title: 'Legacy Data Analyst Intern',
      description: 'Cleanse and validate financial transaction histories and draft performance summaries.',
      packageLpa: 3.5,
      openings: 6,
      skills: ['SQL', 'Python', 'Excel'],
      minCgpa: 5.5,
      maxBacklogs: 2,
      allowedBranches: ['CSE', 'IT', 'ECE', 'MECH', 'CIVIL'],
      batchYear: 2024,
      selectionRounds: ['Interview'],
      status: 'closed',
    },
  ];

  for (const rc of reqConfigs) {
    const comp = companyDocs[rc.companyIdx];
    let req = await JobRequirement.findOne({ company: comp._id, title: rc.title });
    if (!req) {
      req = await JobRequirement.create({
        company: comp._id,
        title: rc.title,
        description: rc.description,
        packageLpa: rc.packageLpa,
        openings: rc.openings,
        skills: rc.skills,
        minCgpa: rc.minCgpa,
        maxBacklogs: rc.maxBacklogs,
        allowedBranches: rc.allowedBranches,
        batchYear: rc.batchYear,
        selectionRounds: rc.selectionRounds,
        status: rc.status,
        isDemo: true,
      });
    }
    jobRequirements.push(req);
  }

  // -------------------------------------------------------------
  // 6. DRIVE REQUESTS (Covering Every Supported Status)
  // -------------------------------------------------------------
  console.log('[6/13] Seeding Drive Requests across All Lifecycle Statuses...');
  const driveRequests = [];

  const driveReqConfigs = [
    // 1. Pending
    { reqIdx: 0, collegeIdx: 2, status: 'pending', note: 'Drive requested by recruiter, awaiting TPO initial review.' },
    // 2. Accepted
    { reqIdx: 1, collegeIdx: 3, status: 'accepted', note: 'TPO accepted proposed dates; waiting recruiter confirmation.' },
    // 3. Rejected
    { reqIdx: 5, collegeIdx: 1, status: 'rejected', note: 'TPO declined request due to university semester examinations.' },
    // 4. Reschedule Proposed
    { reqIdx: 2, collegeIdx: 2, status: 'reschedule_proposed', note: 'TPO proposed moving drive 1 week forward to avoid fest conflicts.' },
    // 5. Recruiter Confirmed
    { reqIdx: 3, collegeIdx: 0, status: 'recruiter_confirmed', note: 'Recruiter accepted TPO proposed date; ready for publication.' },
    // 6. Scheduled
    { reqIdx: 0, collegeIdx: 0, status: 'scheduled', note: 'Mutually approved and finalized into official recruitment drive.' },
    // 7. Completed
    { reqIdx: 1, collegeIdx: 1, status: 'completed', note: 'Past recruitment cycle concluded successfully.' },
    // 8. Cancelled
    { reqIdx: 3, collegeIdx: 2, status: 'cancelled', note: 'Drive cancelled by hiring team due to headcount reallocation.' },
  ];

  for (const drc of driveReqConfigs) {
    const req = jobRequirements[drc.reqIdx];
    const college = collegeDocs[drc.collegeIdx];
    const proposedDates = [
      new Date(now.getTime() + 7 * 24 * 3600 * 1000),
      new Date(now.getTime() + 14 * 24 * 3600 * 1000),
    ];

    let dr = await DriveRequest.findOne({ jobRequirement: req._id, college: college._id, status: drc.status });
    if (!dr) {
      dr = await DriveRequest.create({
        jobRequirement: req._id,
        company: req.company,
        college: college._id,
        proposedDates,
        mode: 'on-campus',
        status: drc.status,
        confirmedDate: ['scheduled', 'completed', 'recruiter_confirmed'].includes(drc.status) ? proposedDates[0] : null,
        timeline: [
          {
            status: drc.status,
            note: drc.note,
            date: now,
          },
        ],
        messages: [
          {
            senderRole: 'recruiter',
            senderName: 'Recruiting Lead',
            text: `Initial campus drive request for ${req.title}.`,
            date: new Date(now.getTime() - 2 * 24 * 3600 * 1000),
          },
        ],
        isDemo: true,
      });
    }
    driveRequests.push(dr);
  }

  // -------------------------------------------------------------
  // 7. DRIVES (Published/Unpublished, Multi-College, Eligibility)
  // -------------------------------------------------------------
  console.log('[7/13] Seeding Recruitment Drives (Published, Unpublished, Multi-College)...');
  const driveDocs = [];

  const driveConfigs = [
    // Drive 1: NexaWave Cloud (Multi-College, Published, Open)
    {
      companyIdx: 0,
      primaryCollegeIdx: 0,
      allCollegeIdxs: [0, 1, 3], // Ahmedabad, Pune, Bengaluru
      role: 'Cloud Infrastructure Systems Engineer',
      packageLpa: 12.0,
      minCgpa: 7.5,
      maxBacklogs: 0,
      allowedBranches: ['CSE', 'IT'],
      lastDateOffsetDays: 5,
      driveDateOffsetDays: 10,
      status: 'open',
      isPublished: true,
      applicationsClosed: false,
      listFrozenAt: null,
      reqIdx: 0,
    },
    // Drive 2: Vayu Robotics (Single-College, Published, Applications Frozen)
    {
      companyIdx: 1,
      primaryCollegeIdx: 2,
      allCollegeIdxs: [2], // Kochi
      role: 'Embedded Firmware & Autonomous Systems Engineer',
      packageLpa: 10.5,
      minCgpa: 7.0,
      maxBacklogs: 0,
      allowedBranches: ['ECE', 'MECH', 'CSE'],
      lastDateOffsetDays: -1, // Applications closed yesterday
      driveDateOffsetDays: 4,
      status: 'open',
      isPublished: true,
      applicationsClosed: true,
      listFrozenAt: new Date(now.getTime() - 24 * 3600 * 1000),
      reqIdx: 2,
    },
    // Drive 3: QuantMatrix (Single-College, UNPUBLISHED - Security/Visibility Test)
    {
      companyIdx: 2,
      primaryCollegeIdx: 0,
      allCollegeIdxs: [0], // Ahmedabad
      role: 'Quantitative Systems & Algorithmic Trading Developer',
      packageLpa: 18.0,
      minCgpa: 8.5,
      maxBacklogs: 0,
      allowedBranches: ['CSE', 'IT'],
      lastDateOffsetDays: 7,
      driveDateOffsetDays: 14,
      status: 'open',
      isPublished: false, // Explicitly unpublished! Hidden from students!
      applicationsClosed: false,
      listFrozenAt: null,
      reqIdx: 3,
    },
    // Drive 4: NexaWave Full Stack (Single-College, In-Progress with Live/Completed Rounds)
    {
      companyIdx: 0,
      primaryCollegeIdx: 1,
      allCollegeIdxs: [1], // Pune
      role: 'Associate Full Stack Developer',
      packageLpa: 7.5,
      minCgpa: 6.5,
      maxBacklogs: 1,
      allowedBranches: ['CSE', 'IT', 'ECE'],
      lastDateOffsetDays: -3,
      driveDateOffsetDays: 2,
      status: 'open',
      isPublished: true,
      applicationsClosed: true,
      listFrozenAt: new Date(now.getTime() - 3 * 24 * 3600 * 1000),
      reqIdx: 1,
    },
    // Drive 5: Past Completed Drive
    {
      companyIdx: 1,
      primaryCollegeIdx: 3,
      allCollegeIdxs: [3], // Bengaluru
      role: 'Platform Reliability Engineer',
      packageLpa: 9.0,
      minCgpa: 6.5,
      maxBacklogs: 1,
      allowedBranches: ['CSE', 'IT', 'ECE'],
      lastDateOffsetDays: -35,
      driveDateOffsetDays: -30,
      status: 'closed',
      isPublished: true,
      applicationsClosed: true,
      listFrozenAt: new Date(now.getTime() - 35 * 24 * 3600 * 1000),
      reqIdx: 1,
    },
  ];

  for (const dc of driveConfigs) {
    const comp = companyDocs[dc.companyIdx];
    const college = collegeDocs[dc.primaryCollegeIdx];
    const colleges = dc.allCollegeIdxs.map((idx) => collegeDocs[idx]._id);
    const jobReq = jobRequirements[dc.reqIdx];

    let drive = await Drive.findOne({ company: comp._id, role: dc.role, college: college._id });
    if (!drive) {
      drive = await Drive.create({
        company: comp._id,
        college: college._id,
        colleges,
        jobRequirement: jobReq._id,
        role: dc.role,
        packageLpa: dc.packageLpa,
        location: comp.industry.includes('Robotics') ? 'Pune / Kochi' : 'Bengaluru / Pan India',
        venueOrMeetingLink: 'Campus Placement Complex / Virtual Meeting Suite',
        mode: 'on-campus',
        minCgpa: dc.minCgpa,
        maxBacklogs: dc.maxBacklogs,
        allowedBranches: dc.allowedBranches,
        lastDateToApply: new Date(now.getTime() + dc.lastDateOffsetDays * 24 * 3600 * 1000),
        driveDate: new Date(now.getTime() + dc.driveDateOffsetDays * 24 * 3600 * 1000),
        status: dc.status,
        isPublished: dc.isPublished,
        publishedAt: dc.isPublished ? new Date(now.getTime() - 4 * 24 * 3600 * 1000) : null,
        applicationsClosed: dc.applicationsClosed,
        listFrozenAt: dc.listFrozenAt,
        isDemo: true,
      });
    }
    driveDocs.push(drive);
  }

  // -------------------------------------------------------------
  // 8. APPLICATIONS (Every Status Spread Across Colleges)
  // -------------------------------------------------------------
  console.log('[8/13] Seeding Applications across Colleges & Drives...');
  const applicationDocs = [];

  // Helper to map student to applications
  // Drive 0 (NexaWave 12 LPA, Colleges 0, 1, 3): Eligible students apply
  const drive0Students = studentEntries
    .filter((e) => [0, 1, 3].includes(e.collegeIdx) && e.cgpa >= 7.5)
    .map((e) => e.profile);

  for (let i = 0; i < Math.min(drive0Students.length, 18); i++) {
    const st = drive0Students[i];
    let app = await Application.findOne({ student: st._id, drive: driveDocs[0]._id });
    if (!app) {
      const statuses = ['applied', 'shortlisted', 'applied', 'interview'];
      app = await Application.create({
        student: st._id,
        drive: driveDocs[0]._id,
        status: statuses[i % statuses.length],
        appliedOn: new Date(now.getTime() - 2 * 24 * 3600 * 1000),
        isDemo: true,
      });
    }
    applicationDocs.push(app);
  }

  // Drive 3 (Associate Full Stack, DriveDocs[3], College 1): Applications with varied statuses
  const drive3Students = studentDocs.filter((s) => s.college.toString() === collegeDocs[1]._id.toString());
  const drive3Statuses = ['applied', 'shortlisted', 'interview', 'selected', 'rejected'];

  for (let i = 0; i < drive3Students.length; i++) {
    const st = drive3Students[i];
    let app = await Application.findOne({ student: st._id, drive: driveDocs[3]._id });
    if (!app) {
      app = await Application.create({
        student: st._id,
        drive: driveDocs[3]._id,
        status: drive3Statuses[i % drive3Statuses.length],
        appliedOn: new Date(now.getTime() - 3 * 24 * 3600 * 1000),
        isDemo: true,
      });
    }
    applicationDocs.push(app);
  }

  // Drive 4 (Historical Closed Drive): Placed & Rejected students
  const drive4Students = studentDocs.filter((s) => s.college.toString() === collegeDocs[3]._id.toString());
  for (let i = 0; i < 8; i++) {
    const st = drive4Students[i];
    let app = await Application.findOne({ student: st._id, drive: driveDocs[4]._id });
    if (!app) {
      app = await Application.create({
        student: st._id,
        drive: driveDocs[4]._id,
        status: i < 4 ? 'selected' : 'rejected',
        appliedOn: new Date(now.getTime() - 32 * 24 * 3600 * 1000),
        isDemo: true,
      });
    }
    applicationDocs.push(app);
  }

  // -------------------------------------------------------------
  // 9. RECRUITMENT PIPELINE ROUNDS & PLATFORM TESTS
  // -------------------------------------------------------------
  console.log('[9/13] Seeding Multi-Delivery Rounds (Platform Tests, Online External, Offline, Interview)...');
  const roundDocs = [];

  // Round 1 for Drive 3: COMPLETED Platform Test with PUBLISHED results (leading to Round 2)
  let round1_drive3 = await Round.findOne({ drive: driveDocs[3]._id, order: 1 });
  if (!round1_drive3) {
    round1_drive3 = await Round.create({
      drive: driveDocs[3]._id,
      name: 'Round 1: Online Aptitude & Technical MCQs',
      order: 1,
      type: 'aptitude',
      deliveryMode: 'platform_test',
      status: 'completed',
      durationMinutes: 45,
      testWindowStart: new Date(now.getTime() - 4 * 3600 * 1000),
      testWindowEnd: new Date(now.getTime() - 2 * 3600 * 1000),
      cutoffScore: 4,
      resultsPublished: true,
      showScoreToStudents: true,
      isAssessmentPublished: true,
      assessmentPublishedAt: new Date(now.getTime() - 5 * 3600 * 1000),
      isDemo: true,
    });
  }
  roundDocs.push(round1_drive3);

  // Round 2 for Drive 3: Online External Technical Interview
  let round2_drive3 = await Round.findOne({ drive: driveDocs[3]._id, order: 2 });
  if (!round2_drive3) {
    round2_drive3 = await Round.create({
      drive: driveDocs[3]._id,
      name: 'Round 2: Technical Architecture Interview',
      order: 2,
      type: 'technical',
      deliveryMode: 'online_external',
      venueOrLink: 'https://meet.google.example/nexawave-tech-interview',
      status: 'scheduled',
      date: new Date(now.getTime() + 2 * 24 * 3600 * 1000),
      slotDurationMinutes: 30,
      isDemo: true,
    });
  }
  roundDocs.push(round2_drive3);

  // Round 3 for Drive 3: Offline Campus HR Interview
  let round3_drive3 = await Round.findOne({ drive: driveDocs[3]._id, order: 3 });
  if (!round3_drive3) {
    round3_drive3 = await Round.create({
      drive: driveDocs[3]._id,
      name: 'Round 3: HR & Cultural Alignment Interview',
      order: 3,
      type: 'hr',
      deliveryMode: 'offline_campus',
      venueOrLink: 'Sahyadri Campus Placement Block, Interview Room 3B',
      status: 'scheduled',
      date: new Date(now.getTime() + 3 * 24 * 3600 * 1000),
      slotDurationMinutes: 20,
      isDemo: true,
    });
  }
  roundDocs.push(round3_drive3);

  // Round 1 for Drive 0: LIVE Platform Test (Currently active window)
  let round1_drive0 = await Round.findOne({ drive: driveDocs[0]._id, order: 1 });
  if (!round1_drive0) {
    round1_drive0 = await Round.create({
      drive: driveDocs[0]._id,
      name: 'Round 1: Cloud & DSA Challenge',
      order: 1,
      type: 'aptitude',
      deliveryMode: 'platform_test',
      status: 'live',
      durationMinutes: 60,
      testWindowStart: new Date(now.getTime() - 30 * 60 * 1000),
      testWindowEnd: new Date(now.getTime() + 90 * 60 * 1000),
      cutoffScore: 6,
      resultsPublished: false,
      showScoreToStudents: false,
      isAssessmentPublished: true,
      assessmentPublishedAt: new Date(now.getTime() - 1 * 3600 * 1000),
      isDemo: true,
    });
  }
  roundDocs.push(round1_drive0);

  // Round 1 for Drive 1: COMPLETED Platform Test with RESULTS PENDING (Unpublished)
  let round1_drive1 = await Round.findOne({ drive: driveDocs[1]._id, order: 1 });
  if (!round1_drive1) {
    round1_drive1 = await Round.create({
      drive: driveDocs[1]._id,
      name: 'Round 1: Firmware Fundamentals',
      order: 1,
      type: 'aptitude',
      deliveryMode: 'platform_test',
      status: 'completed',
      durationMinutes: 30,
      testWindowStart: new Date(now.getTime() - 6 * 3600 * 1000),
      testWindowEnd: new Date(now.getTime() - 4 * 3600 * 1000),
      cutoffScore: 5,
      resultsPublished: false, // Hidden score!
      showScoreToStudents: false,
      isAssessmentPublished: true,
      assessmentPublishedAt: new Date(now.getTime() - 8 * 3600 * 1000),
      isDemo: true,
    });
  }
  roundDocs.push(round1_drive1);

  // Questions for Round 1 (Drive 3)
  const questionConfigs = [
    {
      text: 'What is the time complexity of searching for an element in a balanced Binary Search Tree (BST)?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctIndex: 1,
      marks: 2,
      section: 'Data Structures',
    },
    {
      text: 'Which HTTP method is idempotent and used to replace an entire resource representation?',
      options: ['POST', 'PATCH', 'PUT', 'CONNECT'],
      correctIndex: 2,
      marks: 2,
      section: 'Web Engineering',
    },
    {
      text: 'In relational database indexing, what data structure is most commonly used for B-Tree index implementations?',
      options: ['Red-Black Tree', 'B+ Tree', 'Heap', 'Trie'],
      correctIndex: 1,
      marks: 2,
      section: 'Databases',
    },
    {
      text: 'Which design pattern guarantees that a class has only one instance while providing a global access point to it?',
      options: ['Factory Method', 'Observer Pattern', 'Singleton Pattern', 'Decorator Pattern'],
      correctIndex: 2,
      marks: 2,
      section: 'Object Oriented Design',
    },
  ];

  for (let idx = 0; idx < questionConfigs.length; idx++) {
    const qc = questionConfigs[idx];
    let q = await Question.findOne({ round: round1_drive3._id, text: qc.text });
    if (!q) {
      await Question.create({
        round: round1_drive3._id,
        text: qc.text,
        options: qc.options,
        correctIndex: qc.correctIndex,
        marks: qc.marks,
        section: qc.section,
        order: idx + 1,
        isDemo: true,
      });
    }
  }

  // -------------------------------------------------------------
  // 10. ROUND PARTICIPANTS & TEST ATTEMPTS
  // -------------------------------------------------------------
  console.log('[10/13] Seeding Round Participants, Test Attempts (Submitted, In-Progress, Absent)...');
  const d3Apps = await Application.find({ drive: driveDocs[3]._id }).populate('student');

  // Enrolling candidates in Round 1 (Drive 3)
  for (let i = 0; i < d3Apps.length; i++) {
    const app = d3Apps[i];
    let participant = await RoundParticipant.findOne({ round: round1_drive3._id, student: app.student._id });
    if (!participant) {
      // Participant states:
      // i = 0, 1: Present & Cleared
      // i = 2: Present & Rejected
      // i = 3: Absent & Rejected
      // others: Present & Cleared
      const isAbsent = i === 3;
      const isFailed = i === 2;
      const attendance = isAbsent ? 'absent' : 'present';
      const result = isAbsent || isFailed ? 'rejected' : 'cleared';
      const score = isAbsent ? 0 : isFailed ? 2 : 8;

      participant = await RoundParticipant.create({
        round: round1_drive3._id,
        drive: driveDocs[3]._id,
        student: app.student._id,
        application: app._id,
        attendance,
        result,
        score,
        feedback: isAbsent ? 'Absent: Did not start test before window closed' : `Scored ${score}/8`,
        isDemo: true,
      });

      // Create matching TestAttempt if present
      if (!isAbsent) {
        let attempt = await TestAttempt.findOne({ round: round1_drive3._id, student: app.student._id });
        if (!attempt) {
          await TestAttempt.create({
            round: round1_drive3._id,
            student: app.student._id,
            application: app._id,
            status: 'submitted',
            score,
            percentage: (score / 8) * 100,
            startedAt: new Date(now.getTime() - 3.5 * 3600 * 1000),
            deadlineAt: new Date(now.getTime() - 2.5 * 3600 * 1000),
            submittedAt: new Date(now.getTime() - 2.8 * 3600 * 1000),
            answers: [],
            isDemo: true,
          });
        }
      }
    }
  }

  // Enrolling cleared candidates in Round 2 (Drive 3)
  const clearedD3Parts = await RoundParticipant.find({ round: round1_drive3._id, result: 'cleared' });
  for (const cp of clearedD3Parts) {
    let p2 = await RoundParticipant.findOne({ round: round2_drive3._id, student: cp.student });
    if (!p2) {
      await RoundParticipant.create({
        round: round2_drive3._id,
        drive: driveDocs[3]._id,
        student: cp.student,
        application: cp.application,
        attendance: 'pending',
        result: 'pending',
        isDemo: true,
      });
    }
  }

  // Enrolling Student into LIVE Round 1 (Drive 0) - Active Test taking attempt
  const d0App = applicationDocs.find((a) => a.drive.toString() === driveDocs[0]._id.toString());
  if (d0App) {
    let pLive = await RoundParticipant.findOne({ round: round1_drive0._id, student: d0App.student });
    if (!pLive) {
      await RoundParticipant.create({
        round: round1_drive0._id,
        drive: driveDocs[0]._id,
        student: d0App.student,
        application: d0App._id,
        attendance: 'present',
        result: 'pending',
        isDemo: true,
      });

      // In-Progress attempt
      await TestAttempt.create({
        round: round1_drive0._id,
        student: d0App.student,
        application: d0App._id,
        status: 'in_progress',
        startedAt: new Date(now.getTime() - 15 * 60 * 1000),
        deadlineAt: new Date(now.getTime() + 45 * 60 * 1000),
        answers: [],
        isDemo: true,
      });
    }
  }

  // Interview Panel & Slots for Round 2 (Technical Interview)
  let panel = await InterviewPanel.findOne({ round: round2_drive3._id });
  if (!panel) {
    panel = await InterviewPanel.create({
      round: round2_drive3._id,
      drive: driveDocs[3]._id,
      name: 'Cloud & FullStack Panel Alpha',
      venueOrLink: 'https://meet.google.example/panel-alpha',
      capacity: 1,
      interviewers: [
        { name: 'Alok Mathur', email: 'alok.interviewer@nexawave.example' },
        { name: 'Sundeep Varma', email: 'sundeep.tech@nexawave.example' },
      ],
      isDemo: true,
    });
  }

  if (clearedD3Parts.length > 0) {
    const candidateToSlot = clearedD3Parts[0];
    let slot = await InterviewSlot.findOne({ round: round2_drive3._id, student: candidateToSlot.student });
    if (!slot) {
      await InterviewSlot.create({
        round: round2_drive3._id,
        drive: driveDocs[3]._id,
        panel: panel._id,
        student: candidateToSlot.student,
        application: candidateToSlot.application,
        startTime: new Date(now.getTime() + 24 * 3600 * 1000),
        endTime: new Date(now.getTime() + 24.5 * 3600 * 1000),
        meetingLink: 'https://meet.google.example/panel-alpha',
        status: 'scheduled',
        queueNumber: 1,
        isDemo: true,
      });
    }
  }

  // -------------------------------------------------------------
  // 11. PLACEMENT OFFERS ACROSS COLLEGES (3.5 - 18 LPA)
  // -------------------------------------------------------------
  console.log('[11/13] Seeding Realistic Placements across All 4 Colleges...');
  const placementData = [
    // College 0: Ahmedabad
    { studentIdx: 0, compIdx: 0, packageLpa: 12.0, driveIdx: 0 },
    { studentIdx: 2, compIdx: 2, packageLpa: 18.0, driveIdx: 2 },
    { studentIdx: 4, compIdx: 1, packageLpa: 7.5, driveIdx: 1 },
    { studentIdx: 6, compIdx: 0, packageLpa: 8.0, driveIdx: 0 },
    // College 1: Pune
    { studentIdx: 12, compIdx: 0, packageLpa: 12.0, driveIdx: 0 },
    { studentIdx: 14, compIdx: 0, packageLpa: 7.5, driveIdx: 3 },
    { studentIdx: 16, compIdx: 1, packageLpa: 10.5, driveIdx: 1 },
    { studentIdx: 18, compIdx: 0, packageLpa: 7.5, driveIdx: 3 },
    // College 2: Kochi
    { studentIdx: 24, compIdx: 1, packageLpa: 10.5, driveIdx: 1 },
    { studentIdx: 26, compIdx: 1, packageLpa: 10.5, driveIdx: 1 },
    { studentIdx: 28, compIdx: 1, packageLpa: 8.5, driveIdx: 1 },
    { studentIdx: 30, compIdx: 0, packageLpa: 6.5, driveIdx: 0 },
    // College 3: Bengaluru
    { studentIdx: 36, compIdx: 2, packageLpa: 18.0, driveIdx: 2 },
    { studentIdx: 38, compIdx: 0, packageLpa: 12.0, driveIdx: 0 },
    { studentIdx: 40, compIdx: 1, packageLpa: 9.0, driveIdx: 4 },
    { studentIdx: 42, compIdx: 1, packageLpa: 9.0, driveIdx: 4 },
  ];

  for (const pd of placementData) {
    const st = studentDocs[pd.studentIdx];
    const comp = companyDocs[pd.compIdx];
    const drv = driveDocs[pd.driveIdx];

    let placement = await Placement.findOne({ student: st._id, drive: drv._id });
    if (!placement) {
      await Placement.create({
        student: st._id,
        company: comp._id,
        drive: drv._id,
        packageLpa: pd.packageLpa,
        offerDate: new Date(now.getTime() - 20 * 24 * 3600 * 1000),
        isDemo: true,
      });
    }
  }

  // -------------------------------------------------------------
  // 12. RESUME STUDIO (Resumes in every state, versions, reviews)
  // -------------------------------------------------------------
  console.log('[12/13] Seeding Resume Studio Artifacts (Draft, Active, Primary, Trashed, Reviews)...');
  const resumeStudents = [
    studentDocs[0],  // Aarav Patel
    studentDocs[1],  // Diya Joshi
    studentDocs[12], // Soham Kulkarni
    studentDocs[13], // Sakshi Deshmukh
    studentDocs[24], // Aryan Nair
    studentDocs[36], // Sarthak Hegde
  ];

  // Resume 1: Aarav Patel (Primary Active + Versions + Cover Letter + Review Approved)
  let resAarav = await Resume.findOne({ student: resumeStudents[0]._id, title: 'Full Stack Cloud Engineer Resume' });
  if (!resAarav) {
    resAarav = await Resume.create({
      student: resumeStudents[0]._id,
      college: resumeStudents[0].college,
      title: 'Full Stack Cloud Engineer Resume',
      templateId: 'software-engineer',
      isPrimary: true,
      archived: false,
      deleted: false,
      data: {
        personal: {
          fullName: 'Aarav Patel',
          email: 'aarav.patel@student.nirmaan.example',
          phone: '9000000301',
          location: 'Ahmedabad, Gujarat',
          github: 'https://github.example/aarav-cloud',
          linkedin: 'https://linkedin.example/in/aarav-patel',
        },
        summary: 'Proactive Computer Science engineer with expertise in distributed microservices, React dashboards, and containerized Docker deployments on AWS.',
        experience: [
          {
            title: 'Cloud Engineering Intern',
            company: 'NexaWave Software Labs',
            location: 'Ahmedabad, Gujarat',
            startDate: 'June 2025',
            endDate: 'August 2025',
            current: false,
            description: 'Architected automated container health check monitors reducing deployment failure rates by 28%. Orchestrated Docker compose configurations for local development.',
          },
        ],
        projects: [
          {
            name: 'Distributed Task Queue System',
            technologies: 'Node.js, Redis, Docker, Jest',
            description: 'Engineered an asynchronous task distribution worker handling 4,500 operations per minute with sub-50ms acknowledgement latencies.',
          },
        ],
        education: [
          {
            degree: 'Bachelor of Technology in Computer Science',
            institution: 'Nirmaan Institute of Technology, Ahmedabad',
            startDate: '2022',
            endDate: '2026',
            score: '9.2 CGPA',
          },
        ],
        skills: ['React', 'Node.js', 'Python', 'AWS', 'Docker', 'Redis', 'PostgreSQL'],
      },
      isDemo: true,
    });
  }

  // Tailored Resume Version for Aarav
  let verAarav = await ResumeVersion.findOne({ student: resumeStudents[0]._id, name: 'NexaWave Tailored Version' });
  if (!verAarav) {
    verAarav = await ResumeVersion.create({
      student: resumeStudents[0]._id,
      college: resumeStudents[0].college,
      name: 'NexaWave Tailored Version',
      targetRole: 'Cloud Infrastructure Systems Engineer',
      targetCompany: 'NexaWave Software Technologies',
      targetDrive: driveDocs[0]._id,
      resume: resAarav._id,
      source: 'ai-tailor',
      isDemo: true,
    });
  }

  // Cover Letter for Aarav
  let covAarav = await CoverLetter.findOne({ student: resumeStudents[0]._id, resume: resAarav._id });
  if (!covAarav) {
    await CoverLetter.create({
      student: resumeStudents[0]._id,
      college: resumeStudents[0].college,
      resume: resAarav._id,
      version: verAarav._id,
      drive: driveDocs[0]._id,
      role: 'Cloud Infrastructure Systems Engineer',
      company: 'NexaWave Software Technologies',
      content: 'Dear Hiring Team,\n\nI am writing to express my strong interest in the Cloud Infrastructure Systems Engineer position at NexaWave. With hands-on experience deploying containerized microservices and optimizing Redis task workers, I am eager to contribute to your high-throughput cloud platforms.',
      source: 'ai',
      isDemo: true,
    });
  }

  // TPO Resume Review for Aarav (Approved)
  let revAarav = await ResumeReview.findOne({ resume: resAarav._id });
  if (!revAarav) {
    await ResumeReview.create({
      resume: resAarav._id,
      student: resumeStudents[0]._id,
      tpo: tpoUserDocs[0]._id,
      college: resumeStudents[0].college,
      comment: 'Excellent ATS structure and strong quantifiable achievements in the internship and project sections. Approved for all top tier drives.',
      status: 'approved',
      isDemo: true,
    });
  }

  // Resume 2: Diya Joshi (Needs Revision Review)
  let resDiya = await Resume.findOne({ student: resumeStudents[1]._id });
  if (!resDiya) {
    resDiya = await Resume.create({
      student: resumeStudents[1]._id,
      college: resumeStudents[1].college,
      title: 'Backend Java Developer Resume',
      templateId: 'minimal-ats',
      isPrimary: true,
      archived: false,
      deleted: false,
      data: {
        personal: { fullName: 'Diya Joshi', email: 'diya.joshi@student.nirmaan.example' },
        summary: 'Backend software developer specializing in Spring Boot microservices, Kafka streaming, and MySQL database optimization.',
      },
      isDemo: true,
    });

    await ResumeReview.create({
      resume: resDiya._id,
      student: resumeStudents[1]._id,
      tpo: tpoUserDocs[0]._id,
      college: resumeStudents[1].college,
      comment: 'Please add metrics to your Spring Boot project section and detail your Kafka streaming pipeline configuration.',
      status: 'needs_revision',
      isDemo: true,
    });
  }

  // Resume 3: Soham Kulkarni (In Review)
  let resSoham = await Resume.findOne({ student: resumeStudents[2]._id });
  if (!resSoham) {
    resSoham = await Resume.create({
      student: resumeStudents[2]._id,
      college: resumeStudents[2].college,
      title: 'Enterprise Java Architecture Resume',
      templateId: 'modern-professional',
      isPrimary: true,
      archived: false,
      deleted: false,
      data: { personal: { fullName: 'Soham Kulkarni' } },
      isDemo: true,
    });

    await ResumeReview.create({
      resume: resSoham._id,
      student: resumeStudents[2]._id,
      tpo: tpoUserDocs[1]._id,
      college: resumeStudents[2].college,
      comment: 'Currently under review by Pune TPO cell.',
      status: 'in_review',
      isDemo: true,
    });
  }

  // Resume 4: Sakshi Deshmukh (Archived state)
  let resSakshi = await Resume.findOne({ student: resumeStudents[3]._id });
  if (!resSakshi) {
    await Resume.create({
      student: resumeStudents[3]._id,
      college: resumeStudents[3].college,
      title: 'Archived ML Research Resume',
      templateId: 'classic',
      isPrimary: false,
      archived: true,
      deleted: false,
      data: { personal: { fullName: 'Sakshi Deshmukh' } },
      isDemo: true,
    });
  }

  // Resume 5: Aryan Nair (Trashed / Soft-Deleted state)
  let resAryan = await Resume.findOne({ student: resumeStudents[4]._id });
  if (!resAryan) {
    await Resume.create({
      student: resumeStudents[4]._id,
      college: resumeStudents[4].college,
      title: 'Old Draft Resume (Trashed)',
      templateId: 'compact',
      isPrimary: false,
      archived: false,
      deleted: true,
      deletedAt: new Date(now.getTime() - 2 * 24 * 3600 * 1000),
      data: { personal: { fullName: 'Aryan Nair' } },
      isDemo: true,
    });
  }

  // Resume 6: Sarthak Hegde (Draft state)
  let resSarthak = await Resume.findOne({ student: resumeStudents[5]._id });
  if (!resSarthak) {
    await Resume.create({
      student: resumeStudents[5]._id,
      college: resumeStudents[5].college,
      title: 'Draft Full Stack Portfolio Resume',
      templateId: 'technical-projects',
      isPrimary: false,
      archived: false,
      deleted: false,
      draftUpdatedAt: new Date(now.getTime() - 1 * 3600 * 1000),
      data: { personal: { fullName: 'Sarthak Hegde' } },
      isDemo: true,
    });
  }

  // -------------------------------------------------------------
  // 13. NOTIFICATIONS, EMAIL LOGS, ASSISTANT CHAT & MOCK INTERVIEWS
  // -------------------------------------------------------------
  console.log('[13/13] Seeding Notifications, Email Logs, AI Assistant Chat & Mock Interviews...');

  // Notifications
  const notifUsers = [studentDocs[0].user, tpoUserDocs[0]._id, recruiterUserDocs[0]._id];
  const notifTypes = [
    { type: 'drive_published', msg: 'New recruitment drive published: NexaWave Cloud Infrastructure.' },
    { type: 'status_change', msg: 'Congratulations! Your application has been shortlisted for technical rounds.' },
    { type: 'slot_assigned', msg: 'Interview slot assigned for Technical Architecture Interview.' },
  ];

  for (let i = 0; i < notifTypes.length; i++) {
    const nt = notifTypes[i];
    let notif = await Notification.findOne({ user: notifUsers[i % notifUsers.length], message: nt.msg });
    if (!notif) {
      await Notification.create({
        user: notifUsers[i % notifUsers.length],
        type: nt.type,
        message: nt.msg,
        read: i === 0,
        isDemo: true,
      });
    }
  }

  // Email Logs (Sent & Failed)
  let emailLogSent = await EmailLog.findOne({ subject: 'Campus Drive Announcement: NexaWave Cloud' });
  if (!emailLogSent) {
    await EmailLog.create({
      user: studentDocs[0].user,
      recipientEmail: 'aarav.patel@student.nirmaan.example',
      recipientName: 'Aarav Patel',
      type: 'drive_published',
      subject: 'Campus Drive Announcement: NexaWave Cloud',
      status: 'sent',
      sentAt: new Date(now.getTime() - 24 * 3600 * 1000),
      college: collegeDocs[0]._id,
      isDemo: true,
    });
  }

  let emailLogFailed = await EmailLog.findOne({ subject: 'Interview Slot Assigned: Technical Round 2' });
  if (!emailLogFailed) {
    await EmailLog.create({
      user: studentDocs[1].user,
      recipientEmail: 'diya.joshi@student.nirmaan.example',
      recipientName: 'Diya Joshi',
      type: 'slot_assigned',
      subject: 'Interview Slot Assigned: Technical Round 2',
      status: 'failed',
      attempts: 3,
      error: 'Simulated recipient mailbox offline/unreachable',
      college: collegeDocs[0]._id,
      isDemo: true,
    });
  }

  // AI Assistant Chat Logs
  const convIdStudent = 'demo-conv-student-001';
  let chatLog1 = await ChatLog.findOne({ conversationId: convIdStudent });
  if (!chatLog1) {
    await ChatLog.create({
      conversationId: convIdStudent,
      user: studentDocs[0].user,
      role: 'student',
      college: collegeDocs[0]._id,
      sender: 'user',
      question: 'How can I optimize my resume for cloud systems roles at companies like NexaWave?',
      content: 'How can I optimize my resume for cloud systems roles at companies like NexaWave?',
      isDemo: true,
    });

    await ChatLog.create({
      conversationId: convIdStudent,
      user: studentDocs[0].user,
      role: 'student',
      college: collegeDocs[0]._id,
      sender: 'assistant',
      content: 'Focus on highlighting your experience with containerization (Docker, Kubernetes) and quantitative metrics. In your Distributed Task Queue project, emphasize the 4,500 operations/min throughput and sub-50ms latency.',
      isDemo: true,
    });
  }

  // Mock Interview Sessions
  let mock1 = await MockInterviewSession.findOne({ student: studentDocs[0]._id });
  if (!mock1) {
    await MockInterviewSession.create({
      student: studentDocs[0]._id,
      college: collegeDocs[0]._id,
      targetRole: 'Backend Systems Engineer',
      type: 'technical',
      difficulty: 'intermediate',
      status: 'completed',
      overallScore: 84,
      questions: [
        {
          questionId: 'q-demo-1',
          question: 'How would you mitigate thundering herd problems in a distributed cache like Redis?',
          category: 'system_design',
        },
      ],
      answers: [
        {
          questionId: 'q-demo-1',
          answer: 'I would employ mutual exclusion locks (mutexes) around cache misses, combined with probabilistic early expiration (XFetch) and background cache refresh routines.',
          score: { correctness: 88, clarity: 85, depth: 82, overall: 85 },
          feedback: 'Very thorough response demonstrating solid distributed systems understanding. Correctly identified mutex locking and probabilistic early expiration.',
          sampleAnswer: 'Use Redis distributed locks (Redlock/SETNX) around cache miss queries and probabilistic early expiration (XFetch) to stagger background cache re-population.',
        },
      ],
      isDemo: true,
    });
  }

  // -------------------------------------------------------------
  // SEED SUMMARY COUNTS
  // -------------------------------------------------------------
  const summaryCounts = {
    Colleges: await College.countDocuments({ isDemo: true }),
    Users: await User.countDocuments({ isDemo: true }),
    Students: await Student.countDocuments({ isDemo: true }),
    Companies: await Company.countDocuments({ isDemo: true }),
    JobRequirements: await JobRequirement.countDocuments({ isDemo: true }),
    DriveRequests: await DriveRequest.countDocuments({ isDemo: true }),
    Drives: await Drive.countDocuments({ isDemo: true }),
    Applications: await Application.countDocuments({ isDemo: true }),
    Rounds: await Round.countDocuments({ isDemo: true }),
    Questions: await Question.countDocuments({ isDemo: true }),
    RoundParticipants: await RoundParticipant.countDocuments({ isDemo: true }),
    TestAttempts: await TestAttempt.countDocuments({ isDemo: true }),
    Placements: await Placement.countDocuments({ isDemo: true }),
    Resumes: await Resume.countDocuments({ isDemo: true }),
    ResumeVersions: await ResumeVersion.countDocuments({ isDemo: true }),
    ResumeReviews: await ResumeReview.countDocuments({ isDemo: true }),
    CoverLetters: await CoverLetter.countDocuments({ isDemo: true }),
    Notifications: await Notification.countDocuments({ isDemo: true }),
    EmailLogs: await EmailLog.countDocuments({ isDemo: true }),
    ChatLogs: await ChatLog.countDocuments({ isDemo: true }),
    MockInterviews: await MockInterviewSession.countDocuments({ isDemo: true }),
  };

  console.log('\n================================================================');
  console.log('       DEMO SEED COMPLETED SUCCESSFULLY (100% IDEMPOTENT)       ');
  console.log('================================================================');
  console.table(summaryCounts);

  if (shouldDisconnect) {
    await mongoose.disconnect();
  }

  return { summaryCounts, seedPassword };
};

// Handle CLI execution directly
if (require.main === module) {
  const isReset = process.argv.includes('--reset');
  if (isReset) {
    resetDemoData()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('Reset failed:', err.message);
        process.exit(1);
      });
  } else {
    runDemoSeed()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('Seed failed:', err.message);
        process.exit(1);
      });
  }
}

module.exports = {
  runDemoSeed,
  resetDemoData,
  validateTargetDatabase,
};
