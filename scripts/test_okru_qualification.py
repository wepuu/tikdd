import runpy
import subprocess
import unittest
from unittest.mock import patch
from pathlib import Path

tools = runpy.run_path(str(Path(__file__).with_name("okru-qualification.py")))


class Qualification(unittest.TestCase):
    page = "https://ok.ru/video/123"
    missing = b"ERROR: [Odnoklassniki] 123: Unable to extract player; please report this issue"

    @patch("time.sleep")
    @patch("subprocess.run")
    def test_missing_player_recovers_with_one_media_request(self, run, sleep):
        failure = subprocess.CompletedProcess([], 1, b"null", self.missing)
        success = subprocess.CompletedProcess([], 0, b'{"extractor_key":"Odnoklassniki","formats":'
            b'[{"protocol":"https","ext":"mp4","url":"https://video.okcdn.ru/file",'
            b'"http_headers":{"User-Agent":"test"}}]}', b"")
        run.side_effect = [failure, success]
        inspect = tools["inspect"]
        with patch.dict(inspect.__globals__, {"download": unittest.mock.Mock()}) as scope:
            self.assertEqual(inspect(self.page, "out.mp4")["sourceId"], "123")
            scope["download"].assert_called_once()
        sleep.assert_called_once_with(1)
        self.assertEqual(run.call_count, 2)
        self.assertLessEqual(run.call_args_list[1].kwargs["timeout"], run.call_args_list[0].kwargs["timeout"])

    @patch("time.sleep")
    @patch("subprocess.run")
    def test_repeated_player_failure_stops(self, run, sleep):
        run.return_value = subprocess.CompletedProcess([], 1, b"", self.missing)
        self.assertEqual(tools["inspect"](self.page), {"status": "missing-player"})
        self.assertEqual(run.call_count, 2)

    @patch("time.sleep")
    @patch("subprocess.run")
    def test_no_retry_for_denial_or_other_failure(self, run, sleep):
        for message in (b"HTTP Error 429", b"HTTP Error 403", b"private", b"login", b"captcha"):
            run.return_value = subprocess.CompletedProcess([], 1, b"", message + b"\n" + self.missing)
            tools["inspect"](self.page)
        run.return_value = subprocess.CompletedProcess([], 1, b"", b"failed")
        tools["inspect"](self.page)
        self.assertEqual(run.call_count, 6)
        sleep.assert_not_called()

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
