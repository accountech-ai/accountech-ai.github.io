#!/usr/bin/env python3
"""Fetch the real routes for the EY lecture page map once, into src/data/ey-route.json.

    python3 scripts/ey-route.py

Routing: FOSSGIS OSRM (routing.openstreetmap.de), OpenStreetMap data.
src/pages/ey/index.astro imports the JSON, so the page never calls
a router itself. Re-run only if a point moves.
"""
import json, pathlib, subprocess

HERE = pathlib.Path(__file__).resolve().parent
UA = {"User-Agent": "accountech-site-build/1.0"}

# coordinates from Nominatim / OSM (22.11.2026, the same points as the old /rsvp page)
P = {
    "reichman": (32.17625, 34.83709),   # אוניברסיטת רייכמן, OSM
    "ey":       (32.07728, 34.79335),   # מידטאון TLV, דרך מנחם בגין 144, OSM relation 19933969
    "hashalom": (32.07356, 34.79316),   # תחנת תל אביב השלום
    "herzliya": (32.16324, 34.81834),   # תחנת רכבת הרצליה
}

LEGS = [
    ("car",  "car",  "reichman", "ey"),
    ("walk_tlv", "foot", "hashalom", "ey"),
    ("walk_hrz", "foot", "reichman", "herzliya"),
]


def route(profile, a, b):
    (la, lo), (lb, lob) = P[a], P[b]
    url = (f"https://routing.openstreetmap.de/routed-{profile}/route/v1/driving/"
           f"{lo},{la};{lob},{lb}?overview=full&geometries=geojson")
    # curl, not urllib: both Pythons on this Mac fail the TLS handshake with this host
    j = json.loads(subprocess.run(["curl", "-sf", "-A", UA["User-Agent"], url],
                                  check=True, capture_output=True, timeout=40).stdout)
    rt = j["routes"][0]
    line = [[round(y, 5), round(x, 5)] for x, y in rt["geometry"]["coordinates"]]
    return {"km": round(rt["distance"] / 1000, 1), "min": round(rt["duration"] / 60), "line": line}


def main():
    out = {"points": P, "source": "OpenStreetMap · OSRM (routing.openstreetmap.de)"}
    for key, profile, a, b in LEGS:
        out[key] = route(profile, a, b)
        print(key, out[key]["km"], "km", out[key]["min"], "min", len(out[key]["line"]), "pts")
    (HERE.parent / "src" / "data" / "ey-route.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
