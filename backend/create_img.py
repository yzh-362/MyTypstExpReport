import struct
import os

# Create a minimal 1x1 PNG image
# PNG signature
png_signature = b'\x89PNG\r\n\x1a\n'

# IHDR chunk (1x1, 8-bit RGB)
ihdr_data = struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)
ihdr_crc = 0x5c2d3e9a  # Pre-calculated CRC for this data
ihdr_chunk = struct.pack('>I', len(ihdr_data)) + b'IHDR' + ihdr_data + struct.pack('>I', ihdr_crc)

# IDAT chunk (compressed image data - just a single gray pixel)
import zlib
raw_data = b'\x00\x80\x80\x80'  # filter byte + RGB
compressed = zlib.compress(raw_data)
idat_chunk = struct.pack('>I', len(compressed)) + b'IDAT' + compressed
idat_crc = zlib.crc32(b'IDAT' + compressed) & 0xffffffff
idat_chunk += struct.pack('>I', idat_crc)

# IEND chunk
iend_chunk = struct.pack('>I', 0) + b'IEND'
iend_crc = zlib.crc32(b'IEND') & 0xffffffff
iend_chunk += struct.pack('>I', iend_crc)

# Combine all chunks
png_data = png_signature + ihdr_chunk + idat_chunk + iend_chunk

# Save
output_dir = os.path.join(os.path.dirname(__file__), '..', 'public', 'typst-img')
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, '1773923994505.png')
with open(output_path, 'wb') as f:
    f.write(png_data)
print(f"Created: {output_path}")
