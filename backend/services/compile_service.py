"""
Typst compilation service using typst CLI with proper Windows path handling.
"""
import os
import shutil
import subprocess
from pathlib import Path
from typing import Optional, Any
import httpx
import asyncio
import concurrent.futures


class CompileService:
    def __init__(self):
        self.typst_bin = self._find_typst()
        self.packages_dir = Path(__file__).parent.parent.parent / "typst_packages"
        # Thread pool for running sync subprocess in async context
        self._executor = concurrent.futures.ThreadPoolExecutor(max_workers=3)

    def _find_typst(self) -> str:
        """Find typst binary in system PATH."""
        for name in ['typst', 'typst.exe']:
            try:
                result = subprocess.run(
                    ['where' if os.name == 'nt' else 'which', name],
                    capture_output=True,
                    text=True
                )
                if result.returncode == 0:
                    return result.stdout.strip().split('\n')[0].strip()
            except:
                pass
        return 'typst'

    async def _download_logo(self, temp_dir: str) -> str:
        """Copy logo to temp directory."""
        logo_path = os.path.join(temp_dir, "logo.png")

        # Use local logo file from backend/test_temp/logo.png
        local_logo = Path("E:\\ExperimentReportSystem\\MyTypstExpReport\\backend\\test_temp\\logo.png")
        if local_logo.exists():
            shutil.copy(str(local_logo), logo_path)
            print(f"Using local logo: {local_logo}")
            return logo_path

        # Fallback: try relative path
        local_logo_relative = Path(__file__).parent / "test_temp" / "logo.png"
        if local_logo_relative.exists():
            shutil.copy(str(local_logo_relative), logo_path)
            print(f"Using relative logo: {local_logo_relative}")
            return logo_path

        # Fallback: download from internet
        logo_url = "https://www.sxu.edu.cn/images/logo.png"
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(logo_url, timeout=30.0)
                if response.status_code == 200:
                    with open(logo_path, 'wb') as f:
                        f.write(response.content)
                    print(f"Downloaded logo from: {logo_url}")
                    return logo_path
        except Exception as e:
            print(f"Failed to download logo: {e}")

        # Create a placeholder
        print("Creating placeholder logo")
        import struct
        import zlib

        png_signature = b'\x89PNG\r\n\x1a\n'
        ihdr_data = struct.pack('>IIBBBBB', 1, 1, 8, 6, 0, 0, 0)
        ihdr_crc = zlib.crc32(b'IHDR' + ihdr_data) & 0xffffffff
        ihdr_chunk = struct.pack('>I', len(ihdr_data)) + b'IHDR' + ihdr_data + struct.pack('>I', ihdr_crc)

        raw_data = b'\x00\x00\x00\x00\x00'
        compressed = zlib.compress(raw_data)
        idat_crc = zlib.crc32(b'IDAT' + compressed) & 0xffffffff
        idat_chunk = struct.pack('>I', len(compressed)) + b'IDAT' + compressed + struct.pack('>I', idat_crc)

        iend_crc = zlib.crc32(b'IEND') & 0xffffffff
        iend_chunk = struct.pack('>I', 0) + b'IEND' + struct.pack('>I', iend_crc)

        png_data = png_signature + ihdr_chunk + idat_chunk + iend_chunk
        with open(logo_path, 'wb') as f:
            f.write(png_data)

        return logo_path

    def _prepare_template(self, template_content: str) -> str:
        """Prepare template by keeping @preview imports as-is.

        Typst will resolve these imports using the local package cache
        at packages/preview/{name}/{version}/.
        """
        # Keep original imports - Typst will resolve them from local cache
        return template_content

    def assemble_full_code(self, body_content: str, metadata: dict) -> str:
        """
        Assemble full Typst code from body content and metadata.

        This method constructs the complete Typst document by:
        1. Adding library imports
        2. Adding metadata definitions
        3. Adding the body content

        Args:
            body_content: The main content of the document (without imports)
            metadata: Document metadata including college, major, student_id, name, etc.

        Returns:
            Complete Typst code ready for compilation
        """
        # Default metadata values
        college = metadata.get('college', '化学化工学院')
        major = metadata.get('major', '化学')
        student_id = metadata.get('student_id', '20260000')
        name = metadata.get('name', '学生')
        course = metadata.get('course', '课程名称')
        location = metadata.get('location', '实验地点')
        project = metadata.get('project', '实验报告')
        
        # Parse experiment_date to year, month, day if provided
        year = metadata.get('year', 'none')
        month = metadata.get('month', 'none')
        day = metadata.get('day', 'none')
        
        experiment_date = metadata.get('experiment_date', '')
        if experiment_date and year == 'none':
            try:
                from datetime import datetime
                dt = datetime.fromisoformat(experiment_date.replace('Z', '+00:00'))
                year = str(dt.year)
                month = str(dt.month)
                day = str(dt.day)
            except:
                pass

        full_code = f'''#import "report-template.typ": *

#let my-info = (
  college: "{college}",
  major: "{major}",
  student-id: "{student_id}",
  name: "{name}"
)

#show: experiment-report.with(
  college: my-info.college,
  major: my-info.major,
  course: "{course}",
  location: "{location}",
  student-id: my-info.student-id,
  name: my-info.name,
  project: "{project}",
  year: {year},
  month: {month},
  day: {day}
)

{body_content}
'''
        return full_code

    async def compile(
        self,
        typst_code: str,
        config_toml: Optional[str] = None
    ) -> bytes:
        """
        Compile Typst code to PDF using typst CLI.

        Args:
            typst_code: The Typst source code
            config_toml: Optional TOML configuration content

        Returns:
            PDF content as bytes
        """
        import uuid

        # Create temp directory
        temp_dir = Path(os.environ.get('TEMP', '/tmp')) / f"typst-compile-{uuid.uuid4().hex[:8]}"
        temp_dir.mkdir(exist_ok=True)

        try:
            # Get paths
            public_dir = Path(__file__).parent.parent.parent / "public"

            # Copy packages to temp dir (needed for cetz absolute imports)
            # cetz uses absolute paths like "/src/process.typ", so we need to copy
            # the src directory contents to the temp dir root
            packages_temp = temp_dir / "packages" / "preview"
            packages_temp.mkdir(parents=True, exist_ok=True)

            # Copy cetz package (0.3.2) - copy src contents to temp root for absolute imports
            cetz_src = self.packages_dir / "preview" / "cetz" / "0.3.2"
            cetz_dst = packages_temp / "cetz" / "0.3.2"
            if cetz_src.exists():
                shutil.copytree(cetz_src, cetz_dst)
                # Also copy src contents to temp root for absolute path resolution
                cetz_src_dir = cetz_src / "src"
                temp_src_dir = temp_dir / "src"
                if cetz_src_dir.exists():
                    shutil.copytree(cetz_src_dir, temp_src_dir, dirs_exist_ok=True)

            # Copy cetz-plot package (0.1.1) - also copy src contents to temp root
            plot_src = self.packages_dir / "preview" / "cetz-plot" / "0.1.1"
            plot_dst = packages_temp / "cetz-plot" / "0.1.1"
            if plot_src.exists():
                shutil.copytree(plot_src, plot_dst)
                # Also copy src contents to temp root for absolute path resolution
                plot_src_dir = plot_src / "src"
                temp_src_dir = temp_dir / "src"
                if plot_src_dir.exists():
                    shutil.copytree(plot_src_dir, temp_src_dir, dirs_exist_ok=True)

            # Copy and prepare template
            template_src = public_dir / "report-template.typ"
            template_dst = temp_dir / "report-template.typ"

            if template_src.exists():
                template_content = template_src.read_text(encoding='utf-8')
                # Replace @preview imports with local paths
                modified_template = self._prepare_template(template_content)
                template_dst.write_text(modified_template, encoding='utf-8')

            # Copy typst-img directory if exists
            img_src = public_dir / "typst-img"
            if img_src.exists():
                img_dst = temp_dir / "typst-img"
                if img_dst.exists():
                    shutil.rmtree(img_dst)
                shutil.copytree(str(img_src), img_dst)

            # Download logo
            logo_path = await self._download_logo(str(temp_dir))

            # Modify template to use local logo
            if template_dst.exists():
                template_content = template_dst.read_text(encoding='utf-8')
                template_content = template_content.replace(
                    'logo: "https://www.sxu.edu.cn/images/logo.png"',
                    'logo: "logo.png"'
                )
                template_dst.write_text(template_content, encoding='utf-8')

            # Process base64 images in typst_code
            # Extract base64 data from comments and save as files
            import re
            import base64

            # Pattern to match base64 image data in comments
            # Format: // IMAGE_DATA:filename:base64data
            base64_pattern = r'// IMAGE_DATA:([^:]+):([A-Za-z0-9+/=]+)'

            processed_typst_code = typst_code

            for match in re.finditer(base64_pattern, typst_code):
                image_filename = match.group(1)
                base64_data = match.group(2)

                try:
                    # Decode base64 data
                    image_bytes = base64.b64decode(base64_data)

                    # Save to temp directory
                    image_path = temp_dir / image_filename
                    with open(image_path, 'wb') as f:
                        f.write(image_bytes)

                    # Remove the comment from typst code
                    processed_typst_code = processed_typst_code.replace(
                        match.group(0) + '\n',
                        ''
                    )

                    print(f"Saved embedded image: {image_filename}")
                except Exception as e:
                    print(f"Failed to process embedded image {image_filename}: {e}")

            # Write main.typ
            main_file = temp_dir / "main.typ"
            main_file.write_text(processed_typst_code, encoding='utf-8')

            # Write config.toml if provided
            if config_toml:
                config_file = temp_dir / "config.toml"
                config_file.write_text(config_toml, encoding='utf-8')

            # Compile using CLI
            pdf_path = temp_dir / "main.pdf"

            # Build command without --root
            # Typst will use the directory containing main.typ as the project root
            # This allows absolute paths like "/src/process.typ" to resolve correctly
            main_path = str(temp_dir / "main.typ").replace('\\', '/')
            pdf_output_path = str(temp_dir / "main.pdf").replace('\\', '/')
            cmd = f'"{self.typst_bin}" compile "{main_path}" "{pdf_output_path}"'

            # Run compilation
            result = subprocess.run(
                cmd,
                capture_output=True,
                shell=True
            )

            if result.returncode != 0:
                try:
                    stderr = result.stderr.decode('utf-8')
                except UnicodeDecodeError:
                    stderr = result.stderr.decode('gbk', errors='ignore')
                raise Exception(f"Typst compilation failed: {stderr}")

            # Read PDF
            return pdf_path.read_bytes()

        finally:
            # Cleanup
            try:
                shutil.rmtree(temp_dir)
            except:
                pass

    async def compile_with_cancel(
        self,
        typst_code: str,
        config_toml: Optional[str] = None,
        cancel_event: Optional[Any] = None
    ) -> bytes:
        """
        Compile Typst code to PDF with cancellation support.

        Uses ThreadPoolExecutor to run sync subprocess in async context,
        allowing for cancellation support without asyncio subprocess issues.

        Args:
            typst_code: The Typst source code
            config_toml: Optional TOML configuration content
            cancel_event: Optional asyncio.Event for cancellation

        Returns:
            PDF content as bytes

        Raises:
            asyncio.CancelledError: If compilation is cancelled
        """
        import uuid

        # Create temp directory
        temp_dir = Path(os.environ.get('TEMP', '/tmp')) / f"typst-compile-{uuid.uuid4().hex[:8]}"
        temp_dir.mkdir(exist_ok=True)

        process = None
        try:
            # Get paths
            public_dir = Path(__file__).parent.parent.parent / "public"

            # Copy packages to temp dir (needed for cetz absolute imports)
            packages_temp = temp_dir / "packages" / "preview"
            packages_temp.mkdir(parents=True, exist_ok=True)

            # Copy cetz package (0.3.2)
            cetz_src = self.packages_dir / "preview" / "cetz" / "0.3.2"
            cetz_dst = packages_temp / "cetz" / "0.3.2"
            if cetz_src.exists():
                shutil.copytree(cetz_src, cetz_dst)
                cetz_src_dir = cetz_src / "src"
                temp_src_dir = temp_dir / "src"
                if cetz_src_dir.exists():
                    shutil.copytree(cetz_src_dir, temp_src_dir, dirs_exist_ok=True)

            # Copy cetz-plot package (0.1.1)
            plot_src = self.packages_dir / "preview" / "cetz-plot" / "0.1.1"
            plot_dst = packages_temp / "cetz-plot" / "0.1.1"
            if plot_src.exists():
                shutil.copytree(plot_src, plot_dst)
                plot_src_dir = plot_src / "src"
                temp_src_dir = temp_dir / "src"
                if plot_src_dir.exists():
                    shutil.copytree(plot_src_dir, temp_src_dir, dirs_exist_ok=True)

            # Copy and prepare template
            template_src = public_dir / "report-template.typ"
            template_dst = temp_dir / "report-template.typ"

            if template_src.exists():
                template_content = template_src.read_text(encoding='utf-8')
                modified_template = self._prepare_template(template_content)
                template_dst.write_text(modified_template, encoding='utf-8')

            # Copy typst-img directory if exists
            img_src = public_dir / "typst-img"
            if img_src.exists():
                img_dst = temp_dir / "typst-img"
                if img_dst.exists():
                    shutil.rmtree(img_dst)
                shutil.copytree(str(img_src), img_dst)

            # Download logo
            logo_path = await self._download_logo(str(temp_dir))

            # Modify template to use local logo
            if template_dst.exists():
                template_content = template_dst.read_text(encoding='utf-8')
                template_content = template_content.replace(
                    'logo: "https://www.sxu.edu.cn/images/logo.png"',
                    'logo: "logo.png"'
                )
                template_dst.write_text(template_content, encoding='utf-8')

            # Process images in typst_code - download URL images to temp dir
            import re
            import base64
            processed_typst_code = typst_code
            
            # First, handle base64 embedded images (format: data:image/xxx;base64,DATA)
            base64_pattern = r'image\("(data:image/([^;]+);base64,([^"]+))"'
            for match in re.finditer(base64_pattern, typst_code):
                try:
                    full_data_url = match.group(1)
                    image_type = match.group(2)  # png, jpeg, etc.
                    base64_data = match.group(3)
                    
                    # Decode base64
                    image_bytes = base64.b64decode(base64_data)
                    
                    # Generate filename
                    ext = image_type if image_type != 'jpeg' else 'jpg'
                    safe_filename = f"embedded_image_{hash(base64_data) % 10000}.{ext}"
                    temp_image_path = temp_dir / safe_filename
                    
                    # Save image
                    with open(temp_image_path, 'wb') as f:
                        f.write(image_bytes)
                    
                    print(f"Saved embedded base64 image: {safe_filename}")
                    
                    # Replace in typst code
                    processed_typst_code = processed_typst_code.replace(
                        f'image("{full_data_url}"',
                        f'image("{safe_filename}"'
                    )
                except Exception as e:
                    print(f"Failed to process embedded base64 image: {e}")
            
            # Handle placeholder image.png references (when base64 was converted to placeholder)
            # Replace image.png with a placeholder image
            if 'image.png' in processed_typst_code:
                try:
                    # Create a simple placeholder image
                    placeholder_path = temp_dir / "image.png"
                    # Copy logo as placeholder
                    logo_path = temp_dir / "logo.png"
                    if logo_path.exists():
                        shutil.copy(str(logo_path), str(placeholder_path))
                        print("Created image.png placeholder from logo")
                except Exception as e:
                    print(f"Failed to create image.png placeholder: {e}")
            
            # Find all image() calls with URLs
            # Pattern: image("http://..." or image("https://..."
            url_pattern = r'image\("(https?://[^"]+)"'
            
            for match in re.finditer(url_pattern, processed_typst_code):
                image_url = match.group(1)
                
                # Skip if it's already a local file reference
                if not image_url.startswith('http'):
                    continue
                
                try:
                    # Extract filename from URL
                    url_parts = image_url.split('/')
                    original_filename = url_parts[-1] if url_parts else 'image.png'
                    
                    # Generate a safe filename
                    if 'localhost:8000' in image_url and '/api/upload/images/' in image_url:
                        # This is an uploaded image, use the original filename
                        local_filename = original_filename
                        # Check if file exists in uploads directory
                        upload_path = Path(__file__).parent.parent / "uploads" / local_filename
                        if upload_path.exists():
                            # Copy to temp directory
                            temp_image_path = temp_dir / local_filename
                            shutil.copy(str(upload_path), str(temp_image_path))
                            print(f"Copied uploaded image to temp: {local_filename}")
                            
                            # Replace URL with local filename in typst code
                            processed_typst_code = processed_typst_code.replace(
                                f'image("{image_url}"',
                                f'image("{local_filename}"'
                            )
                            continue
                    
                    # For external URLs, download the image
                    async with httpx.AsyncClient() as client:
                        response = await client.get(image_url, timeout=30.0)
                        if response.status_code == 200:
                            # Determine file extension from content-type or URL
                            content_type = response.headers.get('content-type', '')
                            if 'jpeg' in content_type or 'jpg' in content_type:
                                ext = '.jpg'
                            elif 'png' in content_type:
                                ext = '.png'
                            elif 'gif' in content_type:
                                ext = '.gif'
                            elif 'webp' in content_type:
                                ext = '.webp'
                            else:
                                ext = '.png'
                            
                            # Generate unique filename
                            safe_filename = f"downloaded_image_{hash(image_url) % 10000}{ext}"
                            temp_image_path = temp_dir / safe_filename
                            
                            # Save image
                            with open(temp_image_path, 'wb') as f:
                                f.write(response.content)
                            
                            print(f"Downloaded image to temp: {safe_filename}")
                            
                            # Replace URL with local filename in typst code
                            processed_typst_code = processed_typst_code.replace(
                                f'image("{image_url}"',
                                f'image("{safe_filename}"'
                            )
                except Exception as e:
                    print(f"Failed to process image {image_url}: {e}")

            # Write main.typ
            main_file = temp_dir / "main.typ"
            main_file.write_text(processed_typst_code, encoding='utf-8')

            # Write config.toml if provided
            if config_toml:
                config_file = temp_dir / "config.toml"
                config_file.write_text(config_toml, encoding='utf-8')

            # Compile using CLI
            pdf_path = temp_dir / "main.pdf"

            # Build command
            main_path = str(temp_dir / "main.typ").replace('\\', '/')
            pdf_output_path = str(temp_dir / "main.pdf").replace('\\', '/')
            cmd = f'"{self.typst_bin}" compile "{main_path}" "{pdf_output_path}"'

            # Run compilation in thread pool with cancellation support
            loop = asyncio.get_event_loop()
            future = loop.run_in_executor(
                self._executor,
                lambda: subprocess.run(cmd, capture_output=True, shell=True, timeout=55)
            )

            # Wait for completion with cancellation check
            while True:
                # Check if cancelled
                if cancel_event and cancel_event.is_set():
                    future.cancel()
                    raise asyncio.CancelledError("Compilation was cancelled")

                # Check if done
                if future.done():
                    break

                # Wait a bit before checking again
                await asyncio.sleep(0.1)

            # Get result
            try:
                result = future.result()
            except concurrent.futures.CancelledError:
                raise asyncio.CancelledError("Compilation was cancelled")

            if result.returncode != 0:
                try:
                    stderr_text = result.stderr.decode('utf-8')
                except UnicodeDecodeError:
                    stderr_text = result.stderr.decode('gbk', errors='ignore')
                raise Exception(f"Typst compilation failed: {stderr_text}")

            # Read PDF
            return pdf_path.read_bytes()

        finally:
            # Cleanup temp directory
            try:
                shutil.rmtree(temp_dir)
            except:
                pass


# Global instance
compile_service = CompileService()