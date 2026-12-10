"""ストアのプロモーション タイルを作る (アルファなし PNG)。

使い方: python3 tools/make_promo.py
  出力: dist/promo-small-440x280.png   (プロモーション タイル 小)
        dist/promo-marquee-1400x560.png (マーキー プロモーション タイル)
マーキーには dist/1.png (英語版スクショ 1 枚目) の左上を使う。
"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont

GREEN1, GREEN2 = (15, 157, 88), (11, 93, 59)
BOLD = "/Library/Fonts/SF-Pro-Display-Bold.otf"
REG = "/Library/Fonts/SF-Pro-Display-Regular.otf"


def gradient(w, h):
    g = Image.new("RGB", (w, h))
    px = g.load()
    for y in range(h):
        for x in range(w):
            t = x / w * 0.6 + y / h * 0.4
            px[x, y] = tuple(round(GREEN1[i] + (GREEN2[i] - GREEN1[i]) * t) for i in range(3))
    return g


def icon(size):
    return Image.open("icons/icon128.png").convert("RGBA").resize((size, size), Image.LANCZOS)


def shadowed_paste(canvas, im, xy, radius, blur=20, alpha=110):
    """角丸 + 影つきで貼る"""
    x, y = xy
    sh = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(sh).rounded_rectangle([x, y + 8, x + im.width, y + im.height + 8], radius=radius, fill=alpha)
    canvas.paste((0, 0, 0), (0, 0), sh.filter(ImageFilter.GaussianBlur(blur)))
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width, im.height], radius=radius, fill=255)
    canvas.paste(im.convert("RGB"), (x, y), mask)


# ---- 小 (440x280): 左にアイコンと名前、右にサイドバー部分のスクショ ----
W, H = 440, 280
c = gradient(W, H)
d = ImageDraw.Draw(c)
ic = icon(52)
c.paste(ic, (24, 52), ic)
d.text((24, 120), "Vertical\nTabs", font=ImageFont.truetype(BOLD, 34), fill="white", spacing=0)
d.text((24, 206), "for Google Sheets", font=ImageFont.truetype(REG, 15), fill=(220, 240, 228))

# スクショ 1 枚目の、サイドバーと表の左端あたり (色の丸が並ぶところ) を拡大して右半分に。
# 右と下ははみ出させる
src = Image.open("dist/1.png").convert("RGB")
part = src.crop((0, 380, 700, 1150))  # 元画像 2048x1280 の左側 (ダッシュボード〜)
part = part.resize((270, round(part.height * 270 / part.width)), Image.LANCZOS)
shadowed_paste(c, part, (205, 40), radius=10, blur=12)
c.save("dist/promo-small-440x280.png")

# ---- マーキー (1400x560): 左に文字、右にスクショ ----
W, H = 1400, 560
c = gradient(W, H)
d = ImageDraw.Draw(c)
ic = icon(88)
c.paste(ic, (96, 112), ic)
d.text((96, 228), "Vertical Tabs", font=ImageFont.truetype(BOLD, 64), fill="white")
d.text((96, 302), "for Google Sheets", font=ImageFont.truetype(REG, 34), fill="white")
d.text((96, 384), "All your sheets in a resizable sidebar.\nDrag to reorder. See colors at a glance.",
       font=ImageFont.truetype(REG, 22), fill=(220, 240, 228), spacing=10)

# スクショ 1 枚目の左上 (サイドバーと表の一部)。アドレスバーと右上のアカウントは入れない
src = Image.open("dist/1.png").convert("RGB")
shot = src.crop((0, 45, 1500, 1280)).resize((760, round(1235 * 760 / 1500)), Image.LANCZOS)
shadowed_paste(c, shot, (590, 70), radius=16)
c.save("dist/promo-marquee-1400x560.png")
print("ok")
