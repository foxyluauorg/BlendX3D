"""Decode the JNI cube independently of the Rust encoder."""
import json
from pathlib import Path
import struct
import sys

data = Path(sys.argv[1]).read_bytes()
magic, version, size, length, kind = struct.unpack_from("<4sIII4s", data)
assert (magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON")
assert length % 4 == 0
doc = json.loads(data[20:20+length])
size, kind = struct.unpack_from("<I4s", data, 20+length)
binary = data[28+length:]
assert kind == b"BIN\0" and size == len(binary) == doc["buffers"][0]["byteLength"]
assert doc["materials"][0]["pbrMetallicRoughness"]["baseColorFactor"] == [0.8, 0.2, 0.1, 1]


def decode(index):
    accessor = doc["accessors"][index]
    view = doc["bufferViews"][accessor["bufferView"]]
    start = view.get("byteOffset", 0)
    end = start + view["byteLength"]
    assert start % 4 == 0 and end <= len(binary)
    fmt = {5126: "<3f", 5123: "<H", 5125: "<I"}[accessor["componentType"]]
    values = list(struct.iter_unpack(fmt, binary[start:end]))
    assert len(values) == accessor["count"]
    return values


prim = doc["meshes"][0]["primitives"][0]
positions = decode(prim["attributes"]["POSITION"])
normals = decode(prim["attributes"]["NORMAL"])
indices = [i for i, in decode(prim["indices"])]
assert len(positions) == len(normals) == 24 and len(indices) == 36
assert len(set(positions)) == 8 and len(set(normals)) == 6
assert set(indices) == set(range(24))
for pos, normal in zip(positions, normals):
    assert all(abs(v) == 1 for v in pos)
    assert sum(v*v for v in normal) == 1
    assert sum(v*n for v, n in zip(pos, normal)) == 1
print("Rust GLB validated: 12 triangles, 24 split vertices, outward normals, PBR color")
