const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
    // 1. نجيب التوكن من الهيدر
    const authHeader = req.header('Authorization');
    if (!authHeader) return res.status(401).json({ message: 'غير مصرح بالدخول: لا يوجد توكن!' });

    // 2. نفصل كلمة Bearer عن التوكن نفسه
    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'غير مصرح بالدخول: صيغة التوكن غير صحيحة!' });

    try {
        // 3. نفك التشفير (تأكد إن الكلمة السرية دي هي نفس اللي في ملفات اللوجن)
        const verified = jwt.verify(token, 'your_jwt_secret'); 
        req.user = verified; // بنحفظ بيانات اليوزر (زي الـ ID) عشان نستخدمها
        next(); // نخليه يكمل طريقه للمسار
    } catch (err) {
        res.status(400).json({ message: 'التوكن غير صالح أو منتهي الصلاحية' });
    }
};