#!/usr/bin/env python3
"""تخصيص مشروع أندرويد المولّد من Capacitor: الاسم والأيقونة وشاشة البدء والألوان.

يعمل بعد `npx cap add android` داخل سير عمل GitHub Actions.
يستعمل أيقونة المتجر الحالية public/assets/icon-512.png بألوان الزيتوني والبيج.
"""
import os
import re
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, "android", "app", "src", "main", "res")
ICON = os.path.join(ROOT, "public", "assets", "icon-512.png")
APP_NAME = "سجل الديون"
OLIVE = "#4a5a37"
BEIGE = "#e9e0d1"

if not os.path.isdir(RES):
    sys.exit(f"res dir not found: {RES}")

icon = Image.open(ICON).convert("RGBA")

# 1) اسم التطبيق
strings = os.path.join(RES, "values", "strings.xml")
text = open(strings, encoding="utf-8").read()
text = re.sub(
    r'(<string name="app_name">)[^<]*(</string>)',
    rf"\g<1>{APP_NAME}\g<2>",
    text,
)
text = re.sub(
    r'(<string name="title_activity_main">)[^<]*(</string>)',
    rf"\g<1>{APP_NAME}\g<2>",
    text,
)
open(strings, "w", encoding="utf-8").write(text)

# 2) خلفية الأيقونة التكيفية بلون البيج
bg = os.path.join(RES, "values", "ic_launcher_background.xml")
if os.path.exists(bg):
    t = open(bg, encoding="utf-8").read()
    t = re.sub(r"#[0-9A-Fa-f]{6,8}", BEIGE, t)
    open(bg, "w", encoding="utf-8").write(t)

# 3) الأيقونات بكل الكثافات
LAUNCHER = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
FOREGROUND = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
for density, size in LAUNCHER.items():
    folder = os.path.join(RES, f"mipmap-{density}")
    if not os.path.isdir(folder):
        continue
    resized = icon.resize((size, size), Image.LANCZOS)
    for name in ("ic_launcher.png", "ic_launcher_round.png"):
        path = os.path.join(folder, name)
        if os.path.exists(path):
            resized.save(path)
    fg_size = FOREGROUND[density]
    fg_path = os.path.join(folder, "ic_launcher_foreground.png")
    if os.path.exists(fg_path):
        # الأيقونة التكيفية تقص الحواف، فتصغّر الرسمة داخل مساحة شفافة
        canvas = Image.new("RGBA", (fg_size, fg_size), (0, 0, 0, 0))
        inner = int(fg_size * 0.72)
        canvas.alpha_composite(
            icon.resize((inner, inner), Image.LANCZOS),
            ((fg_size - inner) // 2, (fg_size - inner) // 2),
        )
        canvas.save(fg_path)

# 4) شاشة بدء هادية: خلفية بيج والأيقونة في المنتصف
for folder in sorted(os.listdir(RES)):
    splash = os.path.join(RES, folder, "splash.png")
    if not folder.startswith("drawable") or not os.path.exists(splash):
        continue
    with Image.open(splash) as old:
        w, h = old.size
    canvas = Image.new("RGBA", (w, h), BEIGE)
    side = int(min(w, h) * 0.42)
    canvas.alpha_composite(
        icon.resize((side, side), Image.LANCZOS),
        ((w - side) // 2, (h - side) // 2),
    )
    canvas.convert("RGB").save(splash)

# 5) ألوان شريطي الحالة والتنقل في السمة
styles = os.path.join(RES, "values", "styles.xml")
if os.path.exists(styles):
    t = open(styles, encoding="utf-8").read()
    items = (
        f'\n        <item name="android:statusBarColor">{OLIVE}</item>'
        f'\n        <item name="android:navigationBarColor">{BEIGE}</item>'
        '\n        <item name="android:windowLightStatusBar">false</item>'
        '\n        <item name="android:windowLightNavigationBar">true</item>'
    )
    if "android:statusBarColor" not in t:
        t = t.replace(
            '<style name="AppTheme.NoActionBar" parent="Theme.SplashScreen">',
            '<style name="AppTheme.NoActionBar" parent="Theme.SplashScreen">' + items,
            1,
        )
        open(styles, "w", encoding="utf-8").write(t)

print("android customized:", APP_NAME)
