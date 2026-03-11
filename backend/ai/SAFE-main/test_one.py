import torch
import torch.nn.functional as F
from PIL import Image
from torchvision import transforms
from models.resnet import resnet50 

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = resnet50(num_classes=2) 
checkpoint = torch.load('./checkpoint/checkpoint-best.pth', map_location=device)
model.load_state_dict(checkpoint['model'] if 'model' in checkpoint else checkpoint)
model.to(device).eval()

def test_with_confidence(img_path):
    transform = transforms.Compose([
        transforms.Resize((256, 256)),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])
    
    img = Image.open(img_path).convert('RGB')
    img_tensor = transform(img).unsqueeze(0).to(device)
    
    with torch.no_grad():
        output = model(img_tensor)
        # تحويل الأرقام لنسب مئوية
        probabilities = F.softmax(output, dim=1)
        confidence, prediction = torch.max(probabilities, 1)
    
    label = "AI Fake" if prediction.item() == 1 else "Real"
    score = confidence.item() * 100
    return label, score

# جربي الصور اللي غلط فيها هنا
img_name = "test.png" 
result, chance = test_with_confidence(img_name)
print(f"النتيجة: {result} (درجة التأكد: {chance:.2f}%)")