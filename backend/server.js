require('dotenv').config();
const express = require('express');
const path = require('path');
const connectDB = require('./config/db');
require('./models/Company');
require('./models/User');
require('./models/Parameter');
require('./models/Feedback');
const authRoutes = require('./routes/authRoutes');
const parameterRoutes = require('./routes/parameterRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const hrRoutes = require('./routes/hrRoutes');

const app = express();
app.use(express.json());

// Serve the plain HTML/JS frontend (Employee App + HR App) as static files.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

app.use('/api/auth', authRoutes);
app.use('/api/parameters', parameterRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/hr', hrRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 4000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
