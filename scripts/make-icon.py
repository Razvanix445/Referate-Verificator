# Generează build/icon.ico: foaie cu „A1” pe fundal de planșă tehnică.
from PIL import Image, ImageDraw, ImageFont

S = 1024
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle((32, 32, S - 32, S - 32), radius=140, fill='#171e27')
for x in range(128, S - 64, 128):
    d.line((x, 40, x, S - 40), fill='#26323f', width=6)
    d.line((40, x, S - 40, x), fill='#26323f', width=6)
d.rectangle((150, 230, S - 150, S - 230), outline='#35b6e6', width=36, fill='#171e27')
font = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf', 420)
d.text((S / 2, S / 2), 'A1', font=font, fill='#35b6e6', anchor='mm')
img.save('build/icon.ico', sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
img.resize((256, 256)).save('build/icon.png')
