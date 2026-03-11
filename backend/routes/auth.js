const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const cloudinary = require('cloudinary').v2;
router.post('/register', upload.fields([{ name: 'idCardFront' }, { name: 'idCardBack' }]), async (req, res) => {
    const { fullName, nationalId, phone, email, password } = req.body;

    try {
        let user = await User.findOne({ $or: [{ nationalId }, { phone }, { email }] });
        if (user) {
            return res.status(400).json({ message: 'الرقم القومي أو الموبايل أو الإيميل موجود بالفعل' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // رفع الصور على Cloudinary (نفس الكود اللي استخدمناه في رفع البلاغات)
        let idCardFrontUrl = null;
        let idCardBackUrl = null;

        if (req.files && req.files.idCardFront) {
            const result = await cloudinary.uploader.upload_stream({ folder: 'civiceye_idcards' }, (error, result) => {
                if (error) throw error;
                idCardFrontUrl = result.secure_url;
            }).end(req.files.idCardFront[0].buffer);
        }

        if (req.files && req.files.idCardBack) {
            const result = await cloudinary.uploader.upload_stream({ folder: 'civiceye_idcards' }, (error, result) => {
                if (error) throw error;
                idCardBackUrl = result.secure_url;
            }).end(req.files.idCardBack[0].buffer);
        }

        user = new User({
            fullName,
            nationalId,
            phone,
            email,
            password: hashedPassword,
            role: 'citizen',
            idCardFront: idCardFrontUrl,
            idCardBack: idCardBackUrl,
        });

        await user.save();

        const payload = { userId: user._id, role: user.role, nationalId: user.nationalId };
        const token = jwt.sign(payload, 'your_jwt_secret', { expiresIn: '1h' });

        res.json({ token });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'خطأ في السيرفر' });
    }
});

router.post('/login', async (req, res) => {
  const { nationalId, password } = req.body;

  try {
    const user = await User.findOne({ nationalId });
    if (!user) return res.status(400).json({ message: 'الرقم القومي أو كلمة المرور غير صحيح' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'الرقم القومي أو كلمة المرور غير صحيح' });

    const payload = { userId: user._id, role: user.role, nationalId: user.nationalId, department: user.department };
    const token = jwt.sign(payload, 'your_jwt_secret', { expiresIn: '1h' });

    res.json({ token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'خطأ في السيرفر' });
  }
});
router.get('/me', async (req, res) => {
    console.log('طلب وصل لـ /api/auth/me'); // ← أضف ده
    try {
        const token = req.headers.authorization?.split(' ')[1];
        console.log('Token received:', token ? 'exists' : 'missing'); // ← أضف ده
        if (!token) {
            return res.status(401).json({ message: 'غير مصرح' });
        }
        const decoded = jwt.verify(token, 'your_jwt_secret');
        console.log('Decoded userId:', decoded.userId); // ← أضف ده
        const user = await User.findById(decoded.userId).select('fullName nationalId phone email strikes isBlocked');
        if (!user) {
            return res.status(404).json({ message: 'المستخدم غير موجود' });
        }
        res.json({
            fullName: user.fullName,
            nationalId: user.nationalId,
            phone: user.phone,
            email: user.email,
            strikes: user.strikes,      // ضيف السطر ده
            isBlocked: user.isBlocked   // وضيف السطر ده
        });
    } catch (error) {
        console.error('Error in GET /api/auth/me:', error);
        res.status(500).json({ message: 'خطأ في السيرفر' });
    }
});
router.put('/profile', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) return res.status(401).json({ message: 'Unauthorized access' });

        const decoded = jwt.verify(token, 'your_jwt_secret');
        const user = await User.findById(decoded.userId).select('+password');

        if (!user) return res.status(404).json({ message: 'User not found' });

        const { currentPassword, newPhone, newEmail, newPassword } = req.body;

        if (!currentPassword) {
            return res.status(400).json({ message: 'Current password is required to save changes' });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Incorrect current password' });
        }

        if (newPhone) {
            const phoneExists = await User.findOne({ phone: newPhone, _id: { $ne: user._id } });
            if (phoneExists) return res.status(400).json({ message: 'Phone number already in use' });
            user.phone = newPhone;
        }

        if (newEmail) {
            const emailExists = await User.findOne({ email: newEmail, _id: { $ne: user._id } });
            if (emailExists) return res.status(400).json({ message: 'Email already in use' });
            user.email = newEmail;
        }

        if (newPassword) {
            const salt = await bcrypt.genSalt(10);
            user.password = await bcrypt.hash(newPassword, salt);
        }

        await user.save();

        res.json({
            message: 'Profile updated successfully',
            user: { fullName: user.fullName, phone: user.phone, email: user.email, nationalId: user.nationalId }
        });
    } catch (error) {
        console.error('Error in PUT /api/auth/profile:', error);
        res.status(500).json({ message: 'Internal Server Error' });
    }
});

// مسار تسجيل دخول الجهات الحكومية والمحافظة
router.post('/admin-login', async (req, res) => {
    // استقبلنا nationalId (لو الفرونت بيبعته بالاسم ده) أو email
    const { nationalId, email, password } = req.body;

    // المتغير ده هيشيل القيمة اللي اليوزر كتبها (سواء كانت إيميل أو رقم قومي)
    const loginIdentifier = nationalId || email;

    try {
        // خلينا البحث ذكي: يدور في حقل الرقم القومي "أو" حقل الإيميل
        const user = await User.findOne({
            $or: [
                { nationalId: loginIdentifier },
                { email: loginIdentifier }
            ],
            role: { $in: ['admin', 'superadmin', 'technician'] }
        });

        if (!user) return res.status(400).json({ message: 'بيانات الدخول غير صحيحة أو ليس لديك صلاحية إدارة' });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ message: 'كلمة المرور غير صحيحة' });

        const payload = {
            userId: user._id,
            role: user.role,
            nationalId: user.nationalId,
            department: user.department,
            city: user.city || 'محافظة الدقهلية'
        };
        const token = jwt.sign(payload, 'your_jwt_secret', { expiresIn: '12h' });

        res.json({
            token,
            role: user.role,
            department: user.department,
            city: user.city || 'محافظة الدقهلية',
            fullName: user.fullName
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'خطأ في السيرفر' });
    }
});

// مسار سري لزرع حسابات الإدارة (يُستخدم مرة واحدة فقط لتهيئة النظام)
router.get('/seed-admins', async (req, res) => {
    try {
        const salt = await bcrypt.genSalt(10);
        const defaultPassword = await bcrypt.hash("gov123456", salt);

        const adminsToSeed = [
            {
                fullName: "السيد محافظ الدقهلية",
                nationalId: "11111111111111",
                phone: "01000000000",
                email: "gov@dakahlia.gov.eg",
                password: defaultPassword,
                role: "superadmin",
                department: "governorate",
                city: "محافظة الدقهلية" // المحافظ ماسك الكل
            },
            {
                fullName: "مدير مطافئ شربين",
                nationalId: "22222222222222",
                phone: "01000000001",
                email: "fire.shirbin@dakahlia.gov.eg",
                password: defaultPassword,
                role: "admin",
                department: "fire",
                city: "شربين" // مخصص لشربين
            },
            {
                fullName: "مدير مطافئ المنصورة",
                nationalId: "44444444444444",
                phone: "01000000004",
                email: "fire.mansoura@dakahlia.gov.eg",
                password: defaultPassword,
                role: "admin",
                department: "fire",
                city: "المنصورة" // مخصص للمنصورة
            },
            {
                fullName: "رئيس مجلس مدينة شربين",
                nationalId: "33333333333333",
                phone: "01000000002",
                email: "city.shirbin@dakahlia.gov.eg",
                password: defaultPassword,
                role: "admin",
                department: "city",
                city: "شربين"
            }
        ];

        // مسح القديم عشان نزرع بالهيكلة الجديدة (لبيئة التطوير فقط)
        await User.deleteMany({ role: { $in: ['admin', 'superadmin'] } });

        for (let admin of adminsToSeed) {
            await User.create(admin);
        }

        res.json({ message: "تم زرع الحسابات الموزعة جغرافياً بنجاح! 🚀" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "خطأ في زرع الحسابات" });
    }
});

// ==========================================
// 🧑‍💼 مسارات إدارة الموظفين (للسوبر أدمن)
// ==========================================

// 1. جلب كل مديري الجهات
router.get('/admins', async (req, res) => {
    try {
        const admins = await User.find({ role: 'admin' }).select('-password');
        res.json(admins);
    } catch (error) {
        res.status(500).json({ message: 'خطأ في جلب الموظفين' });
    }
});

// 2. إضافة مدير جهة جديد
router.post('/add-admin', async (req, res) => {
    try {
        const { fullName, nationalId, phone, email, password, department, city } = req.body;

        // التأكد إن الرقم القومي مش متسجل قبل كده
        let userExists = await User.findOne({ nationalId });
        if (userExists) return res.status(400).json({ message: 'هذا الرقم القومي مسجل بالفعل' });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newAdmin = new User({
            fullName,
            nationalId,
            phone,
            email,
            password: hashedPassword,
            role: 'admin',
            department,
            city
        });

        await newAdmin.save();
        res.status(201).json({ message: 'تم إضافة الموظف بنجاح', admin: newAdmin });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'خطأ في إضافة الموظف' });
    }
});

// 3. مسح مدير جهة
router.delete('/admin/:id', async (req, res) => {
    try {
        await User.findByIdAndDelete(req.params.id);
        res.json({ message: 'تم مسح الموظف وإلغاء صلاحياته بنجاح' });
    } catch (error) {
        res.status(500).json({ message: 'خطأ في مسح الموظف' });
    }
});

// جلب جميع الفنيين لمدير الجهة
router.get('/technicians', async (req, res) => {
    try {
        // بنجيب المستخدمين اللي دورهم technician
        const { city, department } = req.query;
        const technicians = await User.find({
            role: 'technician',
            city: city, // لازم يطابق "شربين" أو "المنصورة"
            department: department // لازم يطابق "drainage", "fire", الخ
        }).select('_id fullName');
        res.json(technicians);
    } catch (error) {
        res.status(500).json({ message: 'خطأ في جلب الفنيين' });
    }
});
module.exports = router;