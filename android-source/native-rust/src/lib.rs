//! BlendX3D Rust geometry kernel, phase 3. No external crates.
//! Safe algorithms; raw pointers are confined to the C ABI boundary.
#![deny(unsafe_op_in_unsafe_fn)]
use std::collections::{HashMap, HashSet};
use std::slice;
pub mod export;
pub mod edit;

type Result<T> = std::result::Result<T, &'static str>;
pub type Topology = [i32; 12];

fn positions(p: &[f32]) -> Result<usize> {
    if p.len() % 3 != 0 || p.iter().any(|x| !x.is_finite()) {
        return Err("invalid positions");
    }
    if p.len() / 3 > i32::MAX as usize { return Err("too many vertices"); }
    Ok(p.len() / 3)
}

fn root(parent: &mut [u32], mut x: usize) -> usize {
    while parent[x] as usize != x {
        let next = parent[x] as usize;
        parent[x] = parent[next];
        x = parent[x] as usize;
    }
    x
}

pub fn analyze_poly(p: &[f32], starts: &[u32], indices: &[u32]) -> Result<Topology> {
    let nv = positions(p)?;
    if indices.len() > i32::MAX as usize { return Err("too many indices"); }
    if starts.is_empty() {
        if !indices.is_empty() { return Err("indices without face offsets"); }
    } else if starts[0] != 0 || starts.last().copied() != Some(indices.len() as u32) {
        return Err("invalid face offsets");
    }
    if starts.windows(2).any(|s| s[1] < s[0] || s[1] as usize > indices.len() || s[1] - s[0] < 3) {
        return Err("invalid polygon");
    }
    if indices.iter().any(|&v| v as usize >= nv) { return Err("index out of range"); }

    // One map rather than a directed map plus three half-edge arrays. We need
    // only edge counts and orientation for the public topology summary.
    let mut edges: HashMap<(u32,u32), (u32,i32)> = HashMap::new();
    let mut parent: Vec<u32> = (0..nv as u32).collect();
    let mut used = vec![false; nv];
    let mut counts = [0i32; 3];
    for s in starts.windows(2) {
        let face = &indices[s[0] as usize..s[1] as usize];
        // Avoid a heap allocation for the common triangle / quad case.
        if face.len() <= 8 {
            for (i, v) in face.iter().enumerate() {
                if face[i+1..].contains(v) { return Err("repeated vertex"); }
            }
        } else {
            let unique: HashSet<_> = face.iter().collect();
            if unique.len() != face.len() { return Err("repeated vertex"); }
        }
        counts[match face.len() {3 => 0, 4 => 1, _ => 2}] += 1;
        for (i, &a) in face.iter().enumerate() {
            let b = face[(i+1) % face.len()];
            let (key, sign) = if a < b { ((a,b),1) } else { ((b,a),-1) };
            let entry = edges.entry(key).or_insert((0,0));
            entry.0 += 1; entry.1 += sign;
            used[a as usize] = true;
            let ra = root(&mut parent, a as usize);
            let rb = root(&mut parent, b as usize);
            if ra != rb { parent[rb] = ra as u32; }
        }
    }
    let (mut boundary, mut nonmanifold) = (0,0);
    for &(count, orientation) in edges.values() {
        if count > 2 || (count == 2 && orientation != 0) { nonmanifold += 1; }
        else if count == 1 { boundary += 1; }
    }
    let mut components = 0;
    let mut vertices = 0;
    for (i, active) in used.into_iter().enumerate() {
        if active {
            vertices += 1;
            if root(&mut parent, i) == i { components += 1; }
        }
    }
    let faces = starts.len().saturating_sub(1) as i32;
    let edge_count = edges.len() as i32;
    let euler = i32::try_from(i64::from(vertices)-i64::from(edge_count)+i64::from(faces))
        .map_err(|_| "Euler characteristic overflow")?;
    Ok([vertices,edge_count,faces,counts[0],counts[1],counts[2],boundary,nonmanifold,
        components,euler,(faces>0 && boundary==0 && nonmanifold==0) as i32,(nonmanifold==0) as i32])
}

// Spatial-grid weld matching the old first-nearby representative policy.
// Full cell keys avoid accidental hash collisions. f64 keeps cell and distance
// calculations defined even for very large/small but finite f32 inputs.
fn weld(p: &[f32], eps: f32) -> Result<(Vec<f32>,Vec<u32>)> {
    let n = positions(p)?;
    let eps = f64::from(eps);
    let mut output: Vec<f32> = Vec::new();
    let mut remap = Vec::with_capacity(n);
    let mut grid: HashMap<(i64,i64,i64), Vec<u32>> = HashMap::new();
    for v in p.chunks_exact(3) {
        let cell = |x:f32| -> Result<i64> {
            let c = (f64::from(x)/eps).floor();
            if c <= i64::MIN as f64 || c >= i64::MAX as f64 { Err("weld cell overflow") }
            else { Ok(c as i64) }
        };
        let (x,y,z)=(cell(v[0])?,cell(v[1])?,cell(v[2])?);
        let mut found=None;
        'search: for dx in -1..=1 { for dy in -1..=1 { for dz in -1..=1 {
            let Some(ids)=grid.get(&(x+dx,y+dy,z+dz)) else {continue};
            for &id in ids {
                let k=id as usize*3;
                let distance=(0..3).map(|i| (f64::from(v[i])-f64::from(output[k+i])).powi(2)).sum::<f64>();
                if distance<=eps*eps { found=Some(id); break 'search; }
            }
        }}}
        let id=match found { Some(id)=>id, None=>{
            let id=(output.len()/3) as u32;
            output.extend_from_slice(v);
            grid.entry((x,y,z)).or_default().push(id);
            id
        }};
        remap.push(id);
    }
    Ok((output,remap))
}

pub fn analyze_triangles(p: &[f32], indices: Option<&[u32]>, eps: f32) -> Result<Topology> {
    let n=positions(p)?;
    if n==0 || !eps.is_finite() {return Err("invalid triangle mesh");}
    let generated;
    let indices=match indices {Some(i)=>i,None=>{generated=(0..n as u32).collect::<Vec<_>>(); &generated}};
    if indices.len()%3!=0 || indices.len()>i32::MAX as usize || indices.iter().any(|&i| i as usize>=n) {
        return Err("invalid triangle indices");
    }
    let welded = if eps > 0.0 { Some(weld(p,eps)?) } else { None };
    let p = welded.as_ref().map_or(p, |(positions, _)| positions.as_slice());
    let mut starts=vec![0];
    let mut faces=Vec::with_capacity(indices.len());
    for t in indices.chunks_exact(3) {
        let map=|x:u32| welded.as_ref().map_or(x, |(_,remap)| remap[x as usize]);
        let (a,b,c)=(map(t[0]),map(t[1]),map(t[2]));
        if a==b || b==c || a==c {continue;}
        faces.extend_from_slice(&[a,b,c]); starts.push(faces.len() as u32);
    }
    analyze_poly(p,&starts,&faces)
}

pub fn cull(vp:&[f32], boxes:&[f32], output:&mut [u8]) -> Result<()> {
    if vp.len()!=16 || boxes.len()%6!=0 || boxes.len()/6!=output.len() || vp.iter().chain(boxes).any(|x|!x.is_finite()) {
        return Err("invalid frustum input");
    }
    let mut planes=[[0.0f32;4];6];
    for axis in 0..3 { for col in 0..4 {
        planes[axis*2][col]=vp[col*4+3]+vp[col*4+axis];
        planes[axis*2+1][col]=vp[col*4+3]-vp[col*4+axis];
    }}
    for (bb,visible) in boxes.chunks_exact(6).zip(output.iter_mut()) {
        if (0..3).any(|i|bb[i]>bb[i+3]) {return Err("invalid AABB");}
        *visible=u8::from(planes.iter().all(|plane| {
            let [a,b,c,d]=*plane;
            a*bb[if a>=0.0 {3}else{0}]+b*bb[if b>=0.0 {4}else{1}]+c*bb[if c>=0.0 {5}else{2}]+d>=0.0
        }));
    }
    Ok(())
}

type V=[f64;3];
fn sub(a:V,b:V)->V {[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
fn cross(a:V,b:V)->V {[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
fn dot(a:V,b:V)->f64 {a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
fn vec3(p:&[f32])->V {[p[0] as f64,p[1] as f64,p[2] as f64]}
pub fn pick(o:&[f32],d:&[f32],p:&[f32],i:&[u32])->Result<Option<(f32,u32)>>{
    let n=positions(p)?;
    if o.len()!=3 || d.len()!=3 || i.len()%3!=0 || i.len()>i32::MAX as usize || i.iter().any(|&v| v as usize>=n)
        || o.iter().chain(d).any(|v|!v.is_finite()) {return Err("invalid ray input");}
    let (o,d)=(vec3(o),vec3(d));
    let mut best=f64::INFINITY;
    let mut hit=None;
    let vertex=|v:u32|vec3(&p[v as usize*3..]);
    for (index,tri) in i.chunks_exact(3).enumerate() {
        let a=vertex(tri[0]);
        let (e1,e2)=(sub(vertex(tri[1]),a),sub(vertex(tri[2]),a));
        let pv=cross(d,e2); let det=dot(e1,pv);
        if det.abs()<1e-12 {continue;}
        let s=sub(o,a); let u=dot(s,pv)/det;
        if !(0.0..=1.0).contains(&u){continue;}
        let q=cross(s,e1); let v=dot(d,q)/det;
        if v<0.0 || u+v>1.0 {continue;}
        let t=dot(e2,q)/det;
        if t>1e-9 && t<best && t<=f32::MAX as f64 {best=t;hit=Some((t as f32,index as u32));}
    }
    Ok(hit)
}

// C ABI: caller owns all buffers, lengths are element counts, and mutable
// outputs must not overlap inputs. 0=invalid, 1=success; pick returns 2=miss.
// Zero-length inputs may be null. All nonempty buffers must be valid/aligned.
unsafe fn read<'a,T>(ptr:*const T,len:usize)->Result<&'a [T]>{
    if len==0 {return Ok(&[]);}
    if ptr.is_null() || (ptr as usize)%std::mem::align_of::<T>()!=0 || len>isize::MAX as usize/std::mem::size_of::<T>() {return Err("invalid buffer");}
    Ok(unsafe{slice::from_raw_parts(ptr,len)})
}
unsafe fn write<'a,T>(ptr:*mut T,len:usize)->Result<&'a mut [T]>{
    if len==0 {return Ok(&mut []);}
    if ptr.is_null() || (ptr as usize)%std::mem::align_of::<T>()!=0 || len>isize::MAX as usize/std::mem::size_of::<T>() {return Err("invalid buffer");}
    Ok(unsafe{slice::from_raw_parts_mut(ptr,len)})
}
#[no_mangle]
pub unsafe extern "C" fn bxrust_analyze_poly(p:*const f32,np:usize,s:*const u32,ns:usize,i:*const u32,ni:usize,out:*mut i32)->i32{
    let run=|| -> Result<()> {unsafe{write(out,12)?.copy_from_slice(&analyze_poly(read(p,np)?,read(s,ns)?,read(i,ni)?)?)};Ok(())};
    run().is_ok() as i32
}
#[no_mangle]
pub unsafe extern "C" fn bxrust_analyze_triangles(p:*const f32,np:usize,i:*const u32,ni:usize,indexed:i32,eps:f32,out:*mut i32)->i32{
    let run=|| -> Result<()> { unsafe {
        let indices=if indexed==0 {None}else{Some(read(i,ni)?)};
        write(out,12)?.copy_from_slice(&analyze_triangles(read(p,np)?,indices,eps)?);
    } Ok(())};
    run().is_ok() as i32
}
#[no_mangle]
pub unsafe extern "C" fn bxrust_cull(vp:*const f32,b:*const f32,nb:usize,out:*mut u8)->i32{
    let run=|| -> Result<()> {unsafe{cull(read(vp,16)?,read(b,nb)?,write(out,nb/6)?)}};
    run().is_ok() as i32
}
#[no_mangle]
pub unsafe extern "C" fn bxrust_pick(o:*const f32,d:*const f32,p:*const f32,np:usize,i:*const u32,ni:usize,t:*mut f32,tri:*mut u32)->i32{
    let run=|| -> Result<i32> {unsafe {
        if let Some((distance,index))=pick(read(o,3)?,read(d,3)?,read(p,np)?,read(i,ni)?)? {
            write(t,1)?[0]=distance;write(tri,1)?[0]=index;Ok(1)
        } else {Ok(2)}
    }};
    run().unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    const CUBE:[f32;24]=[-1.,-1.,-1.,1.,-1.,-1.,1.,1.,-1.,-1.,1.,-1.,-1.,-1.,1.,1.,-1.,1.,1.,1.,1.,-1.,1.,1.];
    const FS:[u32;7]=[0,4,8,12,16,20,24];
    const FI:[u32;24]=[0,3,2,1,4,5,6,7,0,1,5,4,2,3,7,6,1,2,6,5,0,4,7,3];
    #[test] fn closed_cube(){assert_eq!(analyze_poly(&CUBE,&FS,&FI).unwrap(),[8,12,6,0,6,0,0,0,1,2,1,1]);}
    #[test] fn open_face(){assert_eq!(analyze_poly(&CUBE,&[0,4],&[0,1,2,3]).unwrap(),[4,4,1,0,1,0,4,0,1,1,0,1]);}
    #[test] fn invalid_offsets(){assert!(analyze_poly(&CUBE,&[0,100,3],&[0,1,2]).is_err());}
    #[test] fn repeated_vertex(){assert!(analyze_poly(&CUBE,&[0,4],&[0,1,2,0]).is_err());}
    #[test] fn negative_signed_index(){assert!(analyze_poly(&CUBE,&[0,3],&[0,1,u32::MAX]).is_err());}
    #[test] fn same_direction(){let t=analyze_poly(&CUBE,&[0,3,6],&[0,1,2,0,1,3]).unwrap(); assert_eq!(t[7],1);assert_eq!(t[11],0);}
    #[test] fn triangle_weld(){let mut pos=Vec::new();let mut idx=Vec::new();for face in FI.chunks_exact(4){let b=(pos.len()/3) as u32;for &v in face {pos.extend_from_slice(&CUBE[v as usize*3..v as usize*3+3]);}idx.extend_from_slice(&[b,b+1,b+2,b,b+2,b+3]);}let welded=analyze_triangles(&pos,Some(&idx),1e-5).unwrap();assert_eq!(welded,[8,18,12,12,0,0,0,0,1,2,1,1]);assert_eq!(analyze_triangles(&pos,Some(&idx),0.).unwrap()[8],6);}
    #[test] fn empty_index_is_not_soup(){assert_eq!(analyze_triangles(&CUBE,Some(&[]),0.).unwrap()[2],0);assert!(analyze_triangles(&CUBE,None,0.).is_err());}
    #[test] fn finite_input(){assert!(analyze_poly(&[f32::NAN,0.,0.],&[],&[]).is_err());}
    #[test] fn frustum(){let vp=[1.,0.,0.,0.,0.,1.,0.,0.,0.,0.,1.,0.,0.,0.,0.,1.];let mut out=[0;2];cull(&vp,&[-0.5,-0.5,-0.5,0.5,0.5,0.5,2.,2.,2.,3.,3.,3.],&mut out).unwrap();assert_eq!(out,[1,0]);}
    #[test] fn closest_hit(){assert_eq!(pick(&[0.2,0.2,5.],&[0.,0.,-1.],&CUBE,&[0,3,2,0,2,1,4,5,6,4,6,7]).unwrap().unwrap().0,4.);assert!(pick(&[50.,50.,5.],&[0.,0.,-1.],&CUBE,&[0,3,2]).unwrap().is_none());}
    #[test] fn ffi_invalid_null(){unsafe{assert_eq!(bxrust_analyze_poly(std::ptr::null(),3,std::ptr::null(),0,std::ptr::null(),0,std::ptr::null_mut()),0);}}
}
