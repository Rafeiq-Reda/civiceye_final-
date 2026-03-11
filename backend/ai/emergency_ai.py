import sys
import json
import requests
from io import BytesIO
from ultralytics import YOLO
from PIL import Image


# Load YOLO model
model = YOLO(r'C:\Users\rafeiq reda elsaied\backend\ai\best.pt')

# Departments mapping
departments = {
    'fire': 'إطفاء',
    'smoke': 'إطفاء'
}

def predict(image_url):
    response = requests.get(image_url)
    img = Image.open(BytesIO(response.content)).convert('RGB')

    results = model(img)[0]

    if results.boxes is not None and len(results.boxes) > 0:
        cls_id = int(results.boxes.cls[0])
        conf = float(results.boxes.conf[0])
        label = results.names[cls_id]

        return {
            'type': label,
            'confidence': conf,
            'department': departments.get(label.lower(), 'غير محدد')
        }

    return {
        'type': 'no_fire',
        'confidence': 0.0,
        'department': 'غير محدد'
    }

if __name__ == "__main__":
    image_url = sys.argv[1]
    result = predict(image_url)
    print(json.dumps(result))