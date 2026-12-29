import hashlib
import sys

from pathlib import Path

ENGINE = (
    Path(__file__).resolve().parents[1]
    / "ai-engine"
)

sys.path.insert(0, str(ENGINE))

from ai_engine.repository.scanner import RepositoryScanner
from ai_engine.repository.reader import SourceReader


MAX_FILES = 256
MAX_SOURCE_BYTES = 8 * 1024 * 1024


def validate_repository(path):

    selected = Path(path).expanduser().absolute()

    if selected.is_symlink():
        raise ValueError(
            "Symbolic-link repositories are prohibited."
        )

    root = selected.resolve(strict=True)

    if not root.is_dir():
        raise ValueError(
            "Select a valid project directory."
        )

    if root != selected:
        raise ValueError(
            "Use the canonical repository path."
        )

    home = Path.home().resolve()

    protected = {
        Path("/"),
        Path("/home"),
        Path("/tmp"),
        Path("/mnt"),
        Path("/usr"),
        Path("/etc"),
        Path("/var"),
        Path("/opt"),
        Path("/root"),
        Path("/run"),
        Path("/srv"),
    }

    if root in protected or home.is_relative_to(root):
        raise ValueError(
            "Select a specific project, not a system directory."
        )

    parts = root.parts

    if len(parts) >= 3 and parts[1] == "mnt":

        if len(parts) <= 3:
            raise ValueError(
                "Select a project, not an entire drive."
            )

        if parts[3].lower() == "users" and len(parts) <= 5:
            raise ValueError(
                "Select a project, not a user profile."
            )

    return root


def import_local_repository(source, destination):

    root = validate_repository(source)

    target_root = Path(destination)

    if target_root.is_symlink():
        raise ValueError(
            "Invalid snapshot destination."
        )

    target_root = target_root.resolve(strict=True)

    if (
        not target_root.is_dir()
        or any(target_root.iterdir())
    ):
        raise ValueError(
            "Snapshot destination must be an empty directory."
        )

    if (
        target_root.is_relative_to(root)
        or root.is_relative_to(target_root)
    ):
        raise ValueError(
            "Source and snapshot must be separate."
        )

    scanner = RepositoryScanner(
        max_files=MAX_FILES,
    )

    inventory = scanner.scan(root)

    if not inventory.files:
        raise ValueError(
            "No supported Python source files found."
        )

    if inventory.total_size_bytes > MAX_SOURCE_BYTES:
        raise ValueError(
            "Repository exceeds the source size limit."
        )

    reader = SourceReader()

    total_bytes = 0

    for file in inventory.files:

        document = reader.read_file(
            root,
            file,
        )

        raw = document.content.encode(
            document.encoding
        )

        if (
            hashlib.sha256(raw).hexdigest()
            != document.sha256
        ):
            raise ValueError(
                "Source fingerprint could not be preserved."
            )

        total_bytes += len(raw)

        if total_bytes > MAX_SOURCE_BYTES:
            raise ValueError(
                "Snapshot exceeds the source size limit."
            )

        target = (
            target_root / document.relative_path
        )

        if not target.resolve().is_relative_to(
            target_root
        ):
            raise ValueError(
                "Source path escapes snapshot."
            )

        target.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        with target.open("xb") as output:
            output.write(raw)

    return {
        "files": len(inventory.files),
        "source_bytes": total_bytes,
        "skipped_entries": inventory.skipped_entries,
    }
