import importlib.util
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import patch
from tempfile import TemporaryDirectory

spec = importlib.util.spec_from_file_location("bridge", Path(__file__).with_name("production-bridge.py"))
bridge = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bridge)


class Handoff(TestCase):
    def test_round_trip_and_unexpected_layout(self):
        for port, _, _, count in bridge.PORTS.values():
            before = f"proxy_pass http://127.0.0.1:{port};\n".encode() * count + b"# shared\n"
            after = bridge.switch(before, port, port+10000, count)
            self.assertEqual(bridge.switch(after, port+10000, port, count), before)
            for data in [b"", before*2, after, before+after]:
                with self.assertRaises(SystemExit):
                    bridge.switch(data, port, port+10000, count)

    def test_invalid_config_restores_original(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "site.conf"
            original = b"proxy_pass http://127.0.0.1:3400;"
            path.write_bytes(original)
            with patch.object(bridge, "workers", return_value={"123"}), \
                 patch.object(bridge.os, "chown", create=True), \
                 patch.object(bridge, "run", side_effect=["", RuntimeError(), "", ""]):
                with self.assertRaises(RuntimeError):
                    bridge.handoff(path, 3400, 13400, 1)
            self.assertEqual(path.read_bytes(), original)


if __name__ == "__main__":
    main()
