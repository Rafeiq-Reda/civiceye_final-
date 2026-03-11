import sys
import json
import requests
import torch
import torch.nn.functional as F
from PIL import Image
from io import BytesIO
from torchvision import transforms

# استدعاء المودل من ملفات المشروع الموجودة
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), 'SAFE-main')))
from models.resnet import resnet50
def run_inference(image_url):
    # 1. إعداد الجهاز (GPU/CPU)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    # 2. تحميل المودل
    # تأكدي أن مسار الشيك بوينت صحيح بالنسبة لمكان الملف
    checkpoint_path = r'C:\Users\rafeiq reda elsaied\backend\ai\SAFE-main\checkpoint\checkpoint-best.pth'
    
    try:
        model = resnet50(num_classes=2)
        # تحميل الأوزان بمرونة (سواء كانت داخل مفتاح 'model' أو مباشرة)
        ckpt = torch.load(checkpoint_path, map_location=device)
        state_dict = ckpt['model'] if 'model' in ckpt else ckpt
        model.load_state_dict(state_dict)
        model.to(device)
        model.eval()
    except Exception as e:
        return {"error": f"Model loading failed: {str(e)}"}

    # 3. تحميل الصورة من الـ URL
    try:
        response = requests.get(image_url, timeout=10)
        response.raise_for_status()
        img = Image.open(BytesIO(response.content)).convert('RGB')
    except Exception as e:
        return {"error": f"Image download failed: {str(e)}"}

    # 4. المعالجة (Preprocessing) - نفس إعدادات SAFE
    transform = transforms.Compose([
        transforms.Resize((256, 256)),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])

    img_tensor = transform(img).unsqueeze(0).to(device)

    # 5. التشغيل (Inference)
    with torch.no_grad():
        output = model(img_tensor)
        probabilities = F.softmax(output, dim=1)
        
        # الافتراض في SAFE: Class 0 = Real, Class 1 = Fake
        # نحصل على احتمالية الـ Fake
        fake_probability = probabilities[0][1].item()

    # 6. تحديد النتيجة بناءً على Threshold
    # يمكنك رفع الرقم لـ 0.7 أو 0.8 لتقليل الخطأ في الصور الحقيقية
    threshold = 0.5 
    is_fake = fake_probability > threshold

    return {
        "is_fake": is_fake,
        "confidence": round(fake_probability, 4) # تقريب لأقرب 4 أرقام عشرية
    }

if __name__ == "__main__":
    # التأكد من وجود رابط الصورة في الـ Arguments
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No URL provided. Usage: python predict_url.py <IMAGE_URL>"}))
        sys.exit(1)

    url = sys.argv[1]
    result = run_inference(url)
    
    # طباعة النتيجة JSON فقط (ليقرأها الباك إند)
    print(json.dumps(result))