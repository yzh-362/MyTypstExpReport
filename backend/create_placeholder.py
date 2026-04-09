"""Create a simple placeholder image for the template."""
from PIL import Image, ImageDraw
import os

# Create a simple placeholder image
img = Image.new('RGB', (400, 300), color='lightgray')
draw = ImageDraw.Draw(img)
draw.text((150, 140), "Placeholder", fill='darkgray')

# Save to the typst-img directory
output_dir = os.path.join(os.path.dirname(__file__), '..', 'public', 'typst-img')
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, '1773923994505.png')
img.save(output_path)
print(f"Created placeholder image: {output_path}")
