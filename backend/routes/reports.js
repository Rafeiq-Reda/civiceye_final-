const express = require('express');
const router = express.Router();
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const Report = require('../models/Report');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { exec } = require('child_process');
const util = require('util');
const storage = multer.memoryStorage();
const upload = multer({ storage });
const auth = require('../middleware/auth');

const axios = require('axios');
const FormData = require('form-data');
// (تأكد إن دول موجودين في أول الملف فوق، لو مش موجودين سيبهم هنا عادي)

// رفع بلاغ مع صورة (اختياري)
router.post('/', upload.single('image'), async (req, res) => {
    try {
        console.log('Received body:', req.body);
        console.log('Received file:', req.file ? req.file.originalname : 'No file');

        const token = req.headers.authorization?.split(' ')[1];
        if (!token) return res.status(401).json({ message: 'غير مصرح' });

        const decoded = jwt.verify(token, 'your_jwt_secret');
        console.log('Decoded token:', decoded);

        const user = await User.findById(decoded.userId);
        if (!user) return res.status(404).json({ message: 'المستخدم غير موجود' });
        console.log('User found:', user._id, user.fullName, user.nationalId, user.phone);

        // ==============================================================
        // 🛡️ 1. نظام منع التكرار الذكي (بورت 8000 - AI Duplicate Checker)
        // ==============================================================
        if (req.file) {
            try {
                // هنجيب أحدث بلاغ من نفس النوع وفي نفس المركز عشان نقارن بيهم
                const recentSimilarReport = await Report.findOne({
                    city: req.body.city,
                    type: req.body.type,
                    imageUrl: { $ne: null } // لازم يكون فيه صورة
                }).sort({ createdAt: -1 }); // نجيب الأحدث

                if (recentSimilarReport && recentSimilarReport.imageUrl) {
                    console.log('🔎 فحص التكرار مع البلاغ رقم:', recentSimilarReport._id);

                    // تحضير الصور لإرسالها لمودل الفقي
                    const form = new FormData();

                    // 1. الصورة القديمة (هنجيبها من رابط Cloudinary كـ Buffer)
                    const image1Response = await axios.get(recentSimilarReport.imageUrl, { responseType: 'arraybuffer' });
                    form.append('image1', Buffer.from(image1Response.data), 'old_image.jpg');

                    // 2. الصورة الجديدة (من الـ req.file مباشرة)
                    form.append('image2', req.file.buffer, 'new_image.jpg');

                    // إرسال الصورتين לבورت 8000
                    const aiResponse = await axios.post('http://127.0.0.1:8000/api/ai/check-duplicate', form, {
                        headers: { ...form.getHeaders() }
                    });

                    // لو الفقي قال إنها مكررة (Similarity Score > 80% مثلاً)
                    if (aiResponse.data.is_duplicate === true) {
                        console.log('🚨 تم كشف بلاغ مكرر بنسبة:', aiResponse.data.similarity_score);
                        return res.status(409).json({
                            message: 'هذا البلاغ مكرر ومسجل مسبقاً لدى الجهات المختصة.',
                            similarity_score: aiResponse.data.similarity_score
                        });
                    }
                }
            } catch (dupError) {
                console.error("⚠️ خطأ في الاتصال بمحرك فحص التكرار (بورت 8000):", dupError.message);
                // هنكمل عادي لو سيرفر الفقي واقع عشان منوقفش مصالح الناس
            }
        }
        // ==============================================================

        // 2. رفع الصورة على Cloudinary
        let imageUrl = null;
        if (req.file) {
            const b64 = Buffer.from(req.file.buffer).toString("base64");
            const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
            const result = await cloudinary.uploader.upload(dataURI, { folder: 'civiceye_reports' });
            imageUrl = result.secure_url;
        }

        // 3. تجهيز البلاغ
        const report = new Report({
            type: req.body.type,
            citizenName: user.fullName,
            citizenId: user.nationalId,
            citizenPhone: user.phone,
            citizenEmail: user.email,
            location: req.body.location,
            lat: req.body.lat ? parseFloat(req.body.lat) : undefined,
            lng: req.body.lng ? parseFloat(req.body.lng) : undefined,
            description: req.body.description,
            imageUrl,
            priority: req.body.priority || 'متوسطة',
            department: req.body.department || 'city',
            city: req.body.city
        });

        // 4. حفظ البلاغ
        await report.save();
        console.log('Report saved successfully:', report._id);

        const { exec } = require('child_process');
        const util = require('util');
        const execPromise = util.promisify(exec);

        // 5. تشغيل الـ AI القديم (تصنيف نوع المشكلة) async
        (async () => {
            if (!report.imageUrl || report.type === "شكوى إدارية") return;

            try {
                // Fake/Real first
                const fakeCmd = `python ai/fake_detector.py "${report.imageUrl}"`;
                const { stdout: fakeOut } = await execPromise(fakeCmd);
                const fakeResult = JSON.parse(fakeOut.trim());

                if (fakeResult.is_fake && fakeResult.confidence > 0.7) {
                    report.isFalseReport = true;
                    report.status = 'rejected';
                    await report.save();
                    console.log('Report rejected as fake:', report._id);
                    return;
                }

                // Main classification
                let aiScript = '';
                if (report.type.includes('بنية')) {
                    aiScript = 'infrastructure_ai.py';
                } else if (report.type.includes('طوارئ')) {
                    aiScript = 'emergency_ai.py';
                }

                if (aiScript) {
                    const cmd = `python ai/${aiScript} "${report.imageUrl}"`;
                    const { stdout } = await execPromise(cmd);
                    const jsonMatch = stdout.match(/\{[\s\S]*\}/);
                    let result;
                    try {
                        result = jsonMatch ? JSON.parse(jsonMatch[0]) : { error: 'No valid JSON found in output' };
                    } catch (parseErr) {
                        result = { error: 'JSON parse failed: ' + parseErr.message };
                    }

                    report.classifiedType = result.type;
                    report.confidence = result.confidence;
                    report.department = result.department;

                    if (result.confidence < 0.8) {
                        report.reviewNeeded = true;
                    }

                    await report.save();
                    console.log('AI classified:', report._id, result);
                }
            } catch (aiErr) {
                console.error('AI processing error:', aiErr);
                report.reviewNeeded = true;
                await report.save();
            }
        })();

        res.status(201).json({ message: 'تم رفع البلاغ بنجاح', report });
    } catch (error) {
        console.error('Error in POST /api/reports:', error.message, error.stack);
        res.status(500).json({ message: 'خطأ في رفع البلاغ', error: error.message });
    }
});

// ======================================================
// 👷‍♂️ مسار خاص بالفني: جلب المهام المسندة إليه فقط
// ======================================================
router.get('/tech/my-tasks', auth, async (req, res) => {
    try {
        // بنجيب البلاغات اللي الـ assignedTechId بتاعها بيساوي الـ ID اللي في التوكن
        // وبنجيب اللي حالتهم inprogress (عشان يشتغل فيها) 
        const myTasks = await Report.find({
            assignedTechId: req.user.userId,
            status: { $in: ['inprogress', 'reopened'] }
        }).sort({ createdAt: -1 });

        res.json(myTasks);
    } catch (error) {
        console.error("خطأ في جلب مهام الفني:", error);
        res.status(500).json({ message: 'خطأ في جلب المهام' });
    }
});

// جلب كل البلاغات
router.get('/', async (req, res) => {
    try {
        const reports = await Report.find().sort({ createdAt: -1 });
        res.json(reports);
    } catch (error) {
        console.error('Error in GET /api/reports:', error);
        res.status(500).json({ message: 'خطأ في جلب البلاغات' });
    }
});
// مسار جلب البلاغات مخصص لكل جهة ولكل مركز
router.get('/department/:dept', async (req, res) => {
    try {
        const dept = req.params.dept;
        const city = req.query.city; // 🔥 التعديل: الباك إند بيستقبل اسم المدينة من الفرونت إند

        let targetDepartments = [dept];

        if (dept === 'fire' || dept === 'إطفاء') targetDepartments = ['إطفاء', 'حريق', 'طوارئ', 'fire'];
        else if (dept === 'city' || dept === 'مجلس مدينة') targetDepartments = ['مجلس مدينة', 'طرق', 'بنية تحتية', 'city'];
        else if (dept === 'electric' || dept === 'كهرباء') targetDepartments = ['كهرباء', 'إنارة', 'electric'];
        else if (dept === 'drainage' || dept === 'صرف') targetDepartments = ['صرف صحي', 'صرف', 'drainage'];
        else if (dept === 'cleaning' || dept === 'نظافة') targetDepartments = ['نظافة', 'trash', 'cleaning'];

        // بناء فلتر البحث بذكاء
        let queryFilter = {
            department: { $in: targetDepartments },
            status: { $ne: "rejected" },
            // isFalseReport: false // (لو الحقل ده مش موجود في الموديل بتاعك ممكن توقفه عشان مايضربش ايرور)
        };

        // 🔥 لو الموظف تابع لمركز معين (مش سوبر أدمن)، هنجبله بلاغات مركزه بس
        if (city && city !== 'محافظة الدقهلية') {
            queryFilter.city = city;
        }

        const reports = await Report.find(queryFilter).sort({ createdAt: -1 });

        res.json(reports);
    } catch (error) {
        console.error('Error fetching department reports:', error);
        res.status(500).json({ message: 'Error fetching reports' });
    }
});
// تحديث حالة البلاغ
router.put('/:id', async (req, res) => {
    try {
        const { status } = req.body;

        // التعديل الثاني: تسجيل وقت الحل (updatedAt) لو الحالة اتغيرت لـ solved
        let updateData = { status };
        if (status === 'solved') {
            updateData.updatedAt = new Date();
        }

        const report = await Report.findByIdAndUpdate(
            req.params.id,
            updateData,
            { new: true }
        );

        if (!report) {
            return res.status(404).json({ message: 'البلاغ غير موجود' });
        }
        res.json({ message: 'تم تحديث الحالة بنجاح', report });
    } catch (error) {
        console.error('Error updating report status:', error);
        res.status(500).json({ message: 'خطأ في تحديث الحالة' });
    }
});

// جلب بلاغات مواطن معين (بناءً على citizenId)
router.get('/citizen/me', async (req, res) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        console.log('Token received in /citizen/me:', token);

        if (!token) return res.status(401).json({ message: 'غير مصرح' });

        const decoded = jwt.verify(token, 'your_jwt_secret');
        console.log('Decoded token:', decoded);

        const citizenId = decoded.nationalId;
        console.log('Citizen ID from token:', citizenId);

        const reports = await Report.find({ citizenId }).sort({ createdAt: -1 });
        res.json(reports);
    } catch (error) {
        console.error('Error in /citizen/me:', error.message, error.stack);
        res.status(500).json({ message: 'خطأ في جلب البلاغات', error: error.message });
    }
});

// مسار الإبلاغ عن بلاغ كاذب
router.put('/:id/fake', async (req, res) => {
    try {
        const reportId = req.params.id;

        // 1. نجيب البلاغ
        const report = await Report.findById(reportId);
        if (!report) {
            return res.status(404).json({ message: "البلاغ غير موجود" });
        }

        // 2. نغير حالة البلاغ لمرفوض
        report.status = 'rejected';
        await report.save();

        // 3. ندور على المواطن صاحب البلاغ
        const user = await User.findOne({ nationalId: report.citizenId });

        let currentStrikes = 0;
        let isNowBlocked = false;

        if (user) {
            // 4. نزود الإنذارات
            user.strikes = (user.strikes || 0) + 1;

            // 5. حظر لو وصل لـ 3 إنذارات
            if (user.strikes >= 3) {
                user.isBlocked = true;
                isNowBlocked = true;
            }

            await user.save();
            currentStrikes = user.strikes;
        }

        // 6. نرجع النتيجة للفرونت إند
        res.status(200).json({
            message: "تم رفض البلاغ وتوجيه إنذار بنجاح",
            strikes: currentStrikes,
            isBlocked: isNowBlocked
        });

    } catch (error) {
        console.error("Error marking report as fake:", error);
        res.status(500).json({ message: "خطأ في السيرفر أثناء معالجة الطلب" });
    }
});

// ==========================================
// 🔄 مسارات الدورة المستندية الفولاذية
// ==========================================

// 1. إسناد البلاغ لفني ميداني (بيعملها مدير الجهة)
router.put('/:id/assign', async (req, res) => {
    try {
        const { techId, techName } = req.body;
        const report = await Report.findByIdAndUpdate(
            req.params.id,
            {
                status: 'inprogress',
                assignedTechId: techId,
                assignedTechName: techName
            },
            { new: true }
        );
        res.json({ message: 'تم إسناد البلاغ للفني بنجاح', report });
    } catch (error) {
        res.status(500).json({ message: 'خطأ في إسناد البلاغ' });
    }
});

// 2. الفني الميداني يرفع صورة الإثبات (ويتحول لانتظار المواطن)
router.post('/:id/tech-complete', upload.single('image'), async (req, res) => {
    try {
        const { consumedMaterials } = req.body;
        let techImageUrl = null;
        if (req.file) {
            const b64 = Buffer.from(req.file.buffer).toString("base64");
            const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
            const result = await cloudinary.uploader.upload(dataURI, { folder: 'civiceye_tech_proofs' });
            techImageUrl = result.secure_url;
        }

        const report = await Report.findByIdAndUpdate(
            req.params.id,
            {
                status: 'pending_citizen',
                techImageUrl: techImageUrl,
                consumedMaterials: consumedMaterials // 👈 السطر الجديد
            },
            { new: true }
        );

        res.json({ message: 'تم رفع إثبات التنفيذ في انتظار اعتماد المواطن', report });
    } catch (error) {
        res.status(500).json({ message: 'خطأ في رفع إثبات الفني' });
    }
});

// 3. قرار المواطن (اعتماد الحل أو رفضه وإعادته)
router.post('/:id/citizen-verify', upload.single('image'), async (req, res) => {
    try {
        const { isResolved, feedback } = req.body; // المواطن بيبعت true أو false

        let updateData = {};

        if (isResolved === 'true') {
            // المواطن أكد الحل -> نقفل البلاغ نهائياً
            updateData = { status: 'solved', updatedAt: new Date() };
        } else {
            // المواطن كدّبهم ورفض الحل -> البلاغ يرجع reopened أحمر دموي
            let reopenedImageUrl = null;
            if (req.file && req.body.type !== "شكوى إدارية") {
                const b64 = Buffer.from(req.file.buffer).toString("base64");
                const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
                const result = await cloudinary.uploader.upload(dataURI, { folder: 'civiceye_citizen_reopens' });
                reopenedImageUrl = result.secure_url;
            }
            updateData = {
                status: 'reopened',
                citizenFeedback: feedback,
                reopenedImageUrl: reopenedImageUrl
            };
        }

        const report = await Report.findByIdAndUpdate(req.params.id, updateData, { new: true });
        res.json({ message: 'تم تسجيل ردك على البلاغ', report });
    } catch (error) {
        res.status(500).json({ message: 'خطأ في تسجيل رد المواطن' });
    }
});

// 4. جلب المهام الخاصة بفني معين
router.get('/technician/:techId', async (req, res) => {
    try {
        const reports = await Report.find({
            assignedTechId: req.params.techId,
            status: { $in: ['inprogress', 'reopened'] } // بيشوف البلاغات اللي شغال عليها أو اللي رجعتله
        }).sort({ createdAt: -1 });
        res.json(reports);
    } catch (error) {
        res.status(500).json({ message: 'خطأ في جلب مهام الفني' });
    }
});

module.exports = router;