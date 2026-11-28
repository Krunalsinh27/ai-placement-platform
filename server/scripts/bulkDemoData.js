/**
 * bulkDemoData.js
 *
 * High-performance, realistic, and idempotent bulk demo data loader.
 * Designed for stress testing, analytics demonstrations, and comprehensive QA.
 *
 * SAFETY GUARDS:
 * 1. Default mode is DRY RUN (prints planned dataset, writes nothing to database).
 * 2. Writes require BOTH '--apply' AND '--confirm-db=<exact db name from MONGO_URI>'.
 * 3. Database name MUST strictly end with '_demo', '_dev', or '_test' (checked via seedGuard).
 * 4. Explicitly refuses 'placement_management' or any production/staging database (NO OVERRIDE).
 * 5. Strictly forces EMAIL_MODE=console and refuses to run if non-console email mode is set.
 * 6. Every document is stamped with { isDemo: true, demoSet: 'bulk' } for clean, isolated reset.
 * 7. DEMO_SEED_PASSWORD environment variable is required (min 12 chars); hashed ONCE with bcrypt.
 * 8. Fixed RNG seed guarantees 100% reproducible, idempotent data generation across multiple runs.
 */

const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Load environment variables from server/.env if present
dotenv.config({ path: path.join(__dirname, '../.env') });

// Enforce and guard email mode
if (process.env.EMAIL_MODE && process.env.EMAIL_MODE.trim().toLowerCase() !== 'console') {
  console.error('\n❌ FATAL: EMAIL_MODE must be "console". Refusing to run bulk demo data loader.');
  process.exit(1);
}
process.env.EMAIL_MODE = 'console';

const { parseMongoUri, assertSafeSeedEnvironment } = require('../utils/seedGuard');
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
// DETERMINISTIC PRNG (Mulberry32) & DISTRIBUTIONS
// -------------------------------------------------------------

function createPrng(seed = 421337) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Normal distribution generator (Box-Muller)
function nextGaussian(prng, mean = 7.4, sd = 0.8, min = 5.0, max = 9.7) {
  let u = 0, v = 0;
  while (u === 0) u = prng();
  while (v === 0) v = prng();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  const val = mean + z * sd;
  const clamped = Math.max(min, Math.min(max, val));
  return Math.round(clamped * 100) / 100;
}

function pickRandom(arr, prng) {
  return arr[Math.floor(prng() * arr.length)];
}

// -------------------------------------------------------------
// RICH NAME & LOCATION POOLS (Believable, Non-Repeated Indian Data)
// -------------------------------------------------------------

const FIRST_NAMES = [
  'Aarav', 'Aakash', 'Aayush', 'Abhay', 'Abhinav', 'Abhishek', 'Adarsh', 'Aditi', 'Aditya', 'Ajay',
  'Akanksha', 'Akash', 'Akhil', 'Alok', 'Aman', 'Amar', 'Amit', 'Amrita', 'Anand', 'Ananya',
  'Aniket', 'Aniruddh', 'Anjali', 'Ankita', 'Anshul', 'Anushka', 'Aravind', 'Archana', 'Arjun', 'Arnav',
  'Arpan', 'Arun', 'Arunabh', 'Arya', 'Aryan', 'Ashish', 'Ashwini', 'Ayush', 'Bharat', 'Bhaskar',
  'Bhavna', 'Bhavya', 'Chaitanya', 'Chetan', 'Chinmay', 'Deepak', 'Deepika', 'Dev', 'Devansh', 'Devika',
  'Dhananjay', 'Dheeraj', 'Dhruv', 'Diksha', 'Dilip', 'Divya', 'Divyansh', 'Diya', 'Ganesh', 'Gaurav',
  'Gayatri', 'Girish', 'Gopal', 'Gunjan', 'Harish', 'Harshit', 'Harshita', 'Hemant', 'Himanshu', 'Ira',
  'Isha', 'Ishaan', 'Jatin', 'Jaya', 'Jayant', 'Kalyan', 'Karan', 'Karthik', 'Kavita', 'Kavya',
  'Keshav', 'Kiran', 'Kishan', 'Komal', 'Krishna', 'Krunal', 'Kuldeep', 'Lalit', 'Laxman', 'Madhav',
  'Madhuri', 'Mahesh', 'Manan', 'Manish', 'Manisha', 'Manoj', 'Mayank', 'Meera', 'Mohan', 'Mohit',
  'Mukesh', 'Naman', 'Namrata', 'Naveen', 'Navya', 'Neelam', 'Neha', 'Nidhi', 'Nikhil', 'Nikita',
  'Nirav', 'Nirmal', 'Nisha', 'Nishant', 'Nitin', 'Omkar', 'Pallavi', 'Pankaj', 'Parag', 'Parth',
  'Pawan', 'Payal', 'Piyush', 'Pooja', 'Pradeep', 'Prakash', 'Pranav', 'Pranay', 'Prasad', 'Prateek',
  'Pratibha', 'Prerna', 'Pritam', 'Priya', 'Priyanka', 'Pushkar', 'Rahul', 'Raj', 'Rajat', 'Rajeev',
  'Rajendra', 'Rajesh', 'Rakesh', 'Rakhi', 'Ram', 'Ramesh', 'Rashmi', 'Ravi', 'Rhea', 'Riddhima',
  'Rishabh', 'Rishi', 'Ritika', 'Ritu', 'Rohan', 'Rohit', 'Ruchira', 'Rupesh', 'Sachin', 'Sagar',
  'Sahil', 'Sakshi', 'Sameer', 'Sandhya', 'Sandip', 'Sangeeta', 'Sanjay', 'Sanjeev', 'Sanya', 'Sarita',
  'Sarthak', 'Satish', 'Saurabh', 'Shailesh', 'Shankar', 'Shantanu', 'Sharad', 'Shashi', 'Shikha', 'Shivam',
  'Shivani', 'Shreya', 'Shubham', 'Siddharth', 'Simran', 'Sneha', 'Snehal', 'Soham', 'Sonali', 'Sourav',
  'Sreeram', 'Subhash', 'Sudhir', 'Sujata', 'Sumit', 'Sunil', 'Sunita', 'Suraj', 'Suresh', 'Surya',
  'Swapnil', 'Tanmay', 'Tanvi', 'Tarun', 'Tejas', 'Uday', 'Uma', 'Umang', 'Utkarsh', 'Uttam',
  'Vaibhav', 'Vaishali', 'Vaishnavi', 'Varun', 'Vedant', 'Vidhi', 'Vijay', 'Vikas', 'Vikram', 'Vinay',
  'Vineet', 'Vipul', 'Vishal', 'Vivek', 'Yash', 'Yogesh', 'Zoya'
];

const LAST_NAMES = [
  'Acharya', 'Adiga', 'Agarwal', 'Agrawal', 'Ahluwalia', 'Apte', 'Ayyangar', 'Bapat', 'Banerjee', 'Barman',
  'Basu', 'Bhaduri', 'Bhagwat', 'Bhardwaj', 'Bhat', 'Bhatia', 'Bhatt', 'Bhattacharya', 'Bose', 'Chakraborty',
  'Chandran', 'Chatterjee', 'Chauhan', 'Chawla', 'Chitnis', 'Chopra', 'Choudhury', 'Dadhich', 'Dalal', 'Damodaran',
  'Dandekar', 'Das', 'Dasgupta', 'Dave', 'Desai', 'Deshmukh', 'Deshpande', 'Dey', 'Dhar', 'Dhawan',
  'Dikshit', 'Dravid', 'Dubey', 'Dutta', 'Gaikwad', 'Garg', 'Gawde', 'Ghosh', 'Gill', 'Gokhale',
  'Goswami', 'Grover', 'Guha', 'Gujral', 'Gupta', 'Hegde', 'Holkar', 'Iyer', 'Iyengar', 'Jadhav',
  'Jain', 'Jaiswal', 'Jha', 'Joshi', 'Kaimal', 'Kale', 'Kamath', 'Kapoor', 'Kapur', 'Karmakar',
  'Kaul', 'Kaushik', 'Kelkar', 'Khanna', 'Khatri', 'Khurana', 'Kirloskar', 'Kothari', 'Kulkarni', 'Kumar',
  'Kundu', 'Kurup', 'Lahiri', 'Lal', 'Mahajan', 'Mahapatra', 'Majumdar', 'Malhotra', 'Malik', 'Mallick',
  'Mani', 'Marathe', 'Mathur', 'Mazumdar', 'Mehra', 'Mehta', 'Menon', 'Mishra', 'Mitra', 'Modi',
  'Mohan', 'Mohanty', 'More', 'Mukherjee', 'Mukhopadhyay', 'Nadkarni', 'Naik', 'Nair', 'Nambiar', 'Namboodiri',
  'Narayan', 'Narayanan', 'Natarajan', 'Nayak', 'Negi', 'Pai', 'Pal', 'Pande', 'Pandey', 'Panicker',
  'Pant', 'Paranjpe', 'Patel', 'Patil', 'Patnaik', 'Pillai', 'Prabhu', 'Prajapati', 'Purohit', 'Raghunath',
  'Rai', 'Rajagopalan', 'Ranganathan', 'Rao', 'Rathore', 'Raval', 'Rawat', 'Ray', 'Reddy', 'Roy',
  'Saha', 'Sahay', 'Sarin', 'Sarkar', 'Sarma', 'Saxena', 'Sehgal', 'Sen', 'Sengupta', 'Seth',
  'Sethi', 'Shah', 'Sharma', 'Shenoy', 'Shetty', 'Shinde', 'Shukla', 'Singh', 'Singhal', 'Sinha',
  'Solanki', 'Somayaji', 'Srivastava', 'Subramanian', 'Swamy', 'Talwar', 'Tendulkar', 'Tewari', 'Thakur', 'Thomas',
  'Tiwari', 'Trivedi', 'Upadhyay', 'Varma', 'Verma', 'Vohra', 'Vora', 'Vyas', 'Wadekar', 'Warrier', 'Yadav'
];

// 18 Fictional Colleges in 3 Tiers across ~10 States
const BULK_COLLEGES = [
  // TIER 1 (Premier: 5 colleges)
  {
    tier: 'premier',
    code: 'BULK-ANIT',
    name: 'Apex National Institute of Technology, Nagpur',
    slug: 'apex-nagpur',
    city: 'Nagpur',
    state: 'Maharashtra',
    contactEmail: 'tpo@apex-nagpur.example',
    contactPhone: '9000001001',
    tpos: [{ name: 'Dr. Vivek Deshpande', email: 'tpo@apex-nagpur.example' }],
    targetStudentCount: 58,
  },
  {
    tier: 'premier',
    code: 'BULK-VIAT',
    name: 'Vellore Institute of Advanced Technology, Vellore',
    slug: 'viat-vellore',
    city: 'Vellore',
    state: 'Tamil Nadu',
    contactEmail: 'tpo@viat-vellore.example',
    contactPhone: '9000001002',
    tpos: [{ name: 'Prof. S. Ranganathan', email: 'tpo@viat-vellore.example' }],
    targetStudentCount: 60,
  },
  {
    tier: 'premier',
    code: 'BULK-IDIT',
    name: 'Indraprastha Institute of Advanced Technology, Delhi',
    slug: 'iiat-delhi',
    city: 'New Delhi',
    state: 'Delhi',
    contactEmail: 'tpo@iiat-delhi.example',
    contactPhone: '9000001003',
    tpos: [{ name: 'Dr. Neeraj Mathur', email: 'tpo@iiat-delhi.example' }],
    targetStudentCount: 56,
  },
  {
    tier: 'premier',
    code: 'BULK-MNIE',
    name: 'Malaviya National Institute of Engineering, Jaipur',
    slug: 'mnie-jaipur',
    city: 'Jaipur',
    state: 'Rajasthan',
    contactEmail: 'tpo@mnie-jaipur.example',
    contactPhone: '9000001004',
    tpos: [{ name: 'Prof. Alok Rathore', email: 'tpo@mnie-jaipur.example' }],
    targetStudentCount: 55,
  },
  {
    tier: 'premier',
    code: 'BULK-KITS',
    name: 'Konkan Institute of Technology & Science, Mangalore',
    slug: 'kits-mangalore',
    city: 'Mangalore',
    state: 'Karnataka',
    contactEmail: 'tpo@kits-mangalore.example',
    contactPhone: '9000001005',
    tpos: [{ name: 'Dr. Gautham Shenoy', email: 'tpo@kits-mangalore.example' }],
    targetStudentCount: 54,
  },

  // TIER 2 (Mid: 7 colleges)
  {
    tier: 'mid',
    code: 'BULK-SIEP',
    name: 'Sahyadri Institute of Engineering, Pune',
    slug: 'sie-pune',
    city: 'Pune',
    state: 'Maharashtra',
    contactEmail: 'tpo@sie-pune.example',
    contactPhone: '9000001006',
    tpos: [{ name: 'Prof. Sunita Kulkarni', email: 'tpo@sie-pune.example' }],
    targetStudentCount: 56,
  },
  {
    tier: 'mid',
    code: 'BULK-NECV',
    name: 'Nirmaan Engineering College, Vadodara',
    slug: 'nec-vadodara',
    city: 'Vadodara',
    state: 'Gujarat',
    contactEmail: 'tpo@nec-vadodara.example',
    contactPhone: '9000001007',
    tpos: [{ name: 'Dr. Jayesh Dave', email: 'tpo@nec-vadodara.example' }],
    targetStudentCount: 55,
  },
  {
    tier: 'mid',
    code: 'BULK-DCER',
    name: 'Deccan College of Engineering & Research, Hyderabad',
    slug: 'dcer-hyderabad',
    city: 'Hyderabad',
    state: 'Telangana',
    contactEmail: 'tpo@dcer-hyderabad.example',
    contactPhone: '9000001008',
    tpos: [{ name: 'Prof. P. V. Ramana Rao', email: 'tpo@dcer-hyderabad.example' }],
    targetStudentCount: 58,
  },
  {
    tier: 'mid',
    code: 'BULK-KEIB',
    name: 'Kalinga Engineering Institute, Bhubaneswar',
    slug: 'kei-bhubaneswar',
    city: 'Bhubaneswar',
    state: 'Odisha',
    contactEmail: 'tpo@kei-bhubaneswar.example',
    contactPhone: '9000001009',
    tpos: [{ name: 'Dr. Biswajit Mohanty', email: 'tpo@kei-bhubaneswar.example' }],
    targetStudentCount: 52,
  },
  {
    tier: 'mid',
    code: 'BULK-VITB',
    name: 'Vindhya Institute of Technology, Bhopal',
    slug: 'vit-bhopal',
    city: 'Bhopal',
    state: 'Madhya Pradesh',
    contactEmail: 'tpo@vit-bhopal.example',
    contactPhone: '9000001010',
    tpos: [{ name: 'Prof. Rajesh Saxena', email: 'tpo@vit-bhopal.example' }],
    targetStudentCount: 54,
  },
  {
    tier: 'mid',
    code: 'BULK-CIEM',
    name: 'Chola Institute of Engineering, Madurai',
    slug: 'cie-madurai',
    city: 'Madurai',
    state: 'Tamil Nadu',
    contactEmail: 'tpo@cie-madurai.example',
    contactPhone: '9000001011',
    tpos: [{ name: 'Dr. M. Natarajan', email: 'tpo@cie-madurai.example' }],
    targetStudentCount: 55,
  },
  {
    tier: 'mid',
    code: 'BULK-PCTK',
    name: 'Periyar College of Technology, Kochi',
    slug: 'pct-kochi',
    city: 'Kochi',
    state: 'Kerala',
    contactEmail: 'tpo@pct-kochi.example',
    contactPhone: '9000001012',
    tpos: [{ name: 'Prof. Elizabeth Thomas', email: 'tpo@pct-kochi.example' }],
    targetStudentCount: 53,
  },

  // TIER 3 (Tier 3: 6 colleges)
  {
    tier: 'tier-3',
    code: 'BULK-GVIT',
    name: 'Ganga Valley Institute of Technology, Varanasi',
    slug: 'gvit-varanasi',
    city: 'Varanasi',
    state: 'Uttar Pradesh',
    contactEmail: 'tpo@gvit-varanasi.example',
    contactPhone: '9000001013',
    tpos: [{ name: 'Dr. Manoj Tripathi', email: 'tpo@gvit-varanasi.example' }],
    targetStudentCount: 52,
  },
  {
    tier: 'tier-3',
    code: 'BULK-MECJ',
    name: 'Marwar Engineering College, Jodhpur',
    slug: 'mec-jodhpur',
    city: 'Jodhpur',
    state: 'Rajasthan',
    contactEmail: 'tpo@mec-jodhpur.example',
    contactPhone: '9000001014',
    tpos: [{ name: 'Prof. Devendra Bhati', email: 'tpo@mec-jodhpur.example' }],
    targetStudentCount: 50,
  },
  {
    tier: 'tier-3',
    code: 'BULK-SITD',
    name: 'Shivalik Institute of Technology, Dehradun',
    slug: 'sit-dehradun',
    city: 'Dehradun',
    state: 'Uttarakhand',
    contactEmail: 'tpo@sit-dehradun.example',
    contactPhone: '9000001015',
    tpos: [{ name: 'Dr. Anil Rawat', email: 'tpo@sit-dehradun.example' }],
    targetStudentCount: 53,
  },
  {
    tier: 'tier-3',
    code: 'BULK-SCEJ',
    name: 'Satpura College of Engineering, Jabalpur',
    slug: 'scej-jabalpur',
    city: 'Jabalpur',
    state: 'Madhya Pradesh',
    contactEmail: 'tpo@scej-jabalpur.example',
    contactPhone: '9000001016',
    tpos: [{ name: 'Prof. Anand Choubey', email: 'tpo@scej-jabalpur.example' }],
    targetStudentCount: 50,
  },
  {
    tier: 'tier-3',
    code: 'BULK-GIEN',
    name: 'Godavari Institute of Engineering, Nashik',
    slug: 'gie-nashik',
    city: 'Nashik',
    state: 'Maharashtra',
    contactEmail: 'tpo@gie-nashik.example',
    contactPhone: '9000001017',
    tpos: [{ name: 'Dr. Sudhakar More', email: 'tpo@gie-nashik.example' }],
    targetStudentCount: 51,
  },
  {
    tier: 'tier-3',
    code: 'BULK-BECG',
    name: 'Brahmaputra Engineering College, Guwahati',
    slug: 'bec-guwahati',
    city: 'Guwahati',
    state: 'Assam',
    contactEmail: 'tpo@bec-guwahati.example',
    contactPhone: '9000001018',
    tpos: [{ name: 'Prof. Pranjal Baruah', email: 'tpo@bec-guwahati.example' }],
    targetStudentCount: 50,
  },
];

// 22 Fictional Companies across Diverse Industries & Package Ranges
const BULK_COMPANIES = [
  { name: 'NexaWave Cloud Systems', industry: 'Cloud & Distributed Systems', website: 'https://demo-nexawave.example', slug: 'nexawave', recruiterName: 'Alok Mathur', email: 'recruiter@nexawave.example', defaultPackage: 16.0, tierPreference: ['premier', 'mid'] },
  { name: 'QuantMatrix FinTech Labs', industry: 'Quantitative Finance & High-Freq Trading', website: 'https://demo-quantmatrix.example', slug: 'quantmatrix', recruiterName: 'Siddharth Trivedi', email: 'recruiter@quantmatrix.example', defaultPackage: 26.0, tierPreference: ['premier'] },
  { name: 'Vayu Robotics & Automation', industry: 'Industrial IoT & Robotics', website: 'https://demo-vayurobotics.example', slug: 'vayurobotics', recruiterName: 'Karthik Iyer', email: 'recruiter@vayurobotics.example', defaultPackage: 11.5, tierPreference: ['premier', 'mid'] },
  { name: 'Aura HealthTech Solutions', industry: 'Medical Imaging AI & Telehealth', website: 'https://demo-aurahealth.example', slug: 'aurahealth', recruiterName: 'Deepak Varma', email: 'recruiter@aurahealth.example', defaultPackage: 9.0, tierPreference: ['premier', 'mid', 'tier-3'] },
  { name: 'Zenith Global Consulting', industry: 'IT Services & Digital Transformation', website: 'https://demo-zenithconsulting.example', slug: 'zenithconsulting', recruiterName: 'Priya Chawla', email: 'recruiter@zenithconsulting.example', defaultPackage: 5.5, tierPreference: ['premier', 'mid', 'tier-3'] },
  { name: 'CogniCore Intelligence', industry: 'Enterprise GenAI & Decision Engines', website: 'https://demo-cognicore.example', slug: 'cognicore', recruiterName: 'Rohan Mehra', email: 'recruiter@cognicore.example', defaultPackage: 18.0, tierPreference: ['premier', 'mid'] },
  { name: 'Stratos Cyber Defense', industry: 'Zero-Trust Cybersecurity & Threat Intel', website: 'https://demo-stratosdefense.example', slug: 'stratosdefense', recruiterName: 'Sneha Nambiar', email: 'recruiter@stratosdefense.example', defaultPackage: 13.0, tierPreference: ['premier', 'mid'] },
  { name: 'UrbanLogix Mobility', industry: 'EV Fleet Telematics & Embedded Firmware', website: 'https://demo-urbanlogix.example', slug: 'urbanlogix', recruiterName: 'Arjun Sen', email: 'recruiter@urbanlogix.example', defaultPackage: 8.5, tierPreference: ['premier', 'mid', 'tier-3'] },
  { name: 'Finova Capital Markets', industry: 'Core Banking APIs & Microservices', website: 'https://demo-finovacapital.example', slug: 'finovacapital', recruiterName: 'Kavita Joshi', email: 'recruiter@finovacapital.example', defaultPackage: 10.0, tierPreference: ['premier', 'mid'] },
  { name: 'EduVerse Learning Labs', industry: 'EdTech & Adaptive Learning Platforms', website: 'https://demo-eduverse.example', slug: 'eduverse', recruiterName: 'Mohit Rao', email: 'recruiter@eduverse.example', defaultPackage: 6.5, tierPreference: ['mid', 'tier-3'] },
  { name: 'TerraFirma Infrastructures', industry: 'Civil Engineering & Smart City EPC', website: 'https://demo-terrafirma.example', slug: 'terrafirma', recruiterName: 'Gaurav Patel', email: 'recruiter@terrafirma.example', defaultPackage: 5.8, tierPreference: ['mid', 'tier-3'] },
  { name: 'AgroPulse Precision Agri', industry: 'Agritech Sensing & Autonomous Drone Fleet', website: 'https://demo-agropulse.example', slug: 'agropulse', recruiterName: 'Sunil Nair', email: 'recruiter@agropulse.example', defaultPackage: 7.0, tierPreference: ['mid', 'tier-3'] },
  { name: 'HyperScale CDN Networks', industry: 'Edge Compute & Ultra-Low Latency Video', website: 'https://demo-hyperscalecdn.example', slug: 'hyperscalecdn', recruiterName: 'Divya Sharma', email: 'recruiter@hyperscalecdn.example', defaultPackage: 20.0, tierPreference: ['premier'] },
  { name: 'Kalyan Heavy Machineries', industry: 'Turbine Manufacturing & Power Grids', website: 'https://demo-kalyanmachinery.example', slug: 'kalyanmachinery', recruiterName: 'Rajesh Solanki', email: 'recruiter@kalyanmachinery.example', defaultPackage: 4.8, tierPreference: ['mid', 'tier-3'] },
  { name: 'OmniCommerce Digital', industry: 'Headless E-Commerce & Inventory OMS', website: 'https://demo-omnicommerce.example', slug: 'omnicommerce', recruiterName: 'Neha Bhatt', email: 'recruiter@omnicommerce.example', defaultPackage: 8.0, tierPreference: ['premier', 'mid', 'tier-3'] },
  { name: 'VoltDynamic Semiconductors', industry: 'VLSI Design & ASIC Emulation', website: 'https://demo-voltdynamic.example', slug: 'voltdynamic', recruiterName: 'Manish Hegde', email: 'recruiter@voltdynamic.example', defaultPackage: 17.0, tierPreference: ['premier', 'mid'] },
  { name: 'BlueOcean Supply Chains', industry: 'Warehouse Management & Freight Tech', website: 'https://demo-blueoceansc.example', slug: 'blueoceansc', recruiterName: 'Pooja Kapoor', email: 'recruiter@blueoceansc.example', defaultPackage: 6.2, tierPreference: ['mid', 'tier-3'] },
  { name: 'BioGenix Therapeutics', industry: 'Biopharma Informatics & Process Automation', website: 'https://demo-biogenixthera.example', slug: 'biogenixthera', recruiterName: 'Harshita Dey', email: 'recruiter@biogenixthera.example', defaultPackage: 7.8, tierPreference: ['premier', 'mid'] },
  { name: 'Apex Infotech Global', industry: 'Enterprise ERP & Modernization Services', website: 'https://demo-apexinfotech.example', slug: 'apexinfotech', recruiterName: 'Nitin Kulkarni', email: 'recruiter@apexinfotech.example', defaultPackage: 3.6, tierPreference: ['premier', 'mid', 'tier-3'] },
  { name: 'Synthetix Audio Labs', industry: 'Neural Audio DSP & Speech Codecs', website: 'https://demo-synthetixaudio.example', slug: 'synthetixaudio', recruiterName: 'Tanvi Agarwal', email: 'recruiter@synthetixaudio.example', defaultPackage: 14.0, tierPreference: ['premier', 'mid'] },
  { name: 'Pinnacle Energy Systems', industry: 'Battery BMS & Renewable Microgrids', website: 'https://demo-pinnacleenergy.example', slug: 'pinnacleenergy', recruiterName: 'Varun Bhat', email: 'recruiter@pinnacleenergy.example', defaultPackage: 8.2, tierPreference: ['mid', 'tier-3'] },
  { name: 'OptiRoute Urban Transit', industry: 'Metro Signaling & Rail Autopilot', website: 'https://demo-optiroute.example', slug: 'optiroute', recruiterName: 'Aarav Deshmukh', email: 'recruiter@optiroute.example', defaultPackage: 7.5, tierPreference: ['mid', 'tier-3'] },
];

const BRANCH_SKILLS_MAP = {
  CSE: ['React', 'Node.js', 'Python', 'AWS', 'Docker', 'PostgreSQL', 'Git', 'Data Structures', 'Redis', 'Kubernetes', 'TypeScript', 'GraphQL'],
  IT: ['Java', 'Spring Boot', 'MySQL', 'Kafka', 'Microservices', 'REST APIs', 'Linux', 'MongoDB', 'C#', '.NET Core', 'Docker'],
  ECE: ['C++', 'Embedded C', 'IoT', 'Verilog', 'ARM Cortex', 'RTOS', 'PCB Design', 'MATLAB', 'VHDL', 'Digital Signal Processing'],
  EEE: ['MATLAB', 'Simulink', 'Power Electronics', 'PLC Programming', 'Microcontrollers', 'SCADA', 'Circuit Simulation', 'C'],
  MECH: ['AutoCAD', 'SolidWorks', 'ANSYS', 'CATIA', 'Finite Element Analysis', 'Thermodynamics', 'GD&T', 'CNC Programming', 'MATLAB'],
  CIVIL: ['STAAD.Pro', 'AutoCAD', 'Revit', 'ETABS', 'Surveying', 'GIS', 'Project Management', 'Structural Analysis', 'Primavera'],
};

// -------------------------------------------------------------
// VALIDATION & SAFETY GUARDS
// -------------------------------------------------------------

function validateBulkDatabase(rawUri, confirmDbName = null, isApply = false) {
  const parsed = parseMongoUri(rawUri);
  const dbName = (parsed.database || '').toLowerCase();

  // Strict rule: MUST end in _demo, _dev, or _test
  const isAllowedName = dbName.endsWith('_demo') || dbName.endsWith('_dev') || dbName.endsWith('_test');
  const isBlocked = dbName === 'placement_management' || !isAllowedName;

  if (isBlocked) {
    const errorMsg =
      `\n❌ FATAL SAFETY REFUSAL: Target database "${parsed.database}" is not allowed.\n` +
      `   Bulk demo loader strictly requires database name to end with _demo, _dev, or _test.\n` +
      `   Refusing execution on "${parsed.database}". No override flag is permitted.\n`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }

  // Ensure remote DB safety check
  assertSafeSeedEnvironment(rawUri);

  // If applying writes, verify --confirm-db=<exact db name>
  if (isApply) {
    if (!confirmDbName || confirmDbName.trim() !== parsed.database) {
      const errorMsg =
        `\n❌ FATAL CONFIRMATION ERROR: Missing or mismatched --confirm-db argument.\n` +
        `   Target Database: "${parsed.database}"\n` +
        `   Received:        "${confirmDbName || '(none)'}"\n` +
        `   To proceed with write operations, you must pass: --confirm-db=${parsed.database}\n`;
      console.error(errorMsg);
      throw new Error(errorMsg);
    }
  }

  return { parsed, dbName };
}

// -------------------------------------------------------------
// BATCH INSERT HELPER WITH METRICS
// -------------------------------------------------------------

async function insertInBatches(model, documents, batchSize = 500) {
  const start = Date.now();
  let insertedCount = 0;
  for (let i = 0; i < documents.length; i += batchSize) {
    const slice = documents.slice(i, i + batchSize);
    try {
      const res = await model.insertMany(slice, { ordered: false });
      insertedCount += res.length;
    } catch (err) {
      if (err.insertedDocs && err.insertedDocs.length) {
        insertedCount += err.insertedDocs.length;
      } else if (err.result && err.result.nInserted) {
        insertedCount += err.result.nInserted;
      }
    }
  }
  const durationMs = Date.now() - start;
  return { count: insertedCount, durationMs };
}

// -------------------------------------------------------------
// RESET BULK DATA ({ isDemo: true, demoSet: 'bulk' })
// -------------------------------------------------------------

async function resetBulkData(options = {}) {
  const rawUri =
    options.mongoUri ||
    process.env.MONGO_URI_BULK ||
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/placement_bulk_demo';

  const confirmDbMatch = process.argv.find((a) => a.startsWith('--confirm-db='));
  const confirmDb = options.confirmDb || (confirmDbMatch ? confirmDbMatch.split('=')[1].trim() : null);
  const isApply = options.isApply !== undefined ? options.isApply : process.argv.includes('--apply');

  validateBulkDatabase(rawUri, confirmDb, isApply);

  if (!isApply) {
    console.log('\n[DRY RUN RESET] Would delete all records matching { isDemo: true, demoSet: "bulk" }.');
    console.log('To perform real deletion, pass --apply --confirm-db=<db_name>.');
    return { dryRun: true };
  }

  const shouldDisconnect = !options.skipDisconnect;
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(rawUri);
  }

  console.log('\n--- RESETTING BULK DEMO DATA (Removing isDemo: true & demoSet: "bulk" records) ---');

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
    const res = await item.model.deleteMany({ isDemo: true, demoSet: 'bulk' });
    resetSummary[item.name] = res.deletedCount;
  }

  console.log('Bulk reset complete. Deleted counts:');
  console.table(resetSummary);

  if (shouldDisconnect) {
    await mongoose.disconnect();
  }

  return resetSummary;
}

// -------------------------------------------------------------
// DATA GENERATION & BULK SEED RUNNER
// -------------------------------------------------------------

async function runBulkSeed(options = {}) {
  const prng = createPrng(options.seed || 421337);
  const now = new Date();

  const rawUri =
    options.mongoUri ||
    process.env.MONGO_URI_BULK ||
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/placement_bulk_demo';

  const isApply = options.isApply !== undefined ? options.isApply : process.argv.includes('--apply');
  const confirmDbMatch = process.argv.find((a) => a.startsWith('--confirm-db='));
  const confirmDb = options.confirmDb || (confirmDbMatch ? confirmDbMatch.split('=')[1].trim() : null);

  validateBulkDatabase(rawUri, confirmDb, isApply);

  // Password Requirement
  const rawPassword = options.password || process.env.DEMO_SEED_PASSWORD;
  if (!rawPassword || rawPassword.length < 12) {
    const errorMsg =
      `\n❌ FATAL AUTH ERROR: DEMO_SEED_PASSWORD environment variable is required and must be at least 12 characters.\n` +
      `   Set DEMO_SEED_PASSWORD in your environment or pass via options.\n`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }

  console.log('================================================================');
  console.log('       AI PLACEMENT INTELLIGENCE PLATFORM — BULK DATA LOADER     ');
  console.log('================================================================');
  console.log(`Target Database: ${rawUri}`);
  console.log(`Mode:            ${isApply ? 'APPLY (Writing to Database)' : 'DRY RUN (Read-Only Preview)'}`);
  console.log(`Email Mode:      ${process.env.EMAIL_MODE}`);
  console.log('================================================================\n');

  // Hash password ONCE with bcrypt (cost factor 10) for insertMany efficiency
  const passwordHash = await bcrypt.hash(rawPassword, 10);

  // 1. GENERATE COLLEGES & TPOS
  const collegesToInsert = [];
  const usersToInsert = [];
  const collegeMap = new Map(); // code -> collegeObj

  for (const c of BULK_COLLEGES) {
    const collegeId = new mongoose.Types.ObjectId();
    const collegeObj = {
      _id: collegeId,
      name: c.name,
      code: c.code,
      city: c.city,
      state: c.state,
      contactEmail: c.contactEmail,
      contactPhone: c.contactPhone,
      status: 'approved',
      isDemo: true,
      demoSet: 'bulk',
    };
    collegesToInsert.push(collegeObj);
    collegeMap.set(c.code, { ...collegeObj, tier: c.tier, slug: c.slug, targetStudentCount: c.targetStudentCount });

    // 1-2 TPOs per college
    for (let t = 0; t < c.tpos.length; t++) {
      const tpo = c.tpos[t];
      const tpoId = new mongoose.Types.ObjectId();
      usersToInsert.push({
        _id: tpoId,
        name: tpo.name,
        email: tpo.email,
        password: passwordHash,
        role: 'tpo',
        college: collegeId,
        phone: c.contactPhone,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  // 2. GENERATE COMPANIES & RECRUITERS
  const companiesToInsert = [];
  const companyMap = new Map(); // name -> companyObj

  for (const comp of BULK_COMPANIES) {
    const companyId = new mongoose.Types.ObjectId();
    const recruiterId = new mongoose.Types.ObjectId();

    const compObj = {
      _id: companyId,
      name: comp.name,
      industry: comp.industry,
      website: comp.website,
      description: `${comp.industry} technology solutions, products, and global operational engineering.`,
      verified: true,
      owner: recruiterId,
      hrContact: {
        name: `${pickRandom(FIRST_NAMES, prng)} ${pickRandom(LAST_NAMES, prng)}`,
        email: `hr@${comp.slug}.example`,
        phone: `900000${Math.floor(1000 + prng() * 9000)}`,
      },
      isDemo: true,
      demoSet: 'bulk',
    };
    companiesToInsert.push(compObj);
    companyMap.set(comp.name, { ...compObj, defaultPackage: comp.defaultPackage, tierPreference: comp.tierPreference, slug: comp.slug });

    // Primary Recruiter
    usersToInsert.push({
      _id: recruiterId,
      name: comp.recruiterName,
      email: comp.email,
      password: passwordHash,
      role: 'recruiter',
      company: companyId,
      phone: compObj.hrContact.phone,
      isApproved: true,
      isEmailVerified: true,
      isDemo: true,
      demoSet: 'bulk',
    });

    // Secondary recruiter for 12 of the companies
    if (companiesToInsert.length % 2 === 0) {
      const secRecName = `${pickRandom(FIRST_NAMES, prng)} ${pickRandom(LAST_NAMES, prng)}`;
      const secRecEmail = `${secRecName.toLowerCase().replace(/\s+/g, '.')}@${comp.slug}.example`;
      usersToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        name: secRecName,
        email: secRecEmail,
        password: passwordHash,
        role: 'recruiter',
        company: companyId,
        phone: compObj.hrContact.phone,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  // 3. SUPERADMIN, ANALYSTS, ASPIRANTS, PENDING/UNVERIFIED
  const superadminId = new mongoose.Types.ObjectId();
  usersToInsert.push({
    _id: superadminId,
    name: 'Vikramaditya Sengupta',
    email: 'superadmin.bulk@platform.example',
    password: passwordHash,
    role: 'superadmin',
    isApproved: true,
    isEmailVerified: true,
    isDemo: true,
    demoSet: 'bulk',
  });

  const analystConfigs = [
    { name: 'Dr. Meenakshi Sundaram', email: 'analyst.national@platform.example', org: 'National Placement Research Observatory', type: 'Researcher' },
    { name: 'Kavita Subramanian', email: 'analyst.tech@platform.example', org: 'All India Higher Education Accreditation', type: 'Accreditation body' },
    { name: 'Debashis Mukherjee', email: 'analyst.policy@platform.example', org: 'Ministry of Skill & Higher Tech Advisory', type: 'Government department' },
  ];
  for (const a of analystConfigs) {
    usersToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      name: a.name,
      email: a.email,
      password: passwordHash,
      role: 'analyst',
      organisation: a.org,
      organisationType: a.type,
      designation: 'Senior Principal Analyst',
      isApproved: true,
      isEmailVerified: true,
      isDemo: true,
      demoSet: 'bulk',
    });
  }

  const aspirantsToInsert = [];
  for (let i = 1; i <= 5; i++) {
    const aspUserId = new mongoose.Types.ObjectId();
    const aspName = `${pickRandom(FIRST_NAMES, prng)} ${pickRandom(LAST_NAMES, prng)}`;
    usersToInsert.push({
      _id: aspUserId,
      name: aspName,
      email: `aspirant.bulk${i}@aspirant.example`,
      password: passwordHash,
      role: 'aspirant',
      isApproved: true,
      isEmailVerified: true,
      isDemo: true,
      demoSet: 'bulk',
    });
    aspirantsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      user: aspUserId,
      state: pickRandom(['Maharashtra', 'Karnataka', 'Tamil Nadu', 'Gujarat', 'Rajasthan'], prng),
      interestedBranches: ['CSE', 'IT', 'ECE'],
      twelfthStream: 'Science PCM',
      shortlistedColleges: [collegesToInsert[0]._id, collegesToInsert[5]._id, collegesToInsert[12]._id],
      savedComparisons: [
        {
          name: 'Multi-Tier Benchmark Comparison',
          colleges: [collegesToInsert[0]._id, collegesToInsert[5]._id, collegesToInsert[12]._id],
        },
      ],
      isDemo: true,
      demoSet: 'bulk',
    });
  }

  // Pending and unverified edge cases
  usersToInsert.push({
    _id: new mongoose.Types.ObjectId(),
    name: 'Pending TPO Account',
    email: 'pending.bulk.tpo@apex-nagpur.example',
    password: passwordHash,
    role: 'tpo',
    college: collegesToInsert[0]._id,
    isApproved: false, // Pending approval
    isEmailVerified: true,
    isDemo: true,
    demoSet: 'bulk',
  });
  usersToInsert.push({
    _id: new mongoose.Types.ObjectId(),
    name: 'Unverified Recruiter Account',
    email: 'unverified.bulk.recruiter@nexawave.example',
    password: passwordHash,
    role: 'recruiter',
    company: companiesToInsert[0]._id,
    isApproved: true,
    isEmailVerified: false, // Unverified
    otpPurpose: 'verify_email',
    isDemo: true,
    demoSet: 'bulk',
  });

  // 4. GENERATE STUDENTS (~1000 across 18 colleges)
  const studentsToInsert = [];
  const studentRecords = []; // cached in memory for applications and placements
  const emailCollisionTracker = new Set(usersToInsert.map((u) => u.email));

  const branchesByTier = {
    premier: ['CSE', 'CSE', 'IT', 'IT', 'ECE', 'ECE', 'EEE', 'MECH', 'CIVIL'],
    mid: ['CSE', 'IT', 'ECE', 'ECE', 'EEE', 'MECH', 'MECH', 'CIVIL', 'CIVIL'],
    'tier-3': ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'MECH', 'MECH', 'CIVIL', 'CIVIL', 'CIVIL'],
  };

  for (const c of BULK_COLLEGES) {
    const collegeObj = collegeMap.get(c.code);
    const countForCollege = c.targetStudentCount;
    const usedNamesInCollege = new Set();

    for (let sIdx = 1; sIdx <= countForCollege; sIdx++) {
      let firstName, lastName, fullName;
      let nameAttempts = 0;
      do {
        firstName = pickRandom(FIRST_NAMES, prng);
        lastName = pickRandom(LAST_NAMES, prng);
        fullName = `${firstName} ${lastName}`;
        nameAttempts++;
      } while (usedNamesInCollege.has(fullName) && nameAttempts < 50);
      usedNamesInCollege.add(fullName);

      let emailBase = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@student.${c.slug}.example`;
      let email = emailBase;
      let collIndex = 1;
      while (emailCollisionTracker.has(email)) {
        collIndex++;
        email = `${firstName.toLowerCase()}.${lastName.toLowerCase()}${collIndex}@student.${c.slug}.example`;
      }
      emailCollisionTracker.add(email);

      const userId = new mongoose.Types.ObjectId();
      const studentId = new mongoose.Types.ObjectId();

      usersToInsert.push({
        _id: userId,
        name: fullName,
        email,
        password: passwordHash,
        role: 'student',
        college: collegeObj._id,
        phone: `900000${String(1000 + Math.floor(prng() * 9000))}`,
        isApproved: true,
        isEmailVerified: true,
        isDemo: true,
        demoSet: 'bulk',
      });

      const branch = pickRandom(branchesByTier[c.tier], prng);
      const batchYear = pickRandom([2025, 2026, 2026, 2027], prng);
      const cgpa = nextGaussian(prng, 7.4, 0.8, 5.0, 9.7);
      const hasBacklogs = prng() < 0.25; // ~25% backlog history
      const backlogs = hasBacklogs ? Math.floor(1 + prng() * 2) : 0;
      const skillsPool = BRANCH_SKILLS_MAP[branch] || ['Python', 'SQL', 'Git'];
      const numSkills = 3 + Math.floor(prng() * 4);
      const studentSkills = [];
      while (studentSkills.length < numSkills) {
        const sk = pickRandom(skillsPool, prng);
        if (!studentSkills.includes(sk)) studentSkills.push(sk);
      }

      const rollNumber = `BULK-ROL-${c.slug.toUpperCase().slice(0, 4)}-${String(sIdx).padStart(3, '0')}`;
      const enrollmentNo = `BULK-ENR-${c.slug.toUpperCase().slice(0, 4)}-${String(sIdx).padStart(3, '0')}`;

      // Profile completeness: ~15% have sparse profiles
      const isComplete = prng() >= 0.15;

      const studentDoc = {
        _id: studentId,
        user: userId,
        college: collegeObj._id,
        rollNumber,
        enrollmentNo,
        department: branch,
        branch,
        batchYear,
        cgpa,
        backlogs,
        phone: `900000${String(1000 + Math.floor(prng() * 9000))}`,
        skills: studentSkills,
        resumeProfile: isComplete
          ? {
              skills: studentSkills.map((sk) => ({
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
                  field: branch,
                  institution: c.name,
                  year: String(batchYear),
                },
              ],
              experience: prng() > 0.6 ? [{ title: 'Engineering Trainee Intern', company: 'Tech Innovation Labs', location: c.city, current: false }] : [],
            }
          : { skills: [], education: [], experience: [] },
        isDemo: true,
        demoSet: 'bulk',
      };

      studentsToInsert.push(studentDoc);
      studentRecords.push({
        _id: studentId,
        userId,
        collegeId: collegeObj._id,
        tier: c.tier,
        branch,
        batchYear,
        cgpa,
        backlogs,
        fullName,
        email,
      });
    }
  }

  // 5. GENERATE JOB REQUIREMENTS (50 total)
  const jobRequirementsToInsert = [];
  const reqRecords = [];

  for (let r = 0; r < 50; r++) {
    const compObj = companiesToInsert[r % companiesToInsert.length];
    const compMeta = companyMap.get(compObj.name);
    const reqId = new mongoose.Types.ObjectId();
    const pkg = Math.round((compMeta.defaultPackage * (0.8 + prng() * 0.4)) * 10) / 10;
    const status = r < 40 ? 'published' : r < 46 ? 'draft' : 'closed';
    const branches = compMeta.industry.includes('Civil')
      ? ['CIVIL', 'MECH']
      : compMeta.industry.includes('Robotics') || compMeta.industry.includes('Semiconductors')
      ? ['ECE', 'EEE', 'CSE']
      : ['CSE', 'IT', 'ECE'];

    const reqDoc = {
      _id: reqId,
      company: compObj._id,
      title: `${compObj.name.split(' ')[0]} Associate Systems Engineer ${r + 1}`,
      description: `High-impact technical engineering role focusing on ${compObj.industry}.`,
      packageLpa: pkg,
      openings: 5 + Math.floor(prng() * 20),
      skills: ['Python', 'SQL', 'Git', 'Data Structures'],
      minCgpa: compMeta.tierPreference.includes('premier') && !compMeta.tierPreference.includes('tier-3') ? 7.5 : 6.0,
      maxBacklogs: prng() > 0.7 ? 1 : 0,
      allowedBranches: branches,
      batchYear: 2026,
      selectionRounds: ['Online Assessment', 'Technical Round 1', 'HR Round'],
      status,
      isDemo: true,
      demoSet: 'bulk',
    };
    jobRequirementsToInsert.push(reqDoc);
    reqRecords.push({ ...reqDoc, companyMeta: compMeta });
  }

  // 6. GENERATE RESUME STUDIO ARTIFACTS (~120 Students)
  const resumesToInsert = [];
  const versionsToInsert = [];
  const reviewsToInsert = [];
  const coverLettersToInsert = [];

  for (let r = 0; r < 120; r++) {
    const st = studentRecords[r];
    const resumeId = new mongoose.Types.ObjectId();
    const isPrimary = r < 100; // 100 primary resumes
    let statusType = 'active';
    if (r % 12 === 0) statusType = 'trashed';
    else if (r % 7 === 0) statusType = 'archived';
    else if (r % 4 === 0) statusType = 'draft';

    const resumeDoc = {
      _id: resumeId,
      student: st._id,
      college: st.collegeId,
      title: `${st.fullName} Software Engineering Resume`,
      templateId: pickRandom(['software-engineer', 'minimal-ats', 'modern-professional', 'compact'], prng),
      isPrimary: isPrimary && statusType === 'active',
      archived: statusType === 'archived',
      deleted: statusType === 'trashed',
      deletedAt: statusType === 'trashed' ? new Date(now.getTime() - 24 * 3600 * 1000) : null,
      draftUpdatedAt: statusType === 'draft' ? new Date(now.getTime() - 2 * 3600 * 1000) : null,
      data: {
        personal: { fullName: st.fullName, email: st.email },
        summary: `Analytical engineer with strong foundation in ${st.branch} and modern software technologies.`,
        skills: BRANCH_SKILLS_MAP[st.branch] || ['Python', 'SQL'],
        projects: [{ name: 'Scalable Microservices Gateway', description: 'Built an API gateway handling 2,000 req/sec.' }],
        education: [{ degree: 'B.Tech', field: st.branch, score: `${st.cgpa} CGPA` }],
      },
      isDemo: true,
      demoSet: 'bulk',
    };
    resumesToInsert.push(resumeDoc);

    // AI-Tailored version for some
    if (r < 40) {
      const verId = new mongoose.Types.ObjectId();
      versionsToInsert.push({
        _id: verId,
        student: st._id,
        college: st.collegeId,
        name: 'Enterprise Cloud Tailored Version',
        targetRole: 'Associate Systems Engineer',
        resume: resumeId,
        source: 'ai-tailor',
        isDemo: true,
        demoSet: 'bulk',
      });

      coverLettersToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        student: st._id,
        college: st.collegeId,
        resume: resumeId,
        version: verId,
        role: 'Associate Systems Engineer',
        content: `Dear Hiring Team,\n\nI am thrilled to submit my application for the Systems Engineering role. My background in ${st.branch} and hands-on projects prepare me well.`,
        source: 'ai',
        isDemo: true,
        demoSet: 'bulk',
      });
    }

    // ~30 TPO Reviews across all 3 statuses
    if (r < 30) {
      const revStatus = r % 3 === 0 ? 'approved' : r % 3 === 1 ? 'needs_revision' : 'in_review';
      reviewsToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        resume: resumeId,
        student: st._id,
        tpo: usersToInsert.find((u) => u.role === 'tpo' && u.college && u.college.equals(st.collegeId))?._id || usersToInsert[0]._id,
        college: st.collegeId,
        comment: revStatus === 'approved' ? 'Well formatted ATS resume with quantifiable metrics.' : 'Please add more project bullets.',
        status: revStatus,
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  const resumesByStudentId = new Map(resumesToInsert.map((res) => [res.student.toString(), res]));
  const versionsByResumeId = new Map(versionsToInsert.map((ver) => [ver.resume.toString(), ver]));

  // 7. GENERATE DRIVES & DRIVE REQUESTS
  // 40 Completed Past Drives + 15 Current/Active Drives = 55 Drives
  // Standalone requests to ensure all 8 DriveRequest lifecycle statuses are present
  const drivesToInsert = [];
  const driveRequestsToInsert = [];
  const driveRecords = [];

  // 40 Completed Past Drives (covering all 18 colleges with realistic tier packages)
  for (let d = 0; d < 40; d++) {
    const chosenCollege = BULK_COLLEGES[d % BULK_COLLEGES.length];
    const primaryCollege = collegeMap.get(chosenCollege.code);

    // Pick company eligible for this college tier
    const eligibleCompanies = companiesToInsert.filter((c) => {
      const meta = companyMap.get(c.name);
      return meta.tierPreference.includes(chosenCollege.tier);
    });

    let compObj;
    if (chosenCollege.tier === 'premier' && d === 0) {
      compObj = companiesToInsert.find((c) => c.name.includes('QuantMatrix')) || pickRandom(eligibleCompanies, prng);
    } else if (chosenCollege.tier === 'tier-3' && d === 12) {
      compObj = companiesToInsert.find((c) => c.name.includes('Apex Infotech')) || pickRandom(eligibleCompanies, prng);
    } else {
      compObj = pickRandom(eligibleCompanies.length > 0 ? eligibleCompanies : companiesToInsert, prng);
    }
    const compMeta = companyMap.get(compObj.name);

    // Realistic package distribution by tier:
    // Premier: 8.5 to 28.0 LPA (right-skewed high outliers like QuantMatrix at 24-28 LPA)
    // Mid: 5.0 to 15.0 LPA
    // Tier-3: 3.2 to 8.5 LPA (entry level packages like Apex Infotech at 3.2 LPA)
    let pkg;
    if (chosenCollege.tier === 'premier') {
      if (d === 0) {
        pkg = 28.0; // Top high outlier
      } else if (d === 18) {
        pkg = 24.5; // High outlier
      } else {
        pkg = Math.round((compMeta.defaultPackage * (0.85 + prng() * 0.45)) * 10) / 10;
        pkg = Math.max(8.5, Math.min(28.0, pkg));
      }
    } else if (chosenCollege.tier === 'mid') {
      pkg = Math.round((compMeta.defaultPackage * (0.75 + prng() * 0.35)) * 10) / 10;
      pkg = Math.max(5.0, Math.min(15.0, pkg));
    } else {
      if (d === 12) {
        pkg = 3.2; // Baseline tier-3 entry package
      } else {
        pkg = Math.round((compMeta.defaultPackage * (0.65 + prng() * 0.3)) * 10) / 10;
        pkg = Math.max(3.2, Math.min(8.5, pkg));
      }
    }

    const branches = compMeta.industry.includes('Civil')
      ? ['CIVIL', 'MECH']
      : compMeta.industry.includes('Robotics') || compMeta.industry.includes('Semiconductors')
      ? ['ECE', 'EEE', 'CSE']
      : ['CSE', 'IT', 'ECE'];

    const driveId = new mongoose.Types.ObjectId();
    const driveReqId = new mongoose.Types.ObjectId();
    const driveDatePast = new Date(now.getTime() - (15 + (d * 3)) * 24 * 3600 * 1000);
    const applyDatePast = new Date(driveDatePast.getTime() - 7 * 24 * 3600 * 1000);

    const req = reqRecords[d % reqRecords.length];

    driveRequestsToInsert.push({
      _id: driveReqId,
      jobRequirement: req._id,
      company: compObj._id,
      college: primaryCollege._id,
      proposedDates: [driveDatePast],
      mode: 'on-campus',
      status: 'completed',
      confirmedDate: driveDatePast,
      timeline: [
        { status: 'pending', note: 'Drive proposed', date: new Date(applyDatePast.getTime() - 14 * 24 * 3600 * 1000) },
        { status: 'accepted', note: 'TPO accepted', date: new Date(applyDatePast.getTime() - 12 * 24 * 3600 * 1000) },
        { status: 'recruiter_confirmed', note: 'Recruiter confirmed', date: new Date(applyDatePast.getTime() - 10 * 24 * 3600 * 1000) },
        { status: 'scheduled', note: 'Published by TPO', date: new Date(applyDatePast.getTime() - 8 * 24 * 3600 * 1000) },
        { status: 'completed', note: 'Drive concluded', date: driveDatePast },
      ],
      isDemo: true,
      demoSet: 'bulk',
    });

    const driveDoc = {
      _id: driveId,
      company: compObj._id,
      college: primaryCollege._id,
      colleges: [primaryCollege._id],
      jobRequirement: req._id,
      driveRequest: driveReqId,
      role: `${compObj.name.split(' ')[0]} Associate Engineer`,
      packageLpa: pkg,
      location: primaryCollege.city,
      venueOrMeetingLink: `${primaryCollege.name} Main Auditorium`,
      mode: 'on-campus',
      minCgpa: chosenCollege.tier === 'premier' ? 7.0 : 6.0,
      maxBacklogs: chosenCollege.tier === 'tier-3' ? 1 : 0,
      allowedBranches: branches,
      lastDateToApply: applyDatePast,
      driveDate: driveDatePast,
      status: 'closed',
      isPublished: true,
      publishedAt: new Date(applyDatePast.getTime() - 5 * 24 * 3600 * 1000),
      applicationsClosed: true,
      listFrozenAt: applyDatePast,
      isDemo: true,
      demoSet: 'bulk',
    };
    drivesToInsert.push(driveDoc);
    driveRecords.push({ ...driveDoc, isPast: true, tier: chosenCollege.tier });
  }

  // 15 Current Active/In-Progress Drives (varied states: open, unpublished, frozen, multi-college)
  for (let d = 0; d < 15; d++) {
    const req = reqRecords[(40 + d) % reqRecords.length];
    const compObj = companiesToInsert.find((c) => c._id.equals(req.company));
    const isMultiCollege = d % 3 === 0;

    let targetColleges = [];
    if (isMultiCollege) {
      targetColleges = [collegesToInsert[0]._id, collegesToInsert[5]._id, collegesToInsert[12]._id];
    } else {
      targetColleges = [collegesToInsert[d % collegesToInsert.length]._id];
    }

    const driveId = new mongoose.Types.ObjectId();
    const driveReqId = new mongoose.Types.ObjectId();
    const driveDateFuture = new Date(now.getTime() + (5 + d * 2) * 24 * 3600 * 1000);
    const applyDateFuture = new Date(now.getTime() + (2 + d) * 24 * 3600 * 1000);

    driveRequestsToInsert.push({
      _id: driveReqId,
      jobRequirement: req._id,
      company: compObj._id,
      college: targetColleges[0],
      proposedDates: [driveDateFuture],
      mode: 'on-campus',
      status: 'scheduled',
      confirmedDate: driveDateFuture,
      timeline: [
        { status: 'pending', note: 'Drive initiated', date: new Date(now.getTime() - 4 * 24 * 3600 * 1000) },
        { status: 'scheduled', note: 'Drive scheduled', date: new Date(now.getTime() - 2 * 24 * 3600 * 1000) },
      ],
      isDemo: true,
      demoSet: 'bulk',
    });

    // Drives in varied states:
    // d === 4, 5: explicitly unpublished (isPublished: false)
    // d === 2, 3: applications closed/frozen
    // d === 0, 1, etc.: open
    const isExplicitlyUnpublished = d === 4 || d === 5;
    const isApplicationsFrozen = d === 2 || d === 3;

    const driveDoc = {
      _id: driveId,
      company: compObj._id,
      college: targetColleges[0],
      colleges: targetColleges,
      jobRequirement: req._id,
      driveRequest: driveReqId,
      role: req.title,
      packageLpa: req.packageLpa,
      location: 'Virtual / Regional Hub',
      venueOrMeetingLink: 'Campus Tech Complex & Virtual Meet Suite',
      mode: 'on-campus',
      minCgpa: req.minCgpa,
      maxBacklogs: req.maxBacklogs,
      allowedBranches: req.allowedBranches,
      lastDateToApply: isApplicationsFrozen ? new Date(now.getTime() - 24 * 3600 * 1000) : applyDateFuture,
      driveDate: driveDateFuture,
      status: 'open',
      isPublished: !isExplicitlyUnpublished,
      publishedAt: isExplicitlyUnpublished ? null : new Date(now.getTime() - 2 * 24 * 3600 * 1000),
      applicationsClosed: isApplicationsFrozen,
      listFrozenAt: isApplicationsFrozen ? new Date(now.getTime() - 24 * 3600 * 1000) : null,
      isDemo: true,
      demoSet: 'bulk',
    };
    drivesToInsert.push(driveDoc);
    driveRecords.push({ ...driveDoc, isPast: false, isMultiCollege });
  }

  // 14 Standalone DriveRequests to ensure all 8 lifecycle statuses exist with rich timelines
  const standaloneStatuses = [
    { status: 'pending', note: 'Awaiting TPO acceptance' },
    { status: 'pending', note: 'New invitation submitted by recruiter' },
    { status: 'accepted', note: 'TPO accepted; awaiting recruiter confirmation' },
    { status: 'accepted', note: 'TPO agreed to proposed slot' },
    { status: 'reschedule_proposed', note: 'TPO requested slot shift due to semester exams' },
    { status: 'reschedule_proposed', note: 'Recruiter proposed alternate dates' },
    { status: 'recruiter_confirmed', note: 'Recruiter confirmed; awaiting TPO final drive publication' },
    { status: 'recruiter_confirmed', note: 'Mutual approval reached; pending TPO publish' },
    { status: 'scheduled', note: 'Scheduled recruitment visit' },
    { status: 'scheduled', note: 'Venue and slots confirmed' },
    { status: 'rejected', note: 'TPO declined: campus placement calendar fully booked' },
    { status: 'rejected', note: 'Eligibility criteria not suitable for college profile' },
    { status: 'cancelled', note: 'Recruiter cancelled hiring drive for this quarter' },
    { status: 'cancelled', note: 'Corporate restructuring of opening' },
  ];

  for (let sIdx = 0; sIdx < standaloneStatuses.length; sIdx++) {
    const item = standaloneStatuses[sIdx];
    const compObj = companiesToInsert[sIdx % companiesToInsert.length];
    const collegeObj = collegesToInsert[sIdx % collegesToInsert.length];
    const req = reqRecords[sIdx % reqRecords.length];
    const targetDate = new Date(now.getTime() + (10 + sIdx * 3) * 24 * 3600 * 1000);

    driveRequestsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      jobRequirement: req._id,
      company: compObj._id,
      college: collegeObj._id,
      proposedDates: [targetDate, new Date(targetDate.getTime() + 2 * 24 * 3600 * 1000)],
      confirmedDate: item.status === 'scheduled' || item.status === 'recruiter_confirmed' || item.status === 'accepted' ? targetDate : null,
      mode: 'on-campus',
      status: item.status,
      timeline: [
        { status: 'pending', note: 'Initial drive proposal', date: new Date(now.getTime() - 5 * 24 * 3600 * 1000) },
        { status: item.status, note: item.note, date: new Date(now.getTime() - 1 * 24 * 3600 * 1000) },
      ],
      isDemo: true,
      demoSet: 'bulk',
    });
  }

  // 8. GENERATE APPLICATIONS & PLACEMENTS
  // Enforce tier placement targets strictly:
  // Premier: ~85% placed (target 80-90%)
  // Mid: ~65% placed (target 60-70%)
  // Tier-3: ~42% placed (target 35-50%)
  // Packages span: 3.2 to 28.0 LPA
  const applicationsToInsert = [];
  const placementsToInsert = [];
  const placedStudentIds = new Set();
  const appKeyTracker = new Set(); // student_drive

  // Group students by college and pre-designate placed students to hit exact tier rates
  const tierTargetRates = {
    premier: 0.85,
    mid: 0.65,
    'tier-3': 0.42,
  };

  const studentsToPlaceByCollege = new Map();

  for (const c of BULK_COLLEGES) {
    const colObj = collegeMap.get(c.code);
    const colStudents = studentRecords.filter((s) => s.collegeId.equals(colObj._id));
    const targetRate = tierTargetRates[c.tier] || 0.6;
    const countToPlace = Math.round(colStudents.length * targetRate);

    // Rank students by (CGPA * 10 - backlogs * 15) descending
    const ranked = [...colStudents].sort((a, b) => {
      const scoreA = a.cgpa * 10 - a.backlogs * 15;
      const scoreB = b.cgpa * 10 - b.backlogs * 15;
      return scoreB - scoreA;
    });

    const chosenToPlace = ranked.slice(0, countToPlace);
    studentsToPlaceByCollege.set(colObj._id.toString(), {
      pendingStudents: [...chosenToPlace],
      allStudents: colStudents,
    });
  }

  // Generate Applications & Placements for Past Drives
  for (const drv of driveRecords.filter((d) => d.isPast)) {
    const colIdStr = drv.college.toString();
    const colData = studentsToPlaceByCollege.get(colIdStr);
    if (!colData) continue;

    // College past drives count
    const colDrives = driveRecords.filter((d) => d.isPast && d.college.equals(drv.college));
    const studentsPerDrive = Math.ceil(colData.allStudents.length * (tierTargetRates[drv.tier] || 0.6) / colDrives.length);

    // Pick students to place in this drive
    const studentsPlacedHere = colData.pendingStudents.splice(0, studentsPerDrive);

    for (const st of studentsPlacedHere) {
      const key = `${st._id}_${drv._id}`;
      if (appKeyTracker.has(key)) continue;
      appKeyTracker.add(key);

      const appId = new mongoose.Types.ObjectId();
      const stResume = resumesByStudentId.get(st._id.toString());
      const stVersion = stResume ? versionsByResumeId.get(stResume._id.toString()) : null;

      applicationsToInsert.push({
        _id: appId,
        student: st._id,
        drive: drv._id,
        resumeVersion: stVersion ? stVersion._id : null,
        resumeSnapshot: stResume
          ? {
              resumeId: stResume._id,
              versionId: stVersion ? stVersion._id : null,
              contentHash: `hash_${stResume._id.toString().slice(-8)}`,
              data: stResume.data,
              templateId: stResume.templateId,
              coverLetter: 'Application submitted for systems engineering placement.',
              createdAt: new Date(drv.lastDateToApply.getTime() - 2 * 24 * 3600 * 1000),
            }
          : null,
        status: 'selected',
        appliedOn: new Date(drv.lastDateToApply.getTime() - (1 + prng() * 3) * 24 * 3600 * 1000),
        isDemo: true,
        demoSet: 'bulk',
      });

      placedStudentIds.add(st._id.toString());
      placementsToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        student: st._id,
        drive: drv._id,
        company: drv.company,
        packageLpa: drv.packageLpa,
        offerDate: drv.driveDate,
        isDemo: true,
        demoSet: 'bulk',
      });
    }

    // Additional applicants in past drive (interviewed or rejected)
    const otherEligible = colData.allStudents.filter(
      (s) => !studentsPlacedHere.some((sp) => sp._id.equals(s._id)) && drv.allowedBranches.includes(s.branch) && s.cgpa >= drv.minCgpa
    );

    const extraApplicants = otherEligible.slice(0, 15);
    for (let a = 0; a < extraApplicants.length; a++) {
      const st = extraApplicants[a];
      const key = `${st._id}_${drv._id}`;
      if (appKeyTracker.has(key)) continue;
      appKeyTracker.add(key);

      const appId = new mongoose.Types.ObjectId();
      const status = a % 3 === 0 ? 'interview' : 'rejected';
      const stResume = resumesByStudentId.get(st._id.toString());
      const stVersion = stResume ? versionsByResumeId.get(stResume._id.toString()) : null;

      applicationsToInsert.push({
        _id: appId,
        student: st._id,
        drive: drv._id,
        resumeVersion: stVersion ? stVersion._id : null,
        resumeSnapshot: stResume
          ? {
              resumeId: stResume._id,
              versionId: stVersion ? stVersion._id : null,
              contentHash: `hash_${stResume._id.toString().slice(-8)}`,
              data: stResume.data,
              templateId: stResume.templateId,
              createdAt: new Date(drv.lastDateToApply.getTime() - 2 * 24 * 3600 * 1000),
            }
          : null,
        status,
        appliedOn: new Date(drv.lastDateToApply.getTime() - (1 + prng() * 2) * 24 * 3600 * 1000),
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  // Active Drive Applications (spread across colleges)
  for (const drv of driveRecords.filter((d) => !d.isPast)) {
    const eligibleStudents = studentRecords.filter(
      (s) => drv.colleges.some((cId) => cId.equals(s.collegeId)) && drv.allowedBranches.includes(s.branch) && s.cgpa >= drv.minCgpa
    );

    const numApplicants = Math.min(eligibleStudents.length, 25 + Math.floor(prng() * 15));
    for (let a = 0; a < numApplicants; a++) {
      const st = eligibleStudents[a];
      const key = `${st._id}_${drv._id}`;
      if (appKeyTracker.has(key)) continue;
      appKeyTracker.add(key);

      const appId = new mongoose.Types.ObjectId();
      const status = a % 4 === 0 ? 'shortlisted' : a % 6 === 0 ? 'interview' : 'applied';
      const stResume = resumesByStudentId.get(st._id.toString());
      const stVersion = stResume ? versionsByResumeId.get(stResume._id.toString()) : null;

      applicationsToInsert.push({
        _id: appId,
        student: st._id,
        drive: drv._id,
        resumeVersion: stVersion ? stVersion._id : null,
        resumeSnapshot: stResume
          ? {
              resumeId: stResume._id,
              versionId: stVersion ? stVersion._id : null,
              contentHash: `hash_${stResume._id.toString().slice(-8)}`,
              data: stResume.data,
              templateId: stResume.templateId,
              createdAt: now,
            }
          : null,
        status,
        appliedOn: new Date(now.getTime() - (1 + prng() * 2) * 24 * 3600 * 1000),
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  // 8. GENERATE ROUNDS & PLATFORM TESTS
  const roundsToInsert = [];
  const questionsToInsert = [];
  const participantsToInsert = [];
  const attemptsToInsert = [];

  // Focus on 4 key test drives for the 4 required platform test round scenarios:
  const activeDrives = driveRecords.filter((d) => !d.isPast);
  const testDrive1 = activeDrives[0]; // Live test round
  const testDrive2 = activeDrives[1]; // Future test round
  const testDrive3 = activeDrives[2]; // Completed with results pending
  const testDrive4 = activeDrives[3]; // Completed with published results leading to Round 2

  // Scenario 1: LIVE NOW
  const rLive = {
    _id: new mongoose.Types.ObjectId(),
    drive: testDrive1._id,
    name: 'Round 1: Live Cloud & Algorithms Assessment',
    order: 1,
    type: 'aptitude',
    deliveryMode: 'platform_test',
    status: 'live',
    testWindowStart: new Date(now.getTime() - 30 * 60 * 1000),
    testWindowEnd: new Date(now.getTime() + 90 * 60 * 1000),
    durationMinutes: 60,
    cutoffScore: 6,
    resultsPublished: false,
    showScoreToStudents: false,
    isAssessmentPublished: true,
    isDemo: true,
    demoSet: 'bulk',
  };
  roundsToInsert.push(rLive);

  // Scenario 2: FUTURE
  const rFuture = {
    _id: new mongoose.Types.ObjectId(),
    drive: testDrive2._id,
    name: 'Round 1: Upcoming Core Systems Evaluation',
    order: 1,
    type: 'aptitude',
    deliveryMode: 'platform_test',
    status: 'scheduled',
    testWindowStart: new Date(now.getTime() + 48 * 3600 * 1000),
    testWindowEnd: new Date(now.getTime() + 52 * 3600 * 1000),
    durationMinutes: 45,
    cutoffScore: 5,
    resultsPublished: false,
    showScoreToStudents: false,
    isAssessmentPublished: true,
    isDemo: true,
    demoSet: 'bulk',
  };
  roundsToInsert.push(rFuture);

  // Scenario 3: COMPLETED RESULTS PENDING
  const rPending = {
    _id: new mongoose.Types.ObjectId(),
    drive: testDrive3._id,
    name: 'Round 1: Firmware Logic (Evaluation Pending)',
    order: 1,
    type: 'aptitude',
    deliveryMode: 'platform_test',
    status: 'completed',
    testWindowStart: new Date(now.getTime() - 5 * 3600 * 1000),
    testWindowEnd: new Date(now.getTime() - 3 * 3600 * 1000),
    durationMinutes: 40,
    cutoffScore: 5,
    resultsPublished: false, // Hidden score
    showScoreToStudents: false,
    isAssessmentPublished: true,
    isDemo: true,
    demoSet: 'bulk',
  };
  roundsToInsert.push(rPending);

  // Scenario 4: COMPLETED PUBLISHED LEADING TO ROUND 2
  const rPublished = {
    _id: new mongoose.Types.ObjectId(),
    drive: testDrive4._id,
    name: 'Round 1: Quantitative Analytics Test',
    order: 1,
    type: 'aptitude',
    deliveryMode: 'platform_test',
    status: 'completed',
    testWindowStart: new Date(now.getTime() - 6 * 3600 * 1000),
    testWindowEnd: new Date(now.getTime() - 4 * 3600 * 1000),
    durationMinutes: 45,
    cutoffScore: 6,
    resultsPublished: true, // Exposed score
    showScoreToStudents: true,
    isAssessmentPublished: true,
    isDemo: true,
    demoSet: 'bulk',
  };
  const rPublishedRound2 = {
    _id: new mongoose.Types.ObjectId(),
    drive: testDrive4._id,
    name: 'Round 2: Technical Architecture Interview',
    order: 2,
    type: 'technical',
    deliveryMode: 'online_external',
    status: 'scheduled',
    venueOrLink: 'https://meet.google.example/bulk-tech-round2',
    date: new Date(now.getTime() + 24 * 3600 * 1000),
    slotDurationMinutes: 30,
    isDemo: true,
    demoSet: 'bulk',
  };
  roundsToInsert.push(rPublished, rPublishedRound2);

  // Questions for Platform Test Rounds
  const sampleQuestions = [
    { text: 'Which data structure offers amortized O(1) insertion and O(1) key lookup?', options: ['Linked List', 'Hash Table', 'Binary Search Tree', 'Trie'], correctIndex: 1, marks: 2 },
    { text: 'In TCP/IP, which flag initiates a graceful connection termination?', options: ['SYN', 'ACK', 'FIN', 'RST'], correctIndex: 2, marks: 2 },
    { text: 'What is the space complexity of quicksort in the average case with recursion stack?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], correctIndex: 1, marks: 2 },
    { text: 'Which isolation level prevents phantom reads according to ANSI SQL standards?', options: ['Read Committed', 'Repeatable Read', 'Serializable', 'Read Uncommitted'], correctIndex: 2, marks: 2 },
  ];

  for (const rnd of [rLive, rFuture, rPending, rPublished]) {
    for (let q = 0; q < sampleQuestions.length; q++) {
      questionsToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        round: rnd._id,
        text: sampleQuestions[q].text,
        options: sampleQuestions[q].options,
        correctIndex: sampleQuestions[q].correctIndex,
        marks: sampleQuestions[q].marks,
        order: q + 1,
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  // Participants & Attempts for Scenario 4 (rPublished)
  const drive4Apps = applicationsToInsert.filter((a) => a.drive.equals(testDrive4._id));
  for (let i = 0; i < Math.min(drive4Apps.length, 12); i++) {
    const app = drive4Apps[i];
    const score = i < 6 ? 8 : 4;
    const isCleared = score >= 6;
    const isAbsent = i === 11;
    const attendance = isAbsent ? 'absent' : 'present';
    const result = isAbsent || !isCleared ? 'rejected' : 'cleared';

    participantsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      round: rPublished._id,
      drive: testDrive4._id,
      student: app.student,
      application: app._id,
      attendance,
      result,
      score: isAbsent ? 0 : score,
      feedback: isAbsent ? 'Absent: Did not start' : `Score: ${score}/8`,
      isDemo: true,
      demoSet: 'bulk',
    });

    if (!isAbsent) {
      attemptsToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        round: rPublished._id,
        student: app.student,
        application: app._id,
        status: 'submitted',
        score,
        percentage: (score / 8) * 100,
        startedAt: new Date(rPublished.testWindowStart.getTime() + 5 * 60 * 1000),
        deadlineAt: new Date(rPublished.testWindowStart.getTime() + 50 * 60 * 1000),
        submittedAt: new Date(rPublished.testWindowStart.getTime() + 40 * 60 * 1000),
        answers: [],
        isDemo: true,
        demoSet: 'bulk',
      });
    }

    // If cleared, enroll in Round 2
    if (result === 'cleared') {
      participantsToInsert.push({
        _id: new mongoose.Types.ObjectId(),
        round: rPublishedRound2._id,
        drive: testDrive4._id,
        student: app.student,
        application: app._id,
        attendance: 'pending',
        result: 'pending',
        isDemo: true,
        demoSet: 'bulk',
      });
    }
  }

  // 10. NOTIFICATIONS, EMAIL LOGS, MOCK INTERVIEWS, CHAT LOGS
  const notificationsToInsert = [];
  const emailLogsToInsert = [];
  const mockInterviewsToInsert = [];
  const chatLogsToInsert = [];

  for (let n = 0; n < 60; n++) {
    const user = usersToInsert[n % usersToInsert.length];
    notificationsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      user: user._id,
      type: pickRandom(['drive_published', 'status_change', 'slot_assigned', 'general'], prng),
      message: `Important update regarding campus recruitment drives.`,
      read: n % 2 === 0,
      isDemo: true,
      demoSet: 'bulk',
    });
  }

  for (let e = 0; e < 40; e++) {
    const user = usersToInsert[e % usersToInsert.length];
    const isSent = e % 5 !== 0;
    emailLogsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      user: user._id,
      recipientEmail: user.email,
      recipientName: user.name,
      type: pickRandom(['drive_published', 'status_change', 'verification_otp', 'slot_assigned'], prng),
      subject: `Campus Drive Notification #${e + 1}`,
      status: isSent ? 'sent' : 'failed',
      attempts: isSent ? 1 : 3,
      sentAt: isSent ? now : null,
      error: isSent ? null : 'Simulated mailbox timeout',
      isDemo: true,
      demoSet: 'bulk',
    });
  }

  for (let m = 0; m < 20; m++) {
    const st = studentRecords[m];
    mockInterviewsToInsert.push({
      _id: new mongoose.Types.ObjectId(),
      student: st._id,
      college: st.collegeId,
      targetRole: 'Associate Software Engineer',
      type: 'mixed',
      difficulty: 'intermediate',
      status: 'completed',
      overallScore: 78 + (m % 15),
      questions: [{ questionId: `q-${m}`, question: 'Explain ACID properties in relational databases.', category: 'cs_fundamentals' }],
      answers: [{ questionId: `q-${m}`, answer: 'Atomicity, Consistency, Isolation, and Durability.', score: { correctness: 85, clarity: 80, overall: 82 }, feedback: 'Solid fundamentals.' }],
      isDemo: true,
      demoSet: 'bulk',
    });
  }

  for (let c = 0; c < 15; c++) {
    const user = usersToInsert[c % usersToInsert.length];
    const convId = `bulk-conv-${c + 1}`;
    chatLogsToInsert.push(
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: convId,
        user: user._id,
        role: user.role,
        sender: 'user',
        question: 'What are the cutoff CGPA requirements for top cloud engineering drives?',
        content: 'What are the cutoff CGPA requirements for top cloud engineering drives?',
        isDemo: true,
        demoSet: 'bulk',
      },
      {
        _id: new mongoose.Types.ObjectId(),
        conversationId: convId,
        user: user._id,
        role: user.role,
        sender: 'assistant',
        content: 'Top tier drives generally specify a minimum CGPA of 7.5 with 0 active backlogs.',
        isDemo: true,
        demoSet: 'bulk',
      }
    );
  }

  // -------------------------------------------------------------
  // DRY RUN OR APPLY WRITES
  // -------------------------------------------------------------
  const summaryPlan = {
    Colleges: collegesToInsert.length,
    Users: usersToInsert.length,
    Students: studentsToInsert.length,
    Companies: companiesToInsert.length,
    JobRequirements: jobRequirementsToInsert.length,
    DriveRequests: driveRequestsToInsert.length,
    Drives: drivesToInsert.length,
    Applications: applicationsToInsert.length,
    Placements: placementsToInsert.length,
    Rounds: roundsToInsert.length,
    Questions: questionsToInsert.length,
    RoundParticipants: participantsToInsert.length,
    TestAttempts: attemptsToInsert.length,
    Resumes: resumesToInsert.length,
    ResumeVersions: versionsToInsert.length,
    ResumeReviews: reviewsToInsert.length,
    CoverLetters: coverLettersToInsert.length,
    Notifications: notificationsToInsert.length,
    EmailLogs: emailLogsToInsert.length,
    MockInterviews: mockInterviewsToInsert.length,
    ChatLogs: chatLogsToInsert.length,
  };

  const totalDocuments = Object.values(summaryPlan).reduce((acc, v) => acc + v, 0);
  const estimatedStorageMb = Math.round((totalDocuments * 1.8) / 1024 * 10) / 10; // ~1.8 KB average document footprint

  if (!isApply) {
    console.log('[DRY RUN PREVIEW] Planned document counts to be created:');
    console.table(summaryPlan);
    console.log(`\nTotal Planned Documents: ${totalDocuments}`);
    console.log(`Estimated Storage Footprint: ~${estimatedStorageMb} MB (Well under 100 MB free tier limit)`);
    console.log('\nDRY RUN ONLY. Zero database modifications performed.');
    console.log('To execute real database insert, run with:');
    console.log('  node server/scripts/bulkDemoData.js --apply --confirm-db=<database_name>\n');
    return { dryRun: true, summaryPlan, estimatedStorageMb };
  }

  // CONNECT & EXECUTE BATCH INSERTS
  const shouldDisconnect = !options.skipDisconnect;
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(rawUri);
  }

  // Idempotency: cleanly reset any prior bulk demo records before re-inserting
  await resetBulkData({
    mongoUri: rawUri,
    confirmDb,
    isApply: true,
    skipDisconnect: true,
  });

  console.log('--- EXECUTING HIGH-PERFORMANCE BATCH INSERTS (Batch Size: 500) ---\n');
  const timings = {};

  const modelsWithDocs = [
    { model: College, docs: collegesToInsert, name: 'Colleges' },
    { model: Company, docs: companiesToInsert, name: 'Companies' },
    { model: User, docs: usersToInsert, name: 'Users' },
    { model: Aspirant, docs: aspirantsToInsert, name: 'Aspirants' },
    { model: Student, docs: studentsToInsert, name: 'Students' },
    { model: JobRequirement, docs: jobRequirementsToInsert, name: 'JobRequirements' },
    { model: DriveRequest, docs: driveRequestsToInsert, name: 'DriveRequests' },
    { model: Drive, docs: drivesToInsert, name: 'Drives' },
    { model: Application, docs: applicationsToInsert, name: 'Applications' },
    { model: Placement, docs: placementsToInsert, name: 'Placements' },
    { model: Round, docs: roundsToInsert, name: 'Rounds' },
    { model: Question, docs: questionsToInsert, name: 'Questions' },
    { model: RoundParticipant, docs: participantsToInsert, name: 'RoundParticipants' },
    { model: TestAttempt, docs: attemptsToInsert, name: 'TestAttempts' },
    { model: Resume, docs: resumesToInsert, name: 'Resumes' },
    { model: ResumeVersion, docs: versionsToInsert, name: 'ResumeVersions' },
    { model: ResumeReview, docs: reviewsToInsert, name: 'ResumeReviews' },
    { model: CoverLetter, docs: coverLettersToInsert, name: 'CoverLetters' },
    { model: Notification, docs: notificationsToInsert, name: 'Notifications' },
    { model: EmailLog, docs: emailLogsToInsert, name: 'EmailLogs' },
    { model: MockInterviewSession, docs: mockInterviewsToInsert, name: 'MockInterviews' },
    { model: ChatLog, docs: chatLogsToInsert, name: 'ChatLogs' },
  ];

  const actualInsertedCounts = {};

  for (const item of modelsWithDocs) {
    if (item.docs.length === 0) continue;
    const { count, durationMs } = await insertInBatches(item.model, item.docs, 500);
    actualInsertedCounts[item.name] = count;
    timings[item.name] = `${durationMs} ms`;
    console.log(`✓ Inserted ${String(count).padStart(5)} ${item.name.padEnd(20)} in ${durationMs} ms`);
  }

  console.log('\n================================================================');
  console.log('       BULK SEED FINISHED SUCCESSFULLY                           ');
  console.log('================================================================');
  console.log(`Total Documents Written:     ${Object.values(actualInsertedCounts).reduce((a, b) => a + b, 0)}`);
  console.log(`Estimated Storage Footprint: ~${estimatedStorageMb} MB`);
  console.log('================================================================\n');

  if (shouldDisconnect) {
    await mongoose.disconnect();
  }

  return {
    dryRun: false,
    actualInsertedCounts,
    timings,
    estimatedStorageMb,
    studentRecords,
    collegeMap,
    companyMap,
  };
}

// -------------------------------------------------------------
// CLI EXECUTION ENTRYPOINT
// -------------------------------------------------------------
if (require.main === module) {
  const isReset = process.argv.includes('--reset');
  if (isReset) {
    resetBulkData()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('Bulk reset failed:', err.message);
        process.exit(1);
      });
  } else {
    runBulkSeed()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('Bulk seed failed:', err.message);
        process.exit(1);
      });
  }
}

module.exports = {
  runBulkSeed,
  resetBulkData,
  validateBulkDatabase,
  BULK_COLLEGES,
  BULK_COMPANIES,
};
