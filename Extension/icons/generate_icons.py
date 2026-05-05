#!/usr/bin/env python3
"""Generate simple PNG icons for the Kvothe extension."""

import struct
import zlib
import os

def create_png(width, height, pixels):
    """Create a minimal PNG file from raw RGBA pixels (list of rows, each row = list of (r,g,b,a))."""
    def chunk(chunk_type, data):
        chunk_data = chunk_type + data
        crc = struct.pack('>I', zlib.crc32(chunk_data) & 0xffffffff)
        return struct.pack('>I', len(data)) + chunk_data + crc

    # PNG signature
    sig = b'\x89PNG\r\n\x1a\n'

    # IHDR
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)  # 8-bit RGBA
    ihdr = chunk(b'IHDR', ihdr_data)

    # IDAT - raw image data with filter byte 0 per row
    raw_data = b''
    for row in pixels:
        raw_data += b'\x00'  # filter none
        for px in row:
            raw_data += struct.pack('BBBB', *px)

    compressed = zlib.compress(raw_data)
    idat = chunk(b'IDAT', compressed)

    # IEND
    iend = chunk(b'IEND', b'')

    return sig + ihdr + idat + iend

def draw_icon(size):
    """Generate a simple book/page icon with a magnifying glass motif."""
    pixels = []
    cx, cy = size // 2, size // 2

    for y in range(size):
        row = []
        for x in range(size):
            # Solid dark rounded-rect background
            dx = abs(x - cx)
            dy = abs(y - cy)

            # Rounded corners (skip corner pixels)
            corner_dist = max(0, dx - (size//2 - size//6)) ** 2 + max(0, dy - (size//2 - size//6)) ** 2
            if corner_dist > (size//6)**2:
                row.append((0, 0, 0, 0))  # transparent
                continue

            # Background: dark blue gradient
            intensity = 1.0 - (dy / (size/2)) * 0.4
            r = int(15 * intensity)
            g = int(40 * intensity)
            b = int(80 * intensity)
            row.append((r, g, b, 255))

            # Draw a simple 'page' shape in lighter color
            # Page: centered white rectangle with lines

        pixels.append(row)

    # Overlay a simple book/page shape
    page_left = size // 4
    page_right = size - size // 4
    page_top = size // 4
    page_bottom = size - size // 4

    for y in range(page_top, page_bottom):
        for x in range(page_left, page_right):
            if y < len(pixels) and x < len(pixels[y]):
                r, g, b, a = pixels[y][x]
                # Only draw on non-transparent background
                if a > 0:
                    # White page with subtle border
                    is_border = (x == page_left or x == page_right - 1 or
                                y == page_top or y == page_bottom - 1)
                    if is_border:
                        pixels[y][x] = (180, 200, 220, 255)
                    else:
                        # Page interior - white with faint lines
                        line_spacing = max(2, size // 12)
                        if (y - page_top) % line_spacing == 0 and y > page_top + 2:
                            pixels[y][x] = (210, 220, 235, 255)
                        else:
                            pixels[y][x] = (240, 245, 250, 255)

    # Draw magnifying glass circle on the page for larger sizes
    if size >= 48:
        glass_cx = page_left + (page_right - page_left) * 2 // 3
        glass_cy = page_top + (page_bottom - page_top) // 3
        glass_r = size // 8
        for y in range(size):
            for x in range(size):
                d = ((x - glass_cx)**2 + (y - glass_cy)**2)
                if d <= glass_r**2:
                    if d >= (glass_r - 1)**2:
                        pixels[y][x] = (100, 130, 170, 255)
                    else:
                        pixels[y][x] = (200, 215, 235, 200)

    return pixels

def main():
    icons_dir = '/Users/saurabhpal/Code/kvothe/Extension/icons'
    os.makedirs(icons_dir, exist_ok=True)

    for size in [16, 48, 128]:
        pixels = draw_icon(size)
        png_data = create_png(size, size, pixels)
        path = os.path.join(icons_dir, f'icon-{size}.png')
        with open(path, 'wb') as f:
            f.write(png_data)
        print(f'Created {path} ({len(png_data)} bytes)')

if __name__ == '__main__':
    main()
