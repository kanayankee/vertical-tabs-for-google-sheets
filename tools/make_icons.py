"""アイコン (icons/icon{16,48,128}.png) を生成する。

デザイン: 角丸の緑の四角に、
  - 左: 縦に積んだシートタブ (色の丸 + 名前の線)。一番上が選択中
  - 右: スプレッドシートのグリッド
大きく描いてから縮小し、輪郭をなめらかにする。
"""
from PIL import Image, ImageDraw

S = 1024  # 下書きの大きさ
GREEN = (30, 142, 62)
WHITE = (255, 255, 255)
PANEL = (232, 245, 236)
LINE = (150, 190, 160)
DOTS = [(234, 67, 53), (251, 188, 4), (66, 133, 244), (255, 255, 255, 0)]


def draw(size_hint):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    m = 40
    d.rounded_rectangle([m, m, S - m, S - m], radius=170, fill=GREEN)

    # 白いシート (中身の領域)
    x0, y0, x1, y1 = 105, 105, S - 105, S - 105  # 緑の縁は細めに
    d.rounded_rectangle([x0, y0, x1, y1], radius=60, fill=WHITE)

    # 左: タブのサイドバー
    sw = 300
    d.rounded_rectangle([x0, y0, x0 + sw, y1], radius=60, fill=PANEL)
    d.rectangle([x0 + sw - 60, y0, x0 + sw, y1], fill=PANEL)
    d.line([x0 + sw, y0, x0 + sw, y1], fill=LINE, width=10)

    rows = 4 if size_hint > 16 else 3
    rh = (y1 - y0 - 60) / rows
    for i in range(rows):
        top = y0 + 30 + i * rh
        cy = top + rh / 2
        if i == 0:  # 選択中のタブ
            d.rounded_rectangle([x0 + 18, top + 12, x0 + sw - 18, top + rh - 12], radius=30, fill=(200, 230, 208))
        r = 30
        col = DOTS[i % len(DOTS)]
        if len(col) == 3:
            d.ellipse([x0 + 45, cy - r, x0 + 45 + 2 * r, cy + r], fill=col)
        d.rounded_rectangle([x0 + 125, cy - 16, x0 + sw - 45, cy + 16], radius=16, fill=GREEN if i == 0 else LINE)

    # 右: グリッド
    gx0 = x0 + sw
    cols, grows = 2, 4
    for c in range(1, cols):
        x = gx0 + (x1 - gx0) * c / cols
        d.line([x, y0, x, y1], fill=LINE, width=10)
    for r_ in range(1, grows):
        y = y0 + (y1 - y0) * r_ / grows
        d.line([gx0, y, x1, y], fill=LINE, width=10)
    return img


def draw_small():
    """16px 用の簡略版。細部は潰れるので、緑の枠・左の帯・色の丸 2 つ・グリッド線 1 本だけ"""
    n = 16
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, 15, 15], radius=3, fill=GREEN)
    d.rectangle([2, 2, 13, 13], fill=WHITE)
    d.rectangle([2, 2, 6, 13], fill=PANEL)       # 左のサイドバー
    d.line([7, 2, 7, 13], fill=GREEN)             # サイドバーの境界
    d.rectangle([3, 3, 5, 5], fill=DOTS[0])       # 色の丸 (小さいので四角)
    d.rectangle([3, 7, 5, 9], fill=DOTS[1])
    d.rectangle([3, 11, 5, 12], fill=DOTS[2])
    d.line([8, 7, 13, 7], fill=LINE)              # グリッドの横線
    d.line([10, 2, 10, 13], fill=LINE)            # グリッドの縦線
    return img


draw_small().save("icons/icon16.png")
for size in (48, 128):
    draw(size).resize((size, size), Image.LANCZOS).save(f"icons/icon{size}.png")
draw(128).resize((512, 512), Image.LANCZOS).save("icons/preview512.png")
print("ok")
