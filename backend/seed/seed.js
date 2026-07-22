require('dotenv').config();
const connectDB = require('../config/db');
const Company = require('../models/Company');
const User = require('../models/User');
const Parameter = require('../models/Parameter');
const Feedback = require('../models/Feedback');

const PARAMETERS = [
  { name: 'Ownership', description: 'Takes initiative and follows through without needing to be chased.', order: 1 },
  { name: 'Communication', description: 'Keeps relevant people informed, clearly and proactively.', order: 2 },
  { name: 'Quality of Work', description: 'Output is accurate, thorough, and meets the bar expected.', order: 3 },
  { name: 'Collaboration', description: 'Works well with others, shares credit, unblocks teammates.', order: 4 },
  { name: 'Problem Solving', description: 'Diagnoses issues effectively and proposes workable solutions.', order: 5 },
];

async function run() {
  await connectDB();
  console.log('Clearing existing data...');
  await Promise.all([
    Company.deleteMany({}),
    User.deleteMany({}),
    Parameter.deleteMany({}),
    Feedback.deleteMany({}),
  ]);

  console.log('Seeding parameters...');
  const parameters = await Parameter.insertMany(PARAMETERS);
  const paramByName = Object.fromEntries(parameters.map((p) => [p.name, p]));

  // ---------------- Ashoka Textiles ----------------
  // COO -> Rohan -> Priya -> 6 team members. 3 levels of hierarchy.
  console.log('Seeding Ashoka Textiles...');
  const ashoka = await Company.create({ name: 'Ashoka Textiles' });

  const coo = await User.create({
    name: 'Anand Verma',
    email: 'anand.verma@ashokatextiles.example',
    company: ashoka._id,
    manager: null,
  });

  const rohan = await User.create({
    name: 'Rohan Malhotra',
    email: 'rohan.malhotra@ashokatextiles.example',
    company: ashoka._id,
    manager: coo._id,
  });

  const priya = await User.create({
    name: 'Priya Sharma',
    email: 'priya.sharma@ashokatextiles.example',
    company: ashoka._id,
    manager: rohan._id,
  });

  const kavita = await User.create({
    name: 'Kavita Rao',
    email: 'kavita.rao@ashokatextiles.example',
    company: ashoka._id,
    manager: coo._id, // HR lead also gets reviewed by the COO
    isHR: true,
  });

  const ashokaTeamNames = ['Aditi Nair', 'Karan Chopra', 'Neha Gupta', 'Sameer Khan', 'Divya Iyer', 'Farhan Ali'];
  const ashokaTeam = await User.insertMany(
    ashokaTeamNames.map((name, i) => ({
      name,
      email: `${name.toLowerCase().replace(' ', '.')}@ashokatextiles.example`,
      company: ashoka._id,
      manager: priya._id,
    }))
  );

  // ---------------- Bright Path Consulting ----------------
  // Founder -> 8 people directly. Flat, no middle layer.
  console.log('Seeding Bright Path Consulting...');
  const brightPath = await Company.create({ name: 'Bright Path Consulting' });

  const founder = await User.create({
    name: 'Meera Kapoor',
    email: 'meera.kapoor@brightpathconsulting.example',
    company: brightPath._id,
    manager: null,
  });

  const brightPathTeamNames = [
    'Rahul Sinha', 'Ananya Das', 'Vikram Rathore', 'Simran Kaur',
    'Arjun Menon', 'Pooja Bhatt', 'Yash Trivedi', 'Ishaan Kapoor',
  ];
  const brightPathTeam = await User.insertMany(
    brightPathTeamNames.map((name) => ({
      name,
      email: `${name.toLowerCase().replace(' ', '.')}@brightpathconsulting.example`,
      company: brightPath._id,
      manager: founder._id,
    }))
  );

  // ---------------- Sample feedback history ----------------
  // Two past months fully submitted, current month deliberately left with
  // gaps so the HR "missing feedback" view actually has something to show.
  console.log('Seeding feedback history...');

  function randomScoreSet() {
    return parameters.map((p) => ({
      parameter: p._id,
      score: Math.floor(Math.random() * 2) + 3, // 3-4, believable range
      comment: `Solid, consistent performance on ${p.name.toLowerCase()} this month.`,
    }));
  }

  const pastPeriods = ['2026-05', '2026-06'];
  const currentPeriod = '2026-07';

  // Ashoka: Rohan -> Priya, Priya -> team, COO -> Rohan & Kavita, for past months
  for (const period of pastPeriods) {
    await Feedback.create({ company: ashoka._id, reviewer: coo._id, reviewee: rohan._id, period, scores: randomScoreSet() });
    await Feedback.create({ company: ashoka._id, reviewer: coo._id, reviewee: kavita._id, period, scores: randomScoreSet() });
    await Feedback.create({ company: ashoka._id, reviewer: rohan._id, reviewee: priya._id, period, scores: randomScoreSet() });
    for (const member of ashokaTeam) {
      await Feedback.create({ company: ashoka._id, reviewer: priya._id, reviewee: member._id, period, scores: randomScoreSet() });
    }
  }
  // Current month: Priya reviews only 4 of her 6 (leaves 2 missing), Rohan
  // reviews Priya, but COO hasn't reviewed Rohan or Kavita yet.
  await Feedback.create({ company: ashoka._id, reviewer: rohan._id, reviewee: priya._id, period: currentPeriod, scores: randomScoreSet() });
  for (const member of ashokaTeam.slice(0, 4)) {
    await Feedback.create({ company: ashoka._id, reviewer: priya._id, reviewee: member._id, period: currentPeriod, scores: randomScoreSet() });
  }

  // Bright Path: founder reviews all 8 for past months
  for (const period of pastPeriods) {
    for (const member of brightPathTeam) {
      await Feedback.create({ company: brightPath._id, reviewer: founder._id, reviewee: member._id, period, scores: randomScoreSet() });
    }
  }
  // Current month: founder has only reviewed 5 of 8 so far
  for (const member of brightPathTeam.slice(0, 5)) {
    await Feedback.create({ company: brightPath._id, reviewer: founder._id, reviewee: member._id, period: currentPeriod, scores: randomScoreSet() });
  }

  console.log('\nSeed complete.\n');
  console.log('Login emails (no password needed, POST /api/auth/login { email }):');
  console.log('  Ashoka Textiles:');
  console.log('    - anand.verma@ashokatextiles.example   (COO, top of chain)');
  console.log('    - rohan.malhotra@ashokatextiles.example (reviews Priya, missing this month)');
  console.log('    - priya.sharma@ashokatextiles.example   (reviews 6 reports, 2 missing this month)');
  console.log('    - kavita.rao@ashokatextiles.example      (HR lead, isHR: true)');
  console.log('  Bright Path Consulting:');
  console.log('    - meera.kapoor@brightpathconsulting.example (founder, reviews 8 directly, 3 missing this month)');
  console.log('\nCurrent period with gaps to test "missing feedback": 2026-07');

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
