"""Build the bundled World Map from Natural Earth 1:50m data (no runtime GIS dependency).

Usage: python tools/build_world_map.py map_units.geojson rivers.geojson NE2_50M_SR_W.tif
Requires Shapely 2, NumPy and Pillow. Region masks are approximate game geography from
several eras, in longitude/latitude. Earlier masks take precedence; the final
region covers the remaining land. Use east longitudes past 180 for Oceania.
"""
import json
import sys
from math import cos, radians
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageOps
from shapely import make_valid, transform, union_all
from shapely.affinity import translate
from shapely.geometry import Polygon, shape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/assets/world-map"
regions = json.loads((ROOT / "tools/world-map-regions.json").read_text())
land = {key: [] for key in regions}


def polygons(geometry):
    if geometry.is_empty:
        return
    if geometry.geom_type == "Polygon":
        yield geometry
    elif hasattr(geometry, "geoms"):
        for member in geometry.geoms:
            yield from polygons(member)


def add(key, geometry):
    for p in polygons(geometry):
        x = p.representative_point().x
        if key in ("asia", "oceania") and x < -90:
            p = translate(p, xoff=360)
        elif key == "north-america" and x > 150:
            p = translate(p, xoff=-360)
        land[key].append(p)


def coordinates(points):
    return " ".join(f"{x:.2f},{-y:.2f}" for x, y in points)


def path_data(geom):
    return "".join("M" + coordinates(ring.coords[:-1]) + "Z"
                   for p in polygons(geom) for ring in [p.exterior, *p.interiors])


# Follow the Urals south to the Caspian, then the Caucasus and the Bosporus.
europe = Polygon([(-40, 90), (75, 90), (66, 70), (60, 67), (59, 62),
                  (59, 57), (58, 52), (53, 51), (51, 47), (51, 42),
                  (47, 42), (44, 43), (40, 43.5), (29, 41), (28.9, 40.9),
                  (26, 40.2), (25, 34), (-40, 34)])
ocean_islands = {"Azores": "europe", "Maldives": "asia", "British Indian Ocean Territory": "asia",
                 "Saint Helena": "africa", "Mauritius": "africa", "Reunion": "africa",
                 "Seychelles": "africa", "South Georgia and the Islands": "south-america"}
for feature in json.loads(Path(sys.argv[1]).read_text())["features"]:
    p = feature["properties"]
    name = p["GEOUNIT"]
    geom = make_valid(shape(feature["geometry"]))
    key = p["CONTINENT"].lower().replace(" ", "-")
    if name in ("Russia", "Kazakhstan", "Turkey"):
        add("europe", geom.intersection(europe))
        add("asia", geom.difference(europe))
    elif name == "Sudan":
        sudan = geom
        add(key, geom)
    else:
        for part in polygons(geom):
            point = part.representative_point()
            continent = ocean_islands.get(name, key)
            if name == "United States of America" and -162 < point.x < -153 and point.y < 24:
                continent = "oceania"
            if name == "Chile" and point.x < -100:
                continent = "oceania"
            if name == "Spain" and point.y < 30:
                continent = "africa"
            if name == "Indonesia" and point.x > 130 and point.y < 0:
                continent = "oceania"
            if continent in land:
                add(continent, part)

def polar_xy(lon, lat):
    angle = np.radians(lon)
    return (90 + lat) * np.sin(angle), (90 + lat) * np.cos(angle)


def polar_area(area, label):
    # Intermediate vertices keep lines of latitude curved around the pole.
    projected = transform(area.segmentize(.8), polar_xy, interleaved=False)
    return dict(view=projected.bounds, path=path_data(projected), label=polar_xy(*label))


continents = []
for key, spec in regions.items():
    geom = union_all(land[key]).simplify(.075, preserve_topology=True)
    entry = dict(id=key, name=spec["name"], label=spec["label"], view=spec["view"],
                 path=path_data(geom), regions=[])
    if key == "antarctica":
        polar = dict(id=key, name=entry["name"], regions=[], **polar_area(geom, spec["label"]))
    remaining = geom
    areas = []
    definitions = spec["regions"]
    for slug, name, label, mask in definitions[:-1]:
        clip = Polygon(mask)
        if slug == "nubia":
            clip = clip.union(sudan)
        area = remaining.intersection(clip)
        areas.append(area)
        remaining = remaining.difference(clip)

    # Small detached islands and boundary fragments belong with the nearby
    # mainland region. Keep Pacific island groups and polar sectors intact.
    pieces = list(polygons(remaining))
    mainland = max(pieces, key=lambda p: p.area)
    areas.append(mainland)
    for part in pieces:
        if part is mainland:
            continue
        i = len(areas) - 1
        if key not in ("oceania", "antarctica"):
            pt = part.representative_point()
            def distance(index):
                lon, lat = definitions[index][2]
                return ((pt.x-lon)*cos(radians(lat)))**2 + (pt.y-lat)**2
            i = min(range(len(areas)), key=distance)
        areas[i] = areas[i].union(part)

    for (slug, name, label, _), area in zip(definitions, areas):
        parts = list(polygons(area))
        assert parts, (key, slug)
        # Keep minor overseas islands on the map without zooming a mainland
        # region out to an ocean-wide view.
        largest = max(p.area for p in parts)
        focus = union_all([p for p in parts if p.area >= largest*.01])
        if key == "oceania" or key == "antarctica":
            focus = area
        entry["regions"].append(dict(id=slug, name=name, label=label,
                                     view=focus.bounds, path=path_data(area)))
        if key == "antarctica":
            polar["regions"].append(dict(id=slug, name=name, **polar_area(area, label)))
    continents.append(entry)

rivers = []
for feature in json.loads(Path(sys.argv[2]).read_text())["features"]:
    p = feature["properties"]
    if p.get("scalerank", 9) > 4:
        continue
    geom = shape(feature["geometry"]).simplify(.08)
    lines = geom.geoms if geom.geom_type == "MultiLineString" else [geom]
    for line in lines:
        rivers.append("M" + coordinates(line.coords))

OUT.mkdir(parents=True, exist_ok=True)
(OUT / "geography.json").write_text(json.dumps(
    dict(continents=continents, antarctica=polar, rivers="".join(rivers)), ensure_ascii=False, separators=(",", ":")))
with Image.open(sys.argv[3]) as original:
    relief = original.convert("RGB").resize((4800, 2400), Image.Resampling.LANCZOS)
relief = ImageEnhance.Contrast(relief).enhance(1.35)
parchment = ImageOps.colorize(ImageOps.grayscale(relief), "#574a3b", "#f4e3b1")
tinted = Image.blend(parchment, relief, .32)
tinted.save(OUT / "relief.webp", quality=86)
y, x = np.mgrid[0:768, 0:768]
px, py = (x + .5)/12 - 32, 32 - (y + .5)/12
lon, lat = np.degrees(np.arctan2(px, py)), np.hypot(px, py) - 90
row = np.clip(((90-lat)/180*tinted.height).astype(int), 0, tinted.height-1)
col = (((lon+180)/360*tinted.width).astype(int)) % tinted.width
Image.fromarray(np.asarray(tinted)[row, col]).save(OUT / "polar.webp", quality=85)
