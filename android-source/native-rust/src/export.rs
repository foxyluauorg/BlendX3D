//! Native viewport mesh preparation and GLB 2.0 encoding.
use super::{analyze_poly, cross, dot, positions, read, sub, vec3, weld, Result, V};
use std::ffi::c_void;

pub enum Faces<'a> {
    Soup,
    Indexed(&'a [u32]),
    Polygons(&'a [u32], &'a [u32]),
}
fn point(p: &[f32], i: u32) -> V {
    vec3(&p[i as usize * 3..])
}
fn unit(n: V) -> Option<V> {
    let len = dot(n, n).sqrt();
    (len > 0.).then(|| n.map(|x| x / len))
}
fn bounds(p: &[f32]) -> ([f32; 3], [f32; 3]) {
    let (mut lo, mut hi) = ([f32::INFINITY; 3], [f32::NEG_INFINITY; 3]);
    for v in p.chunks_exact(3) {
        for a in 0..3 {
            lo[a] = lo[a].min(v[a]);
            hi[a] = hi[a].max(v[a]);
        }
    }
    (lo, hi)
}

// Project to the dominant plane. Keep source winding, including for concave quads.
fn clip(p: &[f32], face: &[u32], out: &mut Vec<u32>) -> Result<()> {
    if face.len() == 3 {
        out.extend_from_slice(face);
        return Ok(());
    }
    let mut n = [0.; 3];
    let origin = point(p, face[0]);
    for w in face[1..].windows(2) {
        let v = cross(sub(point(p, w[0]), origin), sub(point(p, w[1]), origin));
        for k in 0..3 {
            n[k] += v[k];
        }
    }
    let axis = (0..3)
        .max_by(|&a, &b| n[a].abs().total_cmp(&n[b].abs()))
        .unwrap();
    if n[axis] == 0. {
        return Err("zero area polygon");
    }
    let turn = |a, b, c| {
        let x = point(p, a);
        cross(sub(point(p, b), x), sub(point(p, c), x))[axis] * n[axis].signum()
    };
    let mut ring = face.to_vec();
    while ring.len() > 3 {
        let len = ring.len();
        let mut found = false;
        for j in 0..len {
            let (a, b, c) = (ring[j], ring[(j + 1) % len], ring[(j + 2) % len]);
            if turn(a, b, c) <= 0. {
                continue;
            }
            if ring.iter().any(|&v| {
                v != a
                    && v != b
                    && v != c
                    && turn(a, b, v) >= 0.
                    && turn(b, c, v) >= 0.
                    && turn(c, a, v) >= 0.
            }) {
                continue;
            }
            out.extend_from_slice(&[a, b, c]);
            ring.remove((j + 1) % len);
            found = true;
            break;
        }
        if !found {
            return Err("cannot triangulate polygon");
        }
    }
    if turn(ring[0], ring[1], ring[2]) <= 0. {
        return Err("invalid polygon winding");
    }
    out.extend_from_slice(&ring);
    Ok(())
}

#[derive(Default)]
struct Mesh {
    pos: Vec<f32>,
    normals: Vec<f32>,
    idx: Vec<u32>,
}
struct Cluster {
    id: u32,
    sum: V,
    normal: V,
}
fn prepare(p: &[f32], faces: Faces, crease: f32, mut eps: f32) -> Result<Mesh> {
    let count = positions(p)?;
    if count == 0 || !crease.is_finite() || !eps.is_finite() {
        return Err("invalid mesh parameters");
    }
    let mut tris = match faces {
        Faces::Soup => {
            if eps <= 0. {
                let (lo, hi) = bounds(p);
                let d = sub(vec3(&hi), vec3(&lo));
                eps = (dot(d, d).sqrt() * 1e-5).max(1e-6) as f32;
            }
            (0..count as u32).collect()
        }
        Faces::Indexed(i) => i.to_vec(),
        Faces::Polygons(s, i) => {
            analyze_poly(p, s, i)?;
            let mut t = Vec::new();
            for w in s.windows(2) {
                clip(p, &i[w[0] as usize..w[1] as usize], &mut t)?;
            }
            t
        }
    };
    if tris.is_empty() || tris.len() % 3 != 0 || tris.iter().any(|&i| i as usize >= count) {
        return Err("invalid triangle indices");
    }
    let welded;
    let p = if eps > 0. {
        let (v, map) = weld(p, eps)?;
        welded = v;
        for i in &mut tris {
            *i = map[*i as usize];
        }
        &welded[..]
    } else {
        p
    };
    let mut mesh = Mesh::default();
    let mut groups: Vec<Vec<Cluster>> = (0..p.len() / 3).map(|_| Vec::new()).collect();
    let threshold = (crease.clamp(0., 180.) as f64).to_radians().cos();
    for tri in tris.chunks_exact(3) {
        let a = point(p, tri[0]);
        let area = cross(sub(point(p, tri[1]), a), sub(point(p, tri[2]), a));
        let Some(normal) = unit(area) else { continue };
        for &i in tri {
            let list = &mut groups[i as usize];
            let hit = if crease <= 0. {
                None
            } else {
                list.iter_mut()
                    .find(|g| crease >= 180. || dot(g.normal, normal) >= threshold - 1e-12)
            };
            let id = if let Some(g) = hit {
                for j in 0..3 {
                    g.sum[j] += area[j];
                }
                g.normal = unit(g.sum).unwrap_or(normal);
                g.id
            } else {
                let id = (mesh.pos.len() / 3) as u32;
                let start = i as usize * 3;
                mesh.pos.extend_from_slice(&p[start..start + 3]);
                list.push(Cluster {
                    id,
                    sum: area,
                    normal,
                });
                id
            };
            mesh.idx.push(id);
        }
    }
    if mesh.idx.is_empty() {
        return Err("no usable triangles");
    }
    mesh.normals.resize(mesh.pos.len(), 0.);
    for g in groups.into_iter().flatten() {
        let start = g.id as usize * 3;
        mesh.normals[start..start + 3].copy_from_slice(&g.normal.map(|v| v as f32));
    }
    Ok(mesh)
}

fn encode(m: &Mesh, material: [f32; 6]) -> Result<Vec<u8>> {
    if material.iter().any(|x| !x.is_finite()) {
        return Err("invalid material");
    }
    let [r, g, b, a, metal, rough] = material.map(|x| x.clamp(0., 1.));
    let alpha = if a < 1. {
        r#","alphaMode":"BLEND""#
    } else {
        ""
    };
    let (lo, hi) = bounds(&m.pos);
    let vc = m.pos.len() / 3;
    let ic = m.idx.len();
    let small = vc < 65536;
    let ty = if small { 5123 } else { 5125 };
    let bytes = vc as u64 * 12;
    let off = bytes * 2;
    let indices = ic as u64 * if small { 2 } else { 4 };
    let size = (off + indices + 3) & !3;
    let mut json = format!(
        r#"{{"asset":{{"version":"2.0","generator":"BlendX3D Rust"}},"scene":0,
 "scenes":[{{"nodes":[0]}}],"nodes":[{{"mesh":0}}],
 "meshes":[{{"primitives":[{{"attributes":{{"POSITION":0,"NORMAL":1}},"indices":2,"material":0}}]}}],
 "materials":[{{"pbrMetallicRoughness":{{"baseColorFactor":[{r},{g},{b},{a}],"metallicFactor":{metal},"roughnessFactor":{rough}}},"doubleSided":true{alpha}}}],
 "accessors":[{{"bufferView":0,"componentType":5126,"count":{vc},"type":"VEC3","min":{lo:?},"max":{hi:?}}},
 {{"bufferView":1,"componentType":5126,"count":{vc},"type":"VEC3"}},
 {{"bufferView":2,"componentType":{ty},"count":{ic},"type":"SCALAR"}}],
 "bufferViews":[{{"buffer":0,"byteLength":{bytes},"target":34962}},
 {{"buffer":0,"byteOffset":{bytes},"byteLength":{bytes},"target":34962}},
 {{"buffer":0,"byteOffset":{off},"byteLength":{indices},"target":34963}}],
 "buffers":[{{"byteLength":{size}}}]}}"#
    );
    while json.len() % 4 != 0 {
        json.push(' ')
    }
    let total = 28 + json.len() as u64 + size;
    if total > i32::MAX as u64 {
        return Err("GLB exceeds Android array limit");
    }
    let mut out = Vec::with_capacity(total as usize);
    for word in [0x46546c67, 2, total as u32, json.len() as u32, 0x4e4f534a] {
        out.extend(word.to_le_bytes());
    }
    out.extend(json.as_bytes());
    out.extend((size as u32).to_le_bytes());
    out.extend(*b"BIN\0");
    for &v in m.pos.iter().chain(&m.normals) {
        out.extend(v.to_le_bytes())
    }
    for &i in &m.idx {
        if small {
            out.extend((i as u16).to_le_bytes())
        } else {
            out.extend(i.to_le_bytes())
        }
    }
    out.resize(total as usize, 0);
    Ok(out)
}

pub fn build_glb(
    p: &[f32],
    faces: Faces,
    crease: f32,
    eps: f32,
    material: [f32; 6],
) -> Result<Vec<u8>> {
    encode(&prepare(p, faces, crease, eps)?, material)
}

type Optimize = unsafe extern "C" fn(*mut u32, usize, usize);
type Emit = unsafe extern "C" fn(*mut c_void, *const u8, usize, i32);
/// # Safety
/// Inputs are valid borrowed arrays, mat has six floats. The synchronous
/// optimizer may only permute triangles. Emit must copy before returning.
/// Neither callback may unwind or retain pointers.
#[no_mangle]
pub unsafe extern "C" fn bxrust_glb(
    p: *const f32,
    np: usize,
    s: *const u32,
    ns: usize,
    i: *const u32,
    ni: usize,
    mode: i32,
    crease: f32,
    eps: f32,
    mat: *const f32,
    opt: Option<Optimize>,
    ctx: *mut c_void,
    emit: Emit,
) -> i32 {
    let result = (|| {
        let p = unsafe { read(p, np)? };
        let i = unsafe { read(i, ni)? };
        let mat = unsafe { read(mat, 6)? };
        let faces = match mode {
            0 => Faces::Soup,
            1 => Faces::Indexed(i),
            2 => Faces::Polygons(unsafe { read(s, ns)? }, i),
            _ => return Err("invalid mesh type"),
        };
        let mut mesh = prepare(p, faces, crease, eps)?;
        if let Some(reorder) = opt {
            unsafe { reorder(mesh.idx.as_mut_ptr(), mesh.idx.len(), mesh.pos.len() / 3) };
            // Restore first-use vertex order after cache optimization.
            let mut remap = vec![u32::MAX; mesh.pos.len() / 3];
            let mut sorted = Mesh::default();
            for i in &mut mesh.idx {
                let key = *i as usize;
                let slot = remap.get_mut(key).ok_or("invalid optimizer output")?;
                if *slot == u32::MAX {
                    *slot = (sorted.pos.len() / 3) as u32;
                    sorted
                        .pos
                        .extend_from_slice(&mesh.pos[key * 3..key * 3 + 3]);
                    sorted
                        .normals
                        .extend_from_slice(&mesh.normals[key * 3..key * 3 + 3]);
                }
                *i = *slot;
            }
            mesh.pos = sorted.pos;
            mesh.normals = sorted.normals;
        }
        encode(&mesh, mat.try_into().unwrap())
    })();
    match result {
        Ok(bytes) => {
            unsafe { emit(ctx, bytes.as_ptr(), bytes.len(), 1) };
            1
        }
        Err(msg) => {
            unsafe { emit(ctx, msg.as_ptr(), msg.len(), 0) };
            0
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    const P: [f32; 15] = [0., 0., 0., 2., 0., 0., 2., 2., 0., 1., 0.5, 0., 0., 2., 0.];
    #[test]
    fn concave_both_windings() {
        for f in [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0]] {
            let m = prepare(&P, Faces::Polygons(&[0, 5], &f), 40., 0.).unwrap();
            assert_eq!(m.idx.len(), 9);
            let area: f64 = m
                .idx
                .chunks_exact(3)
                .map(|t| {
                    let a = point(&m.pos, t[0]);
                    cross(sub(point(&m.pos, t[1]), a), sub(point(&m.pos, t[2]), a))[2].abs() / 2.
                })
                .sum();
            assert_eq!(area, 2.5);
            assert!(m
                .normals
                .chunks_exact(3)
                .all(|n| n[2] == if f[0] == 0 { 1. } else { -1. }));
        }
    }
    #[test]
    fn crease() {
        let p = [0., 0., 0., 1., 0., 0., 0., 1., 0., 0., 0., 1.];
        for (deg, count) in [(0., 6), (40., 6), (180., 4)] {
            let m = prepare(&p, Faces::Indexed(&[0, 1, 2, 1, 0, 3]), deg, 0.).unwrap();
            assert_eq!(m.pos.len(), count * 3);
            for n in m.normals.chunks_exact(3) {
                assert!((dot(vec3(n), vec3(n)) - 1.).abs() < 1e-6);
            }
        }
    }
    #[test]
    fn bad_mesh() {
        for f in [
            Faces::Soup,
            Faces::Indexed(&[]),
            Faces::Indexed(&[0, 1, 88]),
            Faces::Indexed(&[0, 0, 0]),
            Faces::Polygons(&[0, 30], &[0, 1, 2]),
        ] {
            assert!(prepare(&P, f, 30., 0.).is_err())
        }
        assert!(build_glb(&P[..9], Faces::Soup, 0., 0., [f32::NAN; 6]).is_err());
    }
    #[test]
    fn large_indices() {
        let mut m = Mesh::default();
        m.pos.resize(65536 * 3, 0.);
        m.normals.resize(m.pos.len(), 0.);
        m.idx = vec![0, 1, 65535];
        let glb = encode(&m, [1.; 6]).unwrap();
        assert_eq!(&glb[glb.len() - 4..], &65535u32.to_le_bytes());
    }
}
