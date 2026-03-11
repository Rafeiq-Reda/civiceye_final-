const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    type: { type: String, required: true },
    citizenName: { type: String },
    citizenId: { type: String, required: true },
    citizenPhone: { type: String },
    citizenEmail: { type: String }, // ← (التعديل) إضافة حقل الإيميل
    location: { type: String, required: true },
    lat: { type: Number },
    lng: { type: Number },
    description: { type: String, required: true },
    imageUrl: { type: String },
    priority: { type: String, default: 'متوسطة' },
    // 🔥 تعديل حالات البلاغ لتشمل (في انتظار المواطن) و (مرتجع)
    status: {
        type: String,
        enum: ["new", "inprogress", "pending_citizen", "solved", "rejected", "reopened"],
        default: "new"
    },
    assignedTechId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assignedTechName: { type: String },

    // 🛠️ حقول الفني الميداني
    assignedTechId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // أيدي الفني
    assignedTechName: { type: String }, // اسم الفني
    techImageUrl: { type: String }, // صورة الفني بعد الإصلاح كإثبات

    // 🧰 الخامات المستهلكة من عهدة المحافظة
    consumedMaterials: { type: String },

    // 🛑 حقول مراجعة المواطن (في حالة رفض الحل)
    citizenFeedback: { type: String }, // تعليق المواطن أو سبب الرفض
    reopenedImageUrl: { type: String }, // صورة جديدة من المواطن تثبت إن المشكلة لسة موجودة

    department: { type: String, default: 'city' },
    
    city: { type: String, required: true },
    classifiedType: { type: String },
    confidence: { type: Number, default: null },
    reviewNeeded: { type: Boolean, default: false },
    isFalseReport: { type: Boolean, default: false }
}, { timestamps: true }); // ← (التعديل) إضافة timestamps عشان تعمل createdAt و updatedAt تلقائي

module.exports = mongoose.model('Report', reportSchema);