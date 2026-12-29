import os
import tempfile
import unittest

from pathlib import Path

from local_repository import (
    import_local_repository,
    validate_repository,
)


class TestLocalRepository(unittest.TestCase):

    def setUp(self):

        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)

        self.root = Path(self.temp.name)

        self.source = self.root / "project"
        self.destination = self.root / "snapshot"

        self.source.mkdir()
        self.destination.mkdir()

    def test_exact_source_preserved(self):

        original = b"def add(a, b):\r\n    return a + b\r\n"

        (self.source / "maths.py").write_bytes(
            original
        )

        result = import_local_repository(
            self.source,
            self.destination,
        )

        self.assertEqual(result["files"], 1)

        self.assertEqual(
            (self.destination / "maths.py").read_bytes(),
            original,
        )

        self.assertEqual(
            (self.source / "maths.py").read_bytes(),
            original,
        )

    def test_sensitive_files_excluded(self):

        for name in (
            "app.py",
            "secrets.py",
            "credentials.py",
            ".env",
        ):

            (self.source / name).write_text(
                "# sample"
            )

        import_local_repository(
            self.source,
            self.destination,
        )

        self.assertTrue(
            (self.destination / "app.py").exists()
        )

        for name in (
            "secrets.py",
            "credentials.py",
            ".env",
        ):

            self.assertFalse(
                (self.destination / name).exists()
            )

    def test_symlink_not_imported(self):

        (self.source / "app.py").write_text(
            "value = 1"
        )

        external = self.root / "external.py"
        external.write_text("value = 100")

        (self.source / "linked.py").symlink_to(
            external
        )

        import_local_repository(
            self.source,
            self.destination,
        )

        self.assertFalse(
            (self.destination / "linked.py").exists()
        )

    def test_hard_link_rejected(self):

        external = self.root / "external.py"
        external.write_text("value = 10")

        os.link(
            external,
            self.source / "linked.py",
        )

        with self.assertRaises(Exception):

            import_local_repository(
                self.source,
                self.destination,
            )

    def test_empty_repository_rejected(self):

        with self.assertRaises(ValueError):

            import_local_repository(
                self.source,
                self.destination,
            )

    def test_home_directory_rejected(self):

        with self.assertRaises(ValueError):

            validate_repository(Path.home())

    def test_nonempty_snapshot_rejected(self):

        (self.destination / "existing.py").write_text(
            "value = 5"
        )

        with self.assertRaises(ValueError):

            import_local_repository(
                self.source,
                self.destination,
            )


if __name__ == "__main__":
    unittest.main()
