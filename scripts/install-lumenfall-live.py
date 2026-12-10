#!/usr/bin/env python3
"""Install the approved Lumenfall dist archive into a local AJNLIQ128 checkout."""
import argparse
import hashlib
import shutil
import tarfile
import tempfile
from pathlib import Path, PurePosixPath

MAX_BYTES = 300 * 1024 * 1024
MAX_FILES = 3000
ASSETS = {".html", ".css", ".js", ".mjs", ".json", ".png", ".jpg", ".jpeg",
          ".webp", ".svg", ".gif", ".mp3", ".ogg", ".wav", ".mp4", ".webm",
          ".woff2", ".woff", ".ico", ".avif", ".wasm"}

def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("archive", type=Path)
    cli.add_argument("--sha256", required=True, help="approved SHA-256 taken from the release manifest")
    cli.add_argument("--check", action="store_true", help="validate without installing")
    cli.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    args = cli.parse_args()
    root = args.root.resolve(strict=True)
    if not (root / "app/joziel/lumenfall/en-vivo/page.tsx").is_file():
        cli.error("root is not the AJNLIQ128 checkout with this integration")
    public = root / "public"
    target = public / "lumenfall-live"
    if public.is_symlink() or target.is_symlink():
        cli.error("the installation directory cannot be a symlink")
    if target.exists() and not args.check:
        cli.error("target already exists; back it up or use a clean checkout")
    with args.archive.open("rb") as source:
        if hashlib.file_digest(source, "sha256").hexdigest() != args.sha256.lower():
            cli.error("archive does not match the approved SHA-256")
        source.seek(0)
        with tarfile.open(fileobj=source, mode="r:gz") as archive:
            accepted, seen, total = [], set(), 0
            for index, entry in enumerate(archive):
                path = PurePosixPath(entry.name)
                if (index >= MAX_FILES or not path.parts or path.parts[0] != "dist"
                    or ".." in path.parts or "\\" in entry.name
                    or not (entry.isdir() or entry.isfile())):
                    cli.error("invalid path, file type or too many entries")
                relative = PurePosixPath(*path.parts[1:])
                if entry.isdir() or any(part.startswith(".") for part in relative.parts):
                    continue
                if relative.suffix.lower() not in ASSETS:
                    continue
                if relative in seen or entry.size < 0:
                    cli.error("duplicate or invalid asset")
                seen.add(relative)
                total += entry.size
                if total > MAX_BYTES:
                    cli.error("archive exceeds the unpacked asset budget")
                accepted.append((entry, relative))
            if PurePosixPath("comentario.html") not in seen:
                cli.error("missing dist/comentario.html")
            print(f"Verified {len(accepted)} assets ({total:,} bytes).")
            if args.check:
                return
            public.mkdir(exist_ok=True)
            with tempfile.TemporaryDirectory(prefix=".lumenfall-", dir=public) as temp:
                stage = Path(temp) / "staged"
                stage.mkdir()
                for entry, relative in accepted:
                    output = stage.joinpath(*relative.parts)
                    output.parent.mkdir(exist_ok=True, parents=True)
                    with archive.extractfile(entry) as stream, output.open("xb") as out:
                        shutil.copyfileobj(stream, out)
                stage.rename(target)
    print("Installed public/lumenfall-live. No deployment or settings changed.")

if __name__ == "__main__":
    main()
