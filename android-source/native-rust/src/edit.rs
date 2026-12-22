//! Classic editor numeric kernels. All operations are staged in fresh buffers.
use super::{cross, dot, positions, read, sub, vec3, write, Result, V};

fn plus(a: V, b: V) -> V {
    std::array::from_fn(|k| a[k] + b[k])
}
fn mul(a: V, b: f64) -> V {
    a.map(|v| v * b)
}
fn normal(a: V) -> V {
    let len = dot(a, a).sqrt();
    if len > 1e-7 {
        mul(a, 1. / len)
    } else {
        [0., 1., 0.]
    }
}
fn push(out: &mut Vec<f32>, v: V) {
    out.extend(v.map(|x| x as f32))
}

pub fn face(p: &[f32], amount: f32, inset: bool) -> Result<Vec<f32>> {
    let n = positions(p)?;
    if n < 3 || !amount.is_finite() {
        return Err("invalid face");
    }
    let center = mul(
        p.chunks_exact(3).map(vec3).fold([0.; 3], plus),
        1. / n as f64,
    );
    let a = vec3(p);
    let axis = normal(cross(sub(vec3(&p[3..]), a), sub(vec3(&p[6..]), a)));
    let mut out = Vec::with_capacity(p.len());
    for v in p.chunks_exact(3).map(vec3) {
        let delta = if inset {
            mul(sub(center, v), amount.clamp(0.05, 0.85) as f64)
        } else {
            mul(axis, amount as f64)
        };
        push(&mut out, plus(v, delta));
    }
    positions(&out)?;
    Ok(out)
}

pub fn interpolate(keys: &[f32], t: f32) -> Result<Vec<f32>> {
    if keys.len() != 18 || !t.is_finite() {
        return Err("expected two transform keys");
    }
    positions(keys)?;
    let t = t.clamp(0., 1.) as f64;
    let w = t * t * (3. - 2. * t);
    Ok((0..9)
        .map(|k| ((1. - w) * keys[k] as f64 + w * keys[k + 9] as f64) as f32)
        .collect())
}

#[derive(Clone, Copy)]
pub enum Brush {
    Draw,
    Grab,
    Inflate,
    Smooth,
    Crease,
}

// For smoothing, edges holds undirected vertex pairs, each listed once.
pub fn stroke(
    p: &[f32],
    normals: &[f32],
    edges: &[u32],
    brush: Brush,
    args: &[f32],
) -> Result<Vec<f32>> {
    let count = positions(p)?;
    if positions(normals)? != count || args.len() != 9 || args.iter().any(|x| !x.is_finite()) {
        return Err("invalid stroke");
    }
    let center = vec3(args);
    let delta = vec3(&args[3..]);
    let radius = args[6].max(0.05) as f64;
    let strength = args[7].clamp(0.01, 1.5) as f64;
    let sign = if args[8] > 0. { -1. } else { 1. };
    let mut sum = Vec::new();
    if matches!(brush, Brush::Smooth) {
        if edges.len() % 2 != 0 || edges.iter().any(|&i| i as usize >= count) {
            return Err("invalid edge");
        }
        sum.resize(count, ([0.; 3], 0usize));
        for edge in edges.chunks_exact(2) {
            for (a, b) in [(edge[0], edge[1]), (edge[1], edge[0])] {
                let data = &mut sum[a as usize];
                data.0 = plus(data.0, vec3(&p[b as usize * 3..]));
                data.1 += 1;
            }
        }
    }
    let vertices = || {
        p.chunks_exact(3)
            .map(vec3)
            .zip(normals.chunks_exact(3).map(vec3))
    };
    let mut area = [0.; 3];
    if matches!(brush, Brush::Draw) {
        for (v, n) in vertices() {
            let d = sub(center, v);
            if dot(d, d) < radius * radius {
                area = plus(area, n)
            }
        }
        area = normal(area);
    }
    let mut out = Vec::with_capacity(p.len());
    for (index, (v, n)) in vertices().enumerate() {
        let d = sub(center, v);
        let falloff = (1. - dot(d, d) / (radius * radius)).max(0.).powi(2);
        if falloff <= 1e-4 {
            push(&mut out, v);
            continue;
        }
        let weight = falloff * strength;
        let shift = match brush {
            Brush::Draw => mul(area, weight * 0.18 * sign),
            Brush::Grab => mul(delta, falloff * (0.6 + strength)),
            Brush::Inflate => mul(n, weight * 0.25 * sign),
            Brush::Crease => plus(mul(d, weight * 0.18), mul(n, -weight * 0.16 * sign)),
            Brush::Smooth => {
                let (total, num) = sum[index];
                if num == 0 {
                    [0.; 3]
                } else {
                    mul(sub(mul(total, 1. / num as f64), v), weight.min(0.8))
                }
            }
        };
        push(&mut out, plus(v, shift));
    }
    positions(&out)?;
    Ok(out)
}

/// # Safety
/// JNI supplies readable arrays for each given length and a separate output
/// allocation of capacity cap floats. No pointer survives this call.
#[no_mangle]
pub unsafe extern "C" fn bxrust_edit(
    op: i32,
    p: *const f32,
    np: usize,
    n: *const f32,
    nn: usize,
    e: *const u32,
    ne: usize,
    a: *const f32,
    na: usize,
    out: *mut f32,
    cap: usize,
) -> i32 {
    let run = || -> Result<()> {
        let p = unsafe { read(p, np)? };
        let args = unsafe { read(a, na)? };
        let value = *args.first().ok_or("missing parameter")?;
        let result = match op {
            0 | 1 => face(p, value, op == 1)?,
            2 => interpolate(p, value)?,
            10..=14 => {
                let brush = match op {
                    10 => Brush::Draw,
                    11 => Brush::Grab,
                    12 => Brush::Inflate,
                    13 => Brush::Smooth,
                    _ => Brush::Crease,
                };
                stroke(
                    p,
                    unsafe { read(n, nn)? },
                    unsafe { read(e, ne)? },
                    brush,
                    args,
                )?
            }
            _ => return Err("unknown edit"),
        };
        if result.len() != cap {
            return Err("wrong output size");
        }
        unsafe { write(out, cap)? }.copy_from_slice(&result);
        Ok(())
    };
    run().is_ok() as i32
}
#[cfg(test)]
mod tests {
    use super::*;
    const FACE: [f32; 12] = [0., 0., 0., 1., 0., 0., 1., 1., 0., 0., 1., 0.];
    #[test]
    fn face_positions() {
        assert_eq!(&face(&FACE, 0.5, false).unwrap()[..3], &[0., 0., 0.5]);
        assert_eq!(&face(&FACE, 0.5, true).unwrap()[..3], &[0.25, 0.25, 0.]);
        assert!(face(&FACE[..6], 0.1, true).is_err());
    }
    #[test]
    fn transforms() {
        let mut keys = [0.; 18];
        keys[9..].fill(32.);
        for (t, x) in [(-1., 0.), (0.25, 5.), (0.5, 16.), (1., 32.)] {
            assert_eq!(interpolate(&keys, t).unwrap(), vec![x; 9])
        }
    }
    #[test]
    fn brushes() {
        let n = [0., 0., 1.].repeat(4);
        let a = [0., 0., 0., 1., 0., 0., 0.5, 1., 0.];
        for (brush, expected) in [
            (Brush::Draw, [0., 0., 0.18]),
            (Brush::Grab, [1.6, 0., 0.]),
            (Brush::Inflate, [0., 0., 0.25]),
            (Brush::Smooth, [0.4, 0.4, 0.]),
            (Brush::Crease, [0., 0., -0.16]),
        ] {
            let p = stroke(&FACE, &n, &[0, 1, 0, 3], brush, &a).unwrap();
            assert_eq!(p[..3], expected);
            assert_eq!(p[3..], FACE[3..]);
        }
        assert!(stroke(&FACE, &n, &[0, 8], Brush::Smooth, &a).is_err());
    }
}
