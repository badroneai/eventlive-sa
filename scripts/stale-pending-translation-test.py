"""Offline worker integration: prove guarded stale rows never call Argos."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().with_name("auto_translate_pending.py")


class TestStalePending(unittest.TestCase):
    def run_stub(self, rows, catalog):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for folder in ("reports", "data", "argostranslate", "workspaces/_auto-translate"):
                (root / folder).mkdir(parents=True)
            (root / "reports/content-translation-pending.json").write_text(json.dumps({"pending": rows}))
            (root / "data/events_catalog.json").write_text(json.dumps({"events": catalog}))
            for name in ("__init__", "package"):
                (root / f"argostranslate/{name}.py").touch()
            (root / "argostranslate/translate.py").write_text("""
from pathlib import Path
class Language:
    def __init__(self, code):
        self.code = code
    def get_translation(self, target):
        return self
    def translate(self, text):
        with Path('calls').open('a') as log:
            log.write(text + '\\n')
        return 'This is a sentence translated by a local stub.'
def get_installed_languages():
    return [Language('ar'), Language('en')]
""")
            out = root / "workspaces/_auto-translate/chunk-01.out.json"
            out.write_text('{"old":"obsolete output"}')
            proc = subprocess.run(
                [os.sys.executable, str(SCRIPT)], cwd=root,
                env={**os.environ, "PYTHONPATH": str(root)}, check=True, capture_output=True, text=True
            )
            return (
                proc.stdout, (root / "calls").read_text().splitlines() if (root / "calls").exists() else [],
                json.loads(out.read_text()) if out.exists() else {},
            )

    def test_stale_labels_dates_title_and_names_no_calls(self):
        ar = ["رابط المصدر", "الموعد", "النافذة الزمنية", "الفعالية", "مبادرة عين الظبي",
              "أبو شجرة للثقافة", "بيت آل ورد", "المكان: دار الأوبرا للاختبار", "٧ يناير ٢٠٢٧ في ٠٧:٠٠ م إلى ٥ فبراير ٢٠٢٧ في ٠٨:٣٠ م"]
        en = ["Source link: https://example.test", "Event: A special title",
              "7 January 2027 at 19:00 to 5 February 2027 at 20:30", "A special title"]
        rows = [
            {"key": str(i), "source": text, "source_lang": lang, "target_lang": "ar" if lang == "en" else "en"}
            for i, (lang, text) in enumerate([("ar", t) for t in ar] + [("en", t) for t in en])
        ]
        catalog = [{"title": "مبادرة عين الظبي"}, {"title": "A special title"}]
        stdout, calls, out = self.run_stub(rows, catalog)
        self.assertIn("guarded=13", stdout)
        self.assertEqual(calls, [])
        self.assertEqual(out, {})
        control = "يوضح البرنامج آلية تقديم طلب الموافقة عبر الصفحة قبل زيارة الموقع."
        rows.append({"key": "control", "source": control, "source_lang": "ar", "target_lang": "en"})
        stdout, calls, out = self.run_stub(rows, catalog)
        self.assertIn("guarded=13", stdout)
        self.assertEqual(calls, [control])
        self.assertEqual(set(out), {"control"})


if __name__ == "__main__":
    unittest.main()
