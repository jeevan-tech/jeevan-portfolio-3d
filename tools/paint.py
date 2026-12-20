"""Prepares the projection maps from the character render: cuts out the studio backdrop, bleeds edge
colours outward so grazing surfaces never pick up grey, and masks the hair."""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
im = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(im).astype(np.float32)
sat = a.max(2) - a.min(2); lum = a.mean(2)
bgish = (sat < 14) & (lum > 120)
lab, _ = nd.label(bgish); border = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); bg = np.isin(lab, border[border > 0])
bg |= (np.indices(lum.shape)[0] > 1780) & (sat < 22) & (lum > 95)   # soft contact shadow on the floor
fg = nd.binary_opening(~bg, iterations=1); lab, n = nd.label(fg); fg = lab == (1 + np.argmax(nd.sum(fg, lab, range(1, n + 1))))
fg = nd.binary_fill_holes(fg)
def bleed(img, mask):
    idx = nd.distance_transform_edt(~mask, return_distances=False, return_indices=True); out = img[tuple(idx)]
    soft = np.stack([nd.gaussian_filter(out[..., c], 3) for c in range(3)], -1); return np.where(mask[..., None], out, soft)
suit = fg & (a[..., 2] - a[..., 0] > 34) & (lum > 55) & (lum < 190); suit = nd.binary_opening(suit, iterations=2)
w = nd.gaussian_filter(suit.astype(np.float32), 34) + 1e-4; low = np.stack([nd.gaussian_filter(a[..., c] * suit, 34) / w for c in range(3)], -1)
tone_s = np.median(a[700:1100, 560:940][suit[700:1100, 560:940]], 0); soft = nd.gaussian_filter(suit.astype(np.float32), 2)[..., None]
flat = tone_s * np.clip(a / np.maximum(low, 1), 0.55, 1.22); print('suit tone', tone_s); a0 = a; a = a * (1 - soft * 0.85) + flat * soft * 0.85
body = bleed(a, nd.binary_erosion(fg, iterations=6)); a = a0
# ease the smile creases: they read as cuts once the head turns
yy, xx = np.indices(lum.shape)
for cx, cy in ((697, 414), (815, 417)):
    k = np.exp(-(((xx - cx) / 9) ** 2 + ((yy - cy) / 19) ** 2) ** 2)[..., None] * 0.8
    a = a * (1 - k) + np.stack([nd.gaussian_filter(a[..., c], 7) for c in range(3)], -1) * k
Image.fromarray(body.clip(0, 255).astype(np.uint8)).crop((225, 170, 1275, 1910)).save('public/models/body.webp', quality=90)
# backdrop light caught on the cheekbones and temples: pull it back to the skin's own colour
tone_c = np.median(a[385:410, 668:690].reshape(-1, 3), 0); ratio = (a[..., 0] - a[..., 2]) / np.maximum(a[..., 0], 1)
side = np.clip((np.abs(xx - 750) - 54) / 24, 0, 1) * (np.abs(xx - 750) < 97) * (yy > 225) * (yy < 480) * (lum > 88) * fg
k = nd.gaussian_filter(np.clip((0.47 - ratio) / 0.1, 0, 1) * side, 4)[..., None]; k = np.clip(k * 1.25, 0, 1)
a = a * (1 - k) + tone_c * np.clip(nd.gaussian_filter(lum, 4)[..., None] / tone_c.mean(), 0.6, 1.0) * k
# One skin. Soft studio light is divided out of the whole face so the scene's own lights can model it from any side; features keep their paint.
X, Y = xx - 750.0, yy.astype(np.float32); g = lambda cx, cy, rx, ry: np.clip(1.45 - np.hypot((np.abs(X) - cx) / rx, (Y - cy) / ry), 0, 0.45) / 0.45
feat = np.maximum.reduce([g(42, 349, 22, 13), g(47, 321, 32, 13), g(0, 424, 50, 15), g(0, 388, 33, 17) * 0.85, g(0, 352, 13, 34) * 0.35]); feat = nd.gaussian_filter(feat, 2.5)
hairy = nd.binary_dilation((lum < 74) & fg & (yy < 400) & ~((yy > 306) & (np.abs(X) < 84)), iterations=5)
ok = fg & ~hairy & (np.abs(X) < 92) & (Y > 225) & (Y < 462) & (lum > 60); w = (ok * np.clip(1 - feat * 1.4, 0, 1)).astype(np.float32)
tone_c = np.array([204, 133, 87], np.float32); wb = nd.gaussian_filter(w, 11) + 1e-3; low = np.stack([nd.gaussian_filter(a[..., c] * w, 11) for c in range(3)], -1) / wb[..., None]
detail = np.clip(a / np.maximum(low, 1), 0.93, 1.05); calm = np.clip((np.abs(X) - 38) / 8, 0, 1) * (Y > 372); detail = detail * (1 - calm[..., None]) + calm[..., None]; flat = tone_c * detail
# the features are re-balanced to the same tone, so no seam shows where they meet it
glob = np.array([np.median(a[..., c][w > 0.8]) for c in range(3)]); print('skin', glob)
wide = np.stack([nd.gaussian_filter(a[..., c] * w, 30) for c in range(3)], -1) / (nd.gaussian_filter(w, 30)[..., None] + 1e-3); bal = np.clip(tone_c / np.maximum(wide, 30), 0.75, 1.3); bal = np.where((nd.gaussian_filter(w, 30) > 0.02)[..., None], bal, 1)
f = feat[..., None]; face = a * bal * f + flat * (1 - f)
edge = np.interp(Y, [225, 300, 322, 336, 362, 376, 455], [90, 86, 82, 68, 64, 70, 70]); s = np.clip((np.abs(X) - edge) / 9, 0, 1)[..., None]; face = face * (1 - s) + tone_c * s
under = np.clip((Y - 448) / 12, 0, 1)[..., None]; face = face * (1 - under) + tone_c * 0.96 * under
zone = nd.gaussian_filter(((np.abs(X) < 99) & (Y > 215) & (Y < 520)).astype(np.float32), 1)[..., None]; a = a * (1 - zone) + face * zone
# head, 4x:# head, 4x: x 610..890, y 160..540
box = (610, 160, 890, 540)
y, x = np.indices(lum.shape); dark = (lum < 74) & fg & (y < 400) & (y > 165) & (x > 610) & (x < 890)
dark &= ~((y > 306) & (x > 668) & (x < 834))                         # not the brows or eyes
lab, n = nd.label(dark); hair = lab == (1 + np.argmax(nd.sum(dark, lab, range(1, n + 1))))
hair = nd.binary_closing(hair, iterations=3) & fg
m = Image.fromarray((hair * 255).astype(np.uint8)).crop(box).resize((1120, 1520), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2.2))
m.save('public/models/hair-mask.webp', quality=85)
hi = lambda arr: Image.fromarray(arr.clip(0, 255).astype(np.uint8)).crop(box).resize((1120, 1520), Image.LANCZOS).filter(ImageFilter.UnsharpMask(4, 60, 2))
# hair colours bled past the hairline and silhouette; skin bled up underneath the fringe
g = (150 * np.tanh(np.clip((lum - 16) * 1.6 + 15, 0, 255) / 150))[..., None] * np.array([1.03, 1.0, 0.97]); hi(bleed(g, nd.binary_erosion(hair, iterations=4))).save('public/models/hair.webp', quality=90)
skin = nd.binary_erosion(fg, iterations=3) & ~nd.binary_dilation(hair, iterations=3)
shade = nd.gaussian_filter(nd.binary_dilation(hair, iterations=1).astype(np.float32), 2.2)[..., None]; h = hi(bleed(a, skin) * (1 - 0.68 * shade)); h.save('public/models/head.webp', quality=92)
tone = lambda x0, y0, x1, y1: '#%02x%02x%02x' % tuple(int(v) for v in np.median(a[y0:y1, x0:x1].reshape(-1, 3), 0))
print('cheek', tone(668, 385, 690, 410), 'suit', tone(600, 780, 660, 900), 'shirt', tone(690, 600, 715, 640), 'hair', tone(660, 230, 700, 280), 'hand', tone(255, 1060, 300, 1100))
prev = Image.new('RGB', (1500, 900), '#f0f'); prev.paste(h.resize((560, 760)), (0, 0)); prev.paste(m.resize((560, 760)).convert('RGB'), (570, 0)); prev.paste(Image.open('public/models/body.webp').resize((360, 597)), (1135, 0)); prev.save('.ref/maps.png')
