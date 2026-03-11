import sys
import json
import torch
import timm
from PIL import Image
import requests
from io import BytesIO
from torchvision import transforms

# Classes (لازم نفس ترتيب التدريب)
classes = [
    'cracks',
    'drains',
    'normal',
    'potholes',
    'Puddles',
    'streetlights',
    'trash'
]

# Departments mapping
departments = {
    'cracks': 'city',
    'potholes': 'city',
    'drains': 'صرف',
    'Puddles': 'صرف',
    'trash': 'نظافة',
    'streetlights': 'إنارة',
    'normal': 'غير محدد'
}

# Load model
model = timm.create_model(
    'convnext_small',
    pretrained=False,
    num_classes=len(classes)
)
model.load_state_dict(torch.load(r'C:\Users\rafeiq reda elsaied\backend\ai\best_road_defect_model.pth', map_location='cpu'))
model.eval()

# Image transform
transform = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(
        mean=[0.485, 0.456, 0.406],
        std=[0.229, 0.224, 0.225]
    )
])

def predict(image_url):
    response = requests.get(image_url)
    img = Image.open(BytesIO(response.content)).convert('RGB')
    img = transform(img).unsqueeze(0)

    with torch.no_grad():
        output = model(img)
        probs = torch.softmax(output, dim=1)[0]
        idx = torch.argmax(probs).item()

    return {
        'type': classes[idx],
        'confidence': float(probs[idx]),
        'department': departments.get(classes[idx], 'غير محدد')
    }

if __name__ == "__main__":
    image_url = sys.argv[1]
    result = predict(image_url)
    print(json.dumps(result))