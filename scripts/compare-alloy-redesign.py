"""Produce full-resolution, unmasked evidence for the 33 Alloy reference screens."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageEnhance, ImageStat


def read_opaque(path: Path) -> Image.Image:
    with Image.open(path) as source:
        source.load()
        if "A" in source.getbands() and source.getchannel("A").getextrema() != (255, 255):
            raise ValueError(f"Non-opaque screenshot requires explicit review: {path}")
        return source.convert("RGB")


def difference_metrics(reference: Image.Image, rendered: Image.Image) -> tuple[Image.Image, dict]:
    if reference.size != rendered.size:
        raise ValueError(f"Native dimensions differ: reference {reference.size}, rendered {rendered.size}")
    difference = ImageChops.difference(reference, rendered)
    channels = difference.split()
    changed = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2])
    pixels = reference.width * reference.height
    different_pixels = pixels - changed.histogram()[0]
    return difference, {
        "width": reference.width,
        "height": reference.height,
        "pixels_compared": pixels,
        "different_pixels": different_pixels,
        "different_pixel_fraction": different_pixels / pixels,
        "mean_absolute_channel_difference": sum(ImageStat.Stat(difference).mean) / 3,
        "difference_bounds": changed.getbbox(),
    }


def write_comparison(reference: Image.Image, rendered: Image.Image, destination: Path) -> dict:
    difference, metrics = difference_metrics(reference, rendered)
    destination.mkdir(parents=True, exist_ok=True)
    Image.blend(reference, rendered, 0.5).save(destination / "overlay.png")
    difference.save(destination / "difference.png")
    ImageEnhance.Brightness(difference).enhance(4).save(destination / "difference-amplified.png")
    side_by_side = Image.new("RGB", (reference.width * 2, reference.height))
    side_by_side.paste(reference, (0, 0))
    side_by_side.paste(rendered, (reference.width, 0))
    side_by_side.save(destination / "reference-and-rendered.png")
    return metrics


def validate_process(reference: Image.Image, output: Path) -> dict:
    _, identical = difference_metrics(reference, reference.copy())
    if identical["different_pixels"] != 0 or identical["mean_absolute_channel_difference"] != 0:
        raise AssertionError("An identical image did not produce an exact zero difference")
    shifted = Image.new("RGB", reference.size, (0, 0, 0))
    shifted.paste(reference, (8, 0))
    shifted_metrics = write_comparison(reference, shifted, output / "validation-known-8px-shift")
    if shifted_metrics["different_pixels"] == 0 or shifted_metrics["mean_absolute_channel_difference"] <= 0:
        raise AssertionError("The deliberate 8px shift was not detected")
    try:
        difference_metrics(reference, reference.crop((0, 0, reference.width - 1, reference.height)))
    except ValueError:
        wrong_dimensions_rejected = True
    else:
        raise AssertionError("A screenshot with the wrong width was accepted")
    return {
        "identical_image": identical,
        "deliberate_8px_horizontal_shift": shifted_metrics,
        "wrong_dimensions_rejected": wrong_dimensions_rejected,
        "passed": True,
    }


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--references", type=Path, default=Path("references/redesign/Alloy-Redesign-Mockups"))
    parser.add_argument("--rendered", type=Path, default=Path("artifacts/alloy-redesign/rendered"))
    parser.add_argument("--output", type=Path, default=Path("artifacts/alloy-redesign/comparisons"))
    parser.add_argument("--validate-only", action="store_true")
    args = parser.parse_args()
    references = sorted(args.references.glob("[0-9][0-9]-*.png"))
    if [int(path.name[:2]) for path in references] != list(range(1, 34)):
        raise ValueError("Expected exactly the numbered reference PNGs 01 through 33")
    for path in references:
        with Image.open(path) as source:
            if source.width not in (1585, 1586) or source.height != 992:
                raise ValueError(f"Unexpected source dimensions {source.size}: {path.name}")
    output = args.output.resolve()
    if output in (args.references.resolve(), args.rendered.resolve()):
        raise ValueError("Comparison output must not overwrite source references or rendered captures")
    output.mkdir(parents=True, exist_ok=True)
    validation = validate_process(read_opaque(references[0]), output)
    result = {
        "process_validation": validation,
        "comparison_method": "All native pixels and RGB channels; no masks, crops, scaling or ignored regions",
        "acceptance": "Metrics identify differences. They do not establish visual or functional acceptance.",
        "screens": [],
    }
    if not args.validate_only:
        missing = [path.name for path in references if not (args.rendered / path.name).is_file()]
        if missing:
            raise ValueError(f"Rendered reference states are missing: {', '.join(missing)}")
        for reference_path in references:
            rendered_path = args.rendered / reference_path.name
            metrics = write_comparison(read_opaque(reference_path), read_opaque(rendered_path), output / reference_path.stem)
            result["screens"].append({
                "reference": reference_path.name,
                "reference_sha256": digest(reference_path),
                "rendered_sha256": digest(rendered_path),
                **metrics,
            })
    (output / "metrics.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps({"process_validation": validation["passed"], "screens_compared": len(result["screens"]), "output": str(output)}))


if __name__ == "__main__":
    main()
