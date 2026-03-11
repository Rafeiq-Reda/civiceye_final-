const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;

dotenv.config();

const app = express();

// ==========================================
// 1. تفعيل الـ Middleware (لازم يكونوا فوق هنا)
// ==========================================
app.use(cors());
app.use(express.json());


// ==========================================
// 2. ربط المسارات (Routes)
// ==========================================
const alertRoutes = require('./routes/alerts'); 
app.use('/api/alerts', alertRoutes); // 👈 المسار اتنقل هنا تحت الـ JSON والـ CORS

const reportsRouter = require('./routes/reports');
app.use('/api/reports', reportsRouter);

const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);
console.log('Auth routes mounted at /api/auth');


// ==========================================
// 3. إعدادات Cloudinary
// ==========================================
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});


// ==========================================
// 4. الاتصال بقاعدة البيانات MongoDB
// ==========================================
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB Connected Successfully'))
  .catch((err) => console.log('MongoDB Connection Error:', err));


// ==========================================
// 5. مسار اختبار السيرفر
// ==========================================
app.get('/', (req, res) => {
  res.send('CivicEye Backend is Running!');
});


// تشغيل السيرفر
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});