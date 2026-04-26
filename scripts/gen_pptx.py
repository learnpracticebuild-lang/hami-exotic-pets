"""
Generate 10-slide PPT backup of 哈蜜的异宠馆探险记.
Each slide = bg color + big title + key photo + caption + Garry mascot.
"""
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.enum.shapes import MSO_SHAPE
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

ROOT = Path(__file__).resolve().parent.parent

# 16:9 widescreen (16x9 inches, but pptx default is 13.33x7.5)
prs = Presentation()
prs.slide_width = Inches(13.33)
prs.slide_height = Inches(7.5)
SW, SH = prs.slide_width, prs.slide_height

# Color theme tokens (matching style.css)
THEME = {
    "orange": (255, 140, 66),
    "cyan":   (78, 205, 196),
    "yellow": (255, 217, 61),
    "pink":   (255, 107, 157),
    "navy":   (45, 48, 71),
    "mint":   (149, 225, 211),
    "sky":    (110, 197, 233),
    "bite":   (255, 94, 91),
}

GARRY = ROOT / "images" / "garry.png"

# Slide content matching index.html
SLIDES = [
    dict(theme="cyan", title="嗨！我是哈蜜", subtitle="今天给大家讲一个关于蛇蛇的故事～",
         photo=None, narration="嗨！我是哈蜜！今天，我要给大家讲一个，我和蛇蛇的小故事～"),
    dict(theme="orange", title="我为啥喜欢蛇蛇？", subtitle="都怪 Garry 太帅啦！",
         photo=None, narration="你们知道我为什么这么喜欢蛇蛇吗？都怪Garry，太帅啦！"),
    dict(theme="yellow", title="玉米蛇", subtitle="花纹像玉米一样～软软的，不咬人",
         photo="photos/IMG_0673.jpg", narration="这是玉米蛇！花纹像一颗颗玉米。"),
    dict(theme="mint", title="加州王蛇", subtitle="悄悄告诉你 — 它会吃别的蛇蛇！",
         photo="photos/IMG_0712.jpg", narration="王蛇王蛇，会吃别的蛇蛇哦！"),
    dict(theme="orange", title="鬃狮蜥 翻肚皮小能手", subtitle="它喜欢翻过来晒太阳",
         photo="photos/IMG_0698.jpg", narration="鬃狮蜥宝宝最喜欢翻肚皮晒太阳啦！"),
    dict(theme="mint", title="守宫", subtitle="软软的小手，会粘在我手心",
         photo="photos/IMG_0719.jpg", narration="守宫的小脚像吸盘，粘在我手心。"),
    dict(theme="sky", title="蓝舌石龙子", subtitle="真的有蓝舌头！吓走坏蛋",
         photo="photos/IMG_0683.jpg", narration="蓝舌石龙子有蓝色的舌头，能吓跑坏蛋！"),
    dict(theme="bite", title="啊！我被咬了一口！", subtitle="① 摸过别的蛇 ② 手上有蛇味 ③ 王蛇以为有好吃的来啦！",
         photo="photos/IMG_0723.jpg", narration="我被咬了一口！原来是手上有蛇味，王蛇以为有好吃的。"),
    dict(theme="pink", title="猜猜这是谁？", subtitle="A. 玉米蛇 ｜ B. 鬃狮蜥 ｜ C. 守宫 ｜ D. 蓝舌石龙子",
         photo="photos/IMG_0696.jpg", narration="猜猜这是哪一只小动物？"),
    dict(theme="navy", title="人生充满意外", subtitle="一切皆有可能！",
         photo=None, narration="人生充满意外，一切皆有可能！谢谢大家！"),
]


def add_solid_bg(slide, rgb):
    bg = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, SW, SH)
    bg.line.fill.background()
    bg.fill.solid()
    bg.fill.fore_color.rgb = RGBColor(*rgb)
    bg.shadow.inherit = False
    return bg


def add_text(slide, text, left, top, width, height, font_size_pt, color_rgb, bold=True, align=PP_ALIGN.CENTER):
    tx = slide.shapes.add_textbox(left, top, width, height)
    tf = tx.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(font_size_pt)
    run.font.bold = bold
    run.font.color.rgb = RGBColor(*color_rgb)
    run.font.name = '思源黑体' if False else 'PingFang SC'
    return tx


def main():
    blank_layout = prs.slide_layouts[6]
    for idx, s in enumerate(SLIDES, 1):
        slide = prs.slides.add_slide(blank_layout)
        rgb = THEME[s["theme"]]
        add_solid_bg(slide, rgb)

        # Text color: navy on light bg, cream on dark bg
        is_dark = s["theme"] == "navy"
        text_color = (255, 248, 231) if is_dark else (45, 48, 71)

        # Title (top center, big)
        add_text(slide, s["title"], Inches(1), Inches(0.5), Inches(11.33), Inches(1.5),
                 font_size_pt=54, color_rgb=text_color)

        # Photo (center)
        if s["photo"]:
            photo_path = ROOT / s["photo"]
            if photo_path.exists():
                # Center photo, max ~3.5" tall
                photo_h = Inches(4)
                photo_w = Inches(3.5)
                left = Inches(13.33 / 2) - photo_w / 2
                top = Inches(2.2)
                pic = slide.shapes.add_picture(str(photo_path), left, top, height=photo_h)

        # Subtitle (bottom)
        sub_y = Inches(6.4) if s["photo"] else Inches(4)
        sub_size = 24 if s["photo"] else 36
        add_text(slide, s["subtitle"], Inches(1), sub_y, Inches(11.33), Inches(0.8),
                 font_size_pt=sub_size, color_rgb=text_color, bold=False)

        # Garry mascot (bottom right)
        if GARRY.exists():
            slide.shapes.add_picture(str(GARRY),
                                     Inches(11), Inches(5.8),
                                     width=Inches(2.2))

        # Speaker notes = narration
        slide.notes_slide.notes_text_frame.text = s["narration"]

    out = ROOT / "哈蜜异宠分享.pptx"
    prs.save(out)
    print(f"Saved {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
