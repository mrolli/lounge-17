"""Remove overlay text from an image by interpolation (OpenCV inpainting).

Usage: python3 scripts/inpaint.py in.jpg out.png MASK [MASK ...]

MASK is a rectangle in source pixels, WxH+X+Y, optionally prefixed:
  WxH+X+Y      text mode: inside the rectangle, mask only bright, unsaturated
               pixels (white letters) and grow the mask to cover their dark
               outline and shadow; the background in between stays untouched.
  rect:WxH+X+Y the whole rectangle (for coloured or glowing text).

The masked pixels are filled from their surroundings (Telea), which works
well on the smooth, blurred studio backgrounds of the thumbnails.
Write --mask-out FILE to save the mask for inspection.
"""

import re
import sys

import cv2
import numpy as np

GEOMETRY = re.compile(r"^(?:(rect):)?(\d+)x(\d+)\+(\d+)\+(\d+)$")
GROW = 18  # px around letters: dark outline + drop shadow
RADIUS = 12  # inpainting neighbourhood
SOFTEN = 10  # blur sigma for the filled area, to match the out-of-focus background


def build_mask(img: np.ndarray, specs: list[str]) -> np.ndarray:
    h, w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    letters = ((hsv[..., 2] > 200) & (hsv[..., 1] < 60)).astype(np.uint8) * 255
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * GROW + 1, 2 * GROW + 1))
    grown = cv2.dilate(letters, kernel)
    mask = np.zeros((h, w), np.uint8)
    for spec in specs:
        m = GEOMETRY.match(spec)
        if not m:
            sys.exit(f"bad mask geometry: {spec}")
        mode, rw, rh, rx, ry = m.group(1), *map(int, m.groups()[1:])
        x0, y0, x1, y1 = max(rx, 0), max(ry, 0), min(rx + rw, w), min(ry + rh, h)
        if mode == "rect":
            mask[y0:y1, x0:x1] = 255
        else:
            mask[y0:y1, x0:x1] = np.maximum(mask[y0:y1, x0:x1], grown[y0:y1, x0:x1])
    return mask


def main() -> None:
    args = sys.argv[1:]
    mask_out = None
    if "--mask-out" in args:
        i = args.index("--mask-out")
        mask_out = args[i + 1]
        del args[i : i + 2]
    if len(args) < 3:
        sys.exit(__doc__)
    src, dst, specs = args[0], args[1], args[2:]
    img = cv2.imread(src)
    if img is None:
        sys.exit(f"cannot read {src}")
    mask = build_mask(img, specs)
    if mask_out:
        cv2.imwrite(mask_out, mask)
    filled = cv2.inpaint(img, mask, RADIUS, cv2.INPAINT_TELEA)
    # Telea leaves streaks on large areas: blur the fill and blend it in with a
    # feathered mask, so the patch blends into the blurred background.
    blurred = cv2.GaussianBlur(filled, (0, 0), SOFTEN)
    alpha = cv2.GaussianBlur(mask.astype(np.float32) / 255, (0, 0), GROW / 2)[..., None]
    out = filled * (1 - alpha) + blurred * alpha
    cv2.imwrite(dst, out.clip(0, 255).astype(np.uint8))


if __name__ == "__main__":
    main()
