const express = require('express');
const router = express.Router();
const Alert = require('../models/Alert');

// 1. مسار إضافة إنذار جديد (للسوبر أدمن)
router.post('/', async (req, res) => {
    try {
        const { title, message, type, senderName } = req.body;
        
        const newAlert = new Alert({ 
            title, 
            message, 
            type, 
            senderName 
        });
        
        await newAlert.save();
        res.status(201).json(newAlert);
    } catch (error) {
        console.error('Error creating alert:', error);
        res.status(500).json({ message: 'حدث خطأ في السيرفر أثناء إنشاء الإنذار' });
    }
});

// 2. مسار جلب كل الإنذارات (للمواطن والسوبر أدمن)
router.get('/', async (req, res) => {
    try {
        // بنجيب البيانات مرتبة بحيث الأحدث يظهر أول واحد
        const alerts = await Alert.find().sort({ createdAt: -1 });
        res.json(alerts);
    } catch (error) {
        console.error('Error fetching alerts:', error);
        res.status(500).json({ message: 'حدث خطأ في السيرفر أثناء جلب الإنذارات' });
    }
});

module.exports = router;