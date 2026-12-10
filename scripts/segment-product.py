import sys
from pathlib import Path

import numpy as np
from scipy import ndimage
from PIL import Image


# ADAPTIVE_FOREGROUND_REFINEMENT_V1
# Local color-line matting, limited to the uncertain silhouette boundary.
# Never infer transparency from white color alone.
def refine_foreground(source, mask, baseline):
    if np.any(source[:, :, 3] != 255):
        return baseline, 0, "source transparency preserved"
    height, width = mask.shape
    radius = max(3, min(8, round(max(height, width) * 0.005)))
    solid = mask >= 128
    if not solid.any() or solid.all():
        return baseline, 0, "no reliable boundary"
    # Reliable background and foreground samples lie outside the narrow band.
    inside = ndimage.distance_transform_edt(solid)
    outside = ndimage.distance_transform_edt(~solid)
    core = (inside > radius) & (mask >= 235)
    background = (outside > radius) & (mask <= 8)
    if not core.any() or not background.any():
        return baseline, 0, "no reliable samples"
    band = (inside <= radius) & (outside <= radius) & (baseline[:, :, 3] > 0)
    ys, xs = np.nonzero(band)
    if not len(ys):
        return baseline, 0, "no uncertain pixels"
    df, fi = ndimage.distance_transform_edt(~core, return_indices=True)
    db, bi = ndimage.distance_transform_edt(~background, return_indices=True)
    fg = source[fi[0, ys, xs], fi[1, ys, xs], :3].astype(np.float32)
    bg = source[bi[0, ys, xs], bi[1, ys, xs], :3].astype(np.float32)
    obs = source[ys, xs, :3].astype(np.float32)
    # Verify background is locally uniform around the sample. No global palette.
    rgb = source[:, :, :3].astype(np.float32)
    local_range = np.maximum.reduce([
        ndimage.maximum_filter(rgb[:, :, c], size=3) -
        ndimage.minimum_filter(rgb[:, :, c], size=3) for c in range(3)])
    delta = fg - bg
    contrast = (delta * delta).sum(axis=1)
    fraction = np.clip(((obs - bg) * delta).sum(axis=1) / np.maximum(contrast, 1), 0, 1)
    residual = np.sqrt(((obs - (bg + fraction[:, None] * delta)) ** 2).sum(axis=1))
    a0 = baseline[ys, xs, 3].astype(np.float32) / 255
    eligible = ((contrast >= 70**2) & (residual <= 18) &
                (local_range[bi[0, ys, xs], bi[1, ys, xs]] <= 15) &
                (df[ys, xs] <= radius * 3) & (db[ys, xs] <= radius * 3) &
                (fraction < a0 - 0.08))
    # Only reduce opacity where independently supported by the color line.
    # Reconstruct edge RGB from nearby foreground; no interior RGB changes.
    out = baseline.copy()
    y, x = ys[eligible], xs[eligible]
    out[y, x, 3] = np.rint(fraction[eligible] * 255).astype(np.uint8)
    out[y, x, :3] = np.rint(fg[eligible]).astype(np.uint8)
    # Fail conservative if more than 5% of total alpha mass is lost or any
    # previously opaque component loses its entire opaque core.
    mass = baseline[:, :, 3].sum(dtype=np.float64)
    if out[:, :, 3].sum(dtype=np.float64) < 0.95 * mass:
        return baseline, 0, "alpha loss guard"
    labels, count = ndimage.label(baseline[:, :, 3] >= 200)
    if count and np.any(np.bincount(labels[out[:, :, 3] >= 200], minlength=count+1)[1:] == 0):
        return baseline, 0, "component protection guard"
    return out, int(eligible.sum()), "refined"


def protect_product_pixels(original, mask):

    source = np.array(
        original.convert("RGBA")
    ).copy()

    height, width = source.shape[:2]

    mask_array = np.array(
        mask.convert("L").resize(
            (width, height),
            Image.Resampling.BILINEAR
        )
    ).copy()

    rgb = source[:, :, :3].astype(np.int16)
    source_alpha = source[:, :, 3]

    # Preserve confident opaque foreground.

    alpha = mask_array.copy()

    alpha[mask_array >= 235] = 255
    alpha[mask_array <= 8] = 0

    foreground = mask_array >= 180

    foreground_area = int(foreground.sum())

    if foreground_area == 0:
        raise ValueError(
            "Segmentation returned an empty product mask"
        )

    # Identify enclosed regions within the product.

    filled = ndimage.binary_fill_holes(foreground)

    enclosed = filled & ~foreground

    labels, count = ndimage.label(enclosed)

    restored_regions = 0
    restored_pixels = 0

    # Restore only conservatively identified dark,
    # enclosed packaging regions.

    maximum_area = max(
        1,
        int(foreground_area * 0.12)
    )

    for region_id in range(1, count + 1):

        region = labels == region_id

        area = int(region.sum())

        if area < 4 or area > maximum_area:
            continue

        pixels = rgb[region]

        if pixels.size == 0:
            continue

        brightness = pixels.mean(axis=1)

        dark_fraction = float(
            (brightness < 100).mean()
        )

        if dark_fraction < 0.90:
            continue

        boundary = (
            ndimage.binary_dilation(
                region,
                iterations=2
            ) & ~region
        )

        boundary_size = int(boundary.sum())

        if boundary_size == 0:
            continue

        surrounding_foreground = float(
            (boundary & foreground).sum()
        ) / boundary_size

        if surrounding_foreground < 0.90:
            continue

        surrounding_pixels = rgb[boundary]

        if float(surrounding_pixels.mean()) > 150:
            continue

        alpha[region] = 255

        restored_regions += 1
        restored_pixels += area

    # Never introduce opacity where the original
    # photograph was genuinely transparent.

    alpha = np.minimum(alpha, source_alpha)

    # Preserve original RGB values exactly.
    # Only the alpha channel is changed.

    output = source.copy()

    output[:, :, 3] = alpha

    if int((alpha >= 200).sum()) == 0:
        raise ValueError(
            "Product cutout has no opaque foreground"
        )

    print(
        "[SEGMENTATION V2] Protected foreground:",
        foreground_area,
        flush=True
    )

    print(
        "[SEGMENTATION V2] Restored dark regions:",
        restored_regions,
        flush=True
    )

    print(
        "[SEGMENTATION V2] Restored packaging pixels:",
        restored_pixels,
        flush=True
    )

    output, changed, reason = refine_foreground(source, mask_array, output)
    print("[ADAPTIVE_FOREGROUND_REFINEMENT_V1]", reason,
          "edge pixels changed:", changed, flush=True)
    print("[SEGMENTATION V3] Interior RGB preserved", flush=True)

    return Image.fromarray(output)


def main():

    if len(sys.argv) != 3:
        raise ValueError(
            "Usage: segment-product.py input output"
        )

    source = Path(sys.argv[1])
    destination = Path(sys.argv[2])

    if not source.is_file():
        raise ValueError("Product image not found")

    print(
        "[SEGMENTATION V2] Loading local ISNET model",
        flush=True
    )

    from rembg import remove, new_session
    session = new_session("isnet-general-use")

    with Image.open(source) as image:

        original = image.convert("RGBA")

        mask = remove(
            original,
            session=session,
            only_mask=True,
            alpha_matting=False,
            post_process_mask=False
        )

        result = protect_product_pixels(
            original,
            mask
        )

        result.save(
            destination,
            format="PNG"
        )

    print(
        "[SEGMENTATION V2] Product cutout completed",
        flush=True
    )


if __name__ == "__main__":
    main()
