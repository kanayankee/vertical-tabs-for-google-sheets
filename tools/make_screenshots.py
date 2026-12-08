"""ストア用スクリーンショット (1280x800, アルファなし PNG) を作る。

使い方:
  python3 tools/make_screenshots.py      英語版
    入力: dist/1.png 〜 4.png (Chrome のウィンドウを撮ったもの)
    出力: dist/store-1.png 〜 4.png
  python3 tools/make_screenshots.py ja   日本語版
    入力: dist/ja1.png 〜 ja4.png
    出力: dist/store-ja-1.png 〜 4.png

デザイン: グラデーションの背景に、上に見出し・説明、下に角丸のスクショを
はみ出させて置く。スクショはアドレスバーと右上のアカウント欄を切り落とす。
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1280, 800
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"


def font(candidates, size):
    """候補のうち、この Mac にある最初のフォントを使う"""
    for path in candidates:
        path = os.path.expanduser(path)
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    raise SystemExit(f"フォントが見つかりません: {candidates}")


if LANG == "ja":
    # 源柔ゴシック (無ければヒラギノ丸ゴ)。日本語は英語より字面が大きいので少し小さめ
    BOLD = font(["~/Library/Fonts/GenJyuuGothic-P-Bold.ttf", "/Library/Fonts/GenJyuuGothic-P-Bold.ttf",
                 "/System/Library/Fonts/ヒラギノ丸ゴ ProN W4.ttc"], 42)
    REG = font(["~/Library/Fonts/GenJyuuGothic-P-Regular.ttf", "/Library/Fonts/GenJyuuGothic-P-Regular.ttf",
                "/System/Library/Fonts/ヒラギノ丸ゴ ProN W4.ttc"], 21)
else:
    BOLD = font(["/Library/Fonts/SF-Pro-Display-Bold.otf"], 46)
    REG = font(["/Library/Fonts/SF-Pro-Display-Regular.otf"], 22)

# (見出し, 説明, 切り抜き (left, top, right, bottom) を元画像の割合で, 背景の色 2 つ)
# 元画像は 2048x1280。上 ~3% がアドレスバー、右 ~5% にアカウントとサイドパネル
SHOTS = [
    ("All your sheets, top to bottom",
     "Every sheet in a clean sidebar — no more sideways scrolling.",
     (0.0, 0.035, 0.94, 1.0), ("#0F9D58", "#0B5D3B")),
    ("Drag to reorder",
     "Move sheets up and down with a clear drop indicator.",
     (0.0, 0.035, 0.94, 1.0), ("#1A73E8", "#0B3D91")),
    ("Menu right where you need it",
     "Opens beside the tab, with Move up / Move down.",
     (0.0, 0.035, 0.94, 1.0), ("#7C4DFF", "#3D1A99")),
    ("Resize to fit your sheet names",
     "Drag the edge to any width. It's remembered next time.",
     (0.0, 0.035, 0.94, 1.0), ("#F57C00", "#9A3412")),
]


# 日本語版の見出し・説明 (切り抜きと色は英語版と同じ)
JA_TEXT = [
    ("すべてのシートを、縦に一覧", "左のサイドバーにすっきり並ぶ。もう横スクロールで探さない。"),
    ("ドラッグで並び替え", "上下にドラッグするだけ。移動先は青い線でひと目でわかる。"),
    ("メニューはすぐ隣に", "シートの右に開いて、「上に移動 / 下に移動」で迷わない。"),
    ("幅は自由に調整", "長いシート名も読める幅に。次に開いたときも同じ幅。"),
]
if LANG == "ja":
    SHOTS = [(t, sub, crop, colors) for (t, sub), (_, _, crop, colors) in zip(JA_TEXT, SHOTS)]


def hex2rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def gradient(c1, c2):
    """左上 → 右下の斜めグラデーション"""
    a, b = hex2rgb(c1), hex2rgb(c2)
    g = Image.new("RGB", (W, H))
    px = g.load()
    for y in range(H):
        for x in range(W):
            t = (x / W * 0.6 + y / H * 0.4)
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
    return g


def rounded(im, r):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width, im.height + r], radius=r, fill=255)
    return mask


def make(i, title, sub, crop, colors):
    src = Image.open(f"dist/ja{i}.png" if LANG == "ja" else f"dist/{i}.png").convert("RGB")
    sw, sh = src.size
    shot = src.crop((int(crop[0] * sw), int(crop[1] * sh), int(crop[2] * sw), int(crop[3] * sh)))

    canvas = gradient(*colors)
    d = ImageDraw.Draw(canvas)

    # 見出しと説明 (中央ぞろえ)
    tw = d.textlength(title, font=BOLD)
    d.text(((W - tw) / 2, 52), title, font=BOLD, fill="white")
    sw2 = d.textlength(sub, font=REG)
    d.text(((W - sw2) / 2, 118), sub, font=REG, fill=(255, 255, 255, 220))

    # スクショ: 幅 1120 に縮め、下は画面の外へはみ出させる
    tw_ = 1120
    shot = shot.resize((tw_, round(shot.height * tw_ / shot.width)), Image.LANCZOS)
    x, y = (W - tw_) // 2, 178
    r = 18

    # 影
    shadow = Image.new("L", canvas.size, 0)
    ImageDraw.Draw(shadow).rounded_rectangle([x, y + 10, x + tw_, H + 40], radius=r, fill=110)
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    canvas.paste(Image.new("RGB", canvas.size, (0, 0, 0)), (0, 0), shadow)

    canvas.paste(shot, (x, y), rounded(shot, r))
    out = f"dist/store-ja-{i}.png" if LANG == "ja" else f"dist/store-{i}.png"
    canvas.save(out)  # RGB なのでアルファなし
    print(out, canvas.size, canvas.mode)


for n, s in enumerate(SHOTS, 1):
    make(n, *s)
