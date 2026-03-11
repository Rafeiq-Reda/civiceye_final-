const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// استدعاء موديل اليوزر (تأكد إن المسار صح حسب مشروعك)
const User = require('./models/User'); 

// حط رابط الداتابيز بتاعك هنا
const MONGO_URI = 'mongodb+srv://civiceyeuser:0wqwcq2KbPUPrkC0@civiceye-cluster.kya0ijp.mongodb.net/civiceye?retryWrites=true&w=majority'; 

const cities = ["شربين", "المنصورة"];
const departments = [
    { key: "city", name: "مجلس المدينة" },
    { key: "fire", name: "إطفاء" },
    { key: "electric", name: "كهرباء" },
    { key: "drainage", name: "صرف" },
    { key: "cleaning", name: "نظافة" }
];

const seedDatabase = async () => {
    try {
        await mongoose.connect(MONGO_URI);
        console.log("✅ تم الاتصال بقاعدة البيانات...");

        // 1. مسح المديرين والفنيين القدام (عشان ننظف الداتابيز)
        await User.deleteMany({ role: { $in: ['admin', 'technician'] } });
        console.log("🗑️ تم مسح حسابات الإدارة والفنيين القديمة...");

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash("123456", salt); // الباسورد الموحد لكل الحسابات

        let newUsers = [];

        // 2. إنشاء الحسابات أوتوماتيك
        for (const city of cities) {
            for (const dept of departments) {
                // إنشاء حساب المدير (الأدمن)
                newUsers.push({
                    fullName: `مدير ${dept.name} - ${city}`,
                    nationalId: `200000000${Math.floor(Math.random() * 90000)}`, // رقم عشوائي
                    phone: `010${Math.floor(10000000 + Math.random() * 90000000)}`,
                    email: `admin_${dept.key}_${city === "شربين" ? "sherbin" : "mansoura"}@civiceye.com`,
                    password: hashedPassword,
                    role: 'admin',
                    city: city,
                    department: dept.key
                });

                // إنشاء حساب فني (لكل جهة)
                newUsers.push({
                    fullName: `فني سيارة طوارئ ${dept.name} - ${city}`,
                    nationalId: `200000000${Math.floor(Math.random() * 90000)}`,
                    phone: `011${Math.floor(10000000 + Math.random() * 90000000)}`,
                    email: `tech_${dept.key}_${city === "شربين" ? "sherbin" : "mansoura"}@civiceye.com`,
                    password: hashedPassword,
                    role: 'technician',
                    city: city,
                    department: dept.key // 👈 هنا بنربط الفني بالجهة والمدينة
                });
            }
        }

        // إدخالهم في الداتابيز مرة واحدة
        await User.insertMany(newUsers);
        console.log(`🎉 تم إنشاء ${newUsers.length} حساب بنجاح!`);
        console.log("🔑 الباسورد الموحد لجميع الحسابات هو: 123456");
        
        process.exit();
    } catch (error) {
        console.error("❌ خطأ:", error);
        process.exit(1);
    }
};

seedDatabase();