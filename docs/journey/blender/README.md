# مسجد التحفيظ — Blender

مجسّم مسجد التحفيظ لرحلة مصحفي، مبني بالكامل بسكربت Python داخل Blender (الإصدار 5.3)، فيُعاد توليده وتعديله بدقة.

- `mosque.py`: المسجد (القبة المضلّعة، المئذنة، الإيوان، الرواق، الأروقة، النافورة، النخيل، الكثبان) والمواد والإضاءة واللقطات.
- `girih.py` / `girih.png`: زخرفة النجمة الثمانية (طريقة Hankin) المستعملة في الأفاريز والمشربيات.

التشغيل بلا واجهة (يكفي `pip install bpy pillow`):

```
python mosque.py --shot hero --res 1080x1350 --samples 128 --out hero.png
python mosque.py --shot hero --mood dusk --out dusk.png
python mosque.py --shot orbit --turntable 200 --res 720x900 --samples 40 --out frames/f_
python mosque.py --glb mosque.glb      # تصدير glTF للتطبيق
```

اللقطات: `hero`، `gate`، `aerial`، `front`، `orbit`. الأجواء: `day`، `dusk`.
الألوان: رمل، ذهب فاتح، أسود تيتانيوم.
