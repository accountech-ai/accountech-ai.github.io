#!/usr/bin/env python3
"""Fetch the real routes for the Bridgewise page map once, into src/data/bridgewise-route.json.

    python3 scripts/bridgewise-route.py

Routing: FOSSGIS OSRM (routing.openstreetmap.de), OpenStreetMap data.
src/pages/bridgewise/index.astro imports the JSON, so the page never calls
a router itself. Re-run only if a point moves.
"""
import json, pathlib, subprocess

HERE = pathlib.Path(__file__).resolve().parent
UA = {"User-Agent": "accountech-site-build/1.0"}

# coordinates from Nominatim / OSM (13.12.2026)
P = {
    "reichman": (32.17625, 34.83709),   # אוניברסיטת רייכמן, OSM
    "bw":       (32.08629, 34.80454),   # מגדל ONE, אבא הלל 21 רמת גן, OSM way 1413824344
    "savidor":  (32.08424, 34.79831),   # תחנת תל אביב סבידור מרכז, OSM node 2930618402
    "herzliya": (32.16324, 34.81834),   # תחנת רכבת הרצליה
}

LEGS = [
    ("car",  "car",  "reichman", "bw"),
    ("walk_tlv", "foot", "savidor", "bw"),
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
    (HERE.parent / "src" / "data" / "bridgewise-route.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
