#!/usr/bin/env python3
"""
Download Typst packages for local serving.
This allows the browser-based compiler to load packages from the backend.
"""

import os
import urllib.request
import tarfile
import shutil
from pathlib import Path

# Packages to download
PACKAGES = [
    ("cetz", "0.3.2"),
    ("cetz-plot", "0.1.1"),
]

BASE_URL = "https://packages.typst.org/preview"
PROJECT_DIR = Path(__file__).parent
PACKAGES_DIR = PROJECT_DIR / "typst_packages" / "preview"


def download_package(name: str, version: str):
    """Download and extract a package from Typst Universe."""
    package_dir = PACKAGES_DIR / name / version

    if package_dir.exists() and any(package_dir.iterdir()):
        print(f"Package {name}@{version} already exists, skipping...")
        return

    print(f"Downloading {name}@{version}...")

    # Download URL
    url = f"{BASE_URL}/{name}-{version}.tar.gz"

    # Create temp directory
    temp_dir = PROJECT_DIR / "temp_package"
    temp_dir.mkdir(parents=True, exist_ok=True)

    tar_path = temp_dir / f"{name}-{version}.tar.gz"

    try:
        # Download
        urllib.request.urlretrieve(url, tar_path)
        print(f"  Downloaded to {tar_path}")

        # Create extraction directory
        extract_dir = temp_dir / "extracted"
        extract_dir.mkdir(parents=True, exist_ok=True)

        # Extract
        with tarfile.open(tar_path, "r:gz") as tar:
            tar.extractall(extract_dir)

        # Check what was extracted
        extracted_items = list(extract_dir.iterdir())
        print(f"  Extracted items: {[item.name for item in extracted_items]}")

        # Move to packages directory
        if package_dir.exists():
            shutil.rmtree(package_dir)
        package_dir.mkdir(parents=True, exist_ok=True)

        # Move all extracted content to package directory
        for item in extracted_items:
            dest = package_dir / item.name
            if dest.exists():
                if dest.is_dir():
                    shutil.rmtree(dest)
                else:
                    dest.unlink()
            shutil.move(str(item), str(dest))

        print(f"  Installed to {package_dir}")

    except Exception as e:
        print(f"  Error downloading {name}@{version}: {e}")
        import traceback
        traceback.print_exc()

    finally:
        # Cleanup
        if temp_dir.exists():
            shutil.rmtree(temp_dir)


def main():
    """Download all packages."""
    print("Downloading Typst packages...")
    print(f"Packages will be installed to: {PACKAGES_DIR}")
    print()

    PACKAGES_DIR.mkdir(parents=True, exist_ok=True)

    for name, version in PACKAGES:
        download_package(name, version)

    print()
    print("Done!")


if __name__ == "__main__":
    main()
