const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    fullName: { type: String, required: true },
    nationalId: { type: String, required: true, unique: true },
    phone: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },

    role: { type: String, enum: ['citizen', 'admin', 'superadmin', 'technician'], default: 'citizen' },

    department: {
        type: String,
        enum: ['fire', 'city', 'electric', 'drainage', 'cleaning', 'governorate'],
        required: function () { return this.role === 'admin'; }
    },

    city: {
        type: String,
        enum: ['المنصورة', 'طلخا', 'ميت غمر', 'السنبلاوين', 'بلقاس', 'دكرنس', 'أجا', 'شربين', 'المنزلة', 'المطرية', 'منية النصر', 'نبروه', 'جمصة', 'الكردي', 'ميت سلسيل', 'بني عبيد', 'تمي الأمديد', 'الجمالية', 'محلة دمنة', 'محافظة الدقهلية'],
        required: function () { return this.role === 'admin'; }
    },

    idCardFront: { type: String },
    idCardBack: { type: String },
    createdAt: { type: Date, default: Date.now },
    strikes: { type: Number, default: 0 },
    isBlocked: { type: Boolean, default: false }
});

module.exports = mongoose.model('User', userSchema);