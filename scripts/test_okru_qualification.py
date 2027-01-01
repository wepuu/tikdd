import runpy
import unittest
from pathlib import Path

tools = runpy.run_path(str(Path(__file__).with_name("okru-qualification.py")))


class Qualification(unittest.TestCase):
    def test_distinct_pages(self):
        urls = ["https://ok.ru/video/1", "https://ok.ru/video/2"]
        self.assertEqual(tools["samples"](urls), urls)
        for invalid in [urls[:1], urls[:1]*2, [urls[0], "https://ok.ru.evil.test/video/2"]]:
            with self.assertRaises(ValueError):
                tools["samples"](invalid)

    def test_media_boundary(self):
        self.assertEqual(tools["media_target"]("https://video.okcdn.ru/file").hostname, "video.okcdn.ru")
        for host in ["okcdn.ru", "x.okcdn.ru.attacker.org", "u@x.okcdn.ru", "x.okcdn.ru:8443", "127.0.0.1"]:
            with self.assertRaises(ValueError):
                tools["media_target"]("https://"+host+"/file")
