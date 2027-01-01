import runpy
import unittest
from unittest.mock import patch
from pathlib import Path

tools = runpy.run_path(str(Path(__file__).with_name("okru-qualification.py")))


class Qualification(unittest.TestCase):
    def test_safe_failure_stage(self):
        classify = tools["failure_stage"]
        self.assertEqual(classify(tools["MediaStatusError"](429)), "http_429")
        self.assertEqual(classify(TimeoutError()), "timeout")
        self.assertEqual(classify(ValueError("Incomplete MP4")), "body")
        self.assertEqual(classify(ValueError("https://example.invalid/secret")), "invalid")

    def test_alternate_only_before_request(self):
        fetch = tools["fetch_pinned"]
        args = (None, None, None, None, ["address1", "address2"])
        with patch.dict(fetch.__globals__, {"fetch_one": unittest.mock.Mock(
                side_effect=[tools["ConnectionUnavailable"](), "ok"])}):
            self.assertEqual(fetch(*args), "ok")
            self.assertEqual([call.args[-1] for call in fetch.__globals__["fetch_one"].call_args_list],
                             ["address1", "address2"])
        for error in (tools["MediaStatusError"](403), TimeoutError(), ValueError("Incomplete MP4")):
            with patch.dict(fetch.__globals__, {"fetch_one": unittest.mock.Mock(side_effect=error)}):
                with self.assertRaises(type(error)):
                    fetch(*args)
                fetch.__globals__["fetch_one"].assert_called_once()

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
