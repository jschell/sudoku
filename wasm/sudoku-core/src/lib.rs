#![no_std]
// A deterministic port of engine/uniqueness.js for standard 9x9 only.
// Fixed scratch storage: no allocator, imports, WASI, clocks or host callbacks.
use core::panic::PanicInfo;
#[panic_handler]
fn panic(_: &PanicInfo) -> ! { core::arch::wasm32::unreachable() }
static mut INPUT: [u8;81] = [0;81];
static mut FIRST: [u8;81] = [0;81];
static mut VALS: [[u8;81];82] = [[0;81];82];
static mut CANDS: [[u16;81];82] = [[0;81];82];
const ALL:u16=511;
// Compile-time standard geometry. The JS reference already uses cached peer/unit
// lists; avoid rescanning 81 cells and recomputing row/box arithmetic per assignment.
const fn peer(a:usize,b:usize)->bool {a!=b&&(a/9==b/9||a%9==b%9||(a/27==b/27&&a%9/3==b%9/3))}
const fn make_peers()->[[u8;20];81] {
 let mut peers=[[0;20];81];let mut a=0;
 while a<81 {let(mut b,mut n)=(0,0);while b<81 {if peer(a,b){peers[a][n]=b as u8;n+=1;}b+=1;}a+=1;}peers
}
const fn make_units()->[[u8;9];27] {
 let mut units=[[0;9];27];let mut u=0;
 while u<27 {let mut i=0;while i<9 {units[u][i]=(if u<9 {u*9+i} else if u<18 {i*9+u-9} else {let b=u-18;(b/3*3+i/3)*9+b%3*3+i%3})as u8;i+=1;}u+=1;}units
}
const PEERS:[[u8;20];81]=make_peers();
const UNITS:[[u8;9];27]=make_units();
fn cell(u:usize,i:usize)->usize {UNITS[u][i] as usize}
unsafe fn assign(d:usize,c:usize,v:u8) {VALS[d][c]=v;CANDS[d][c]=0;let clear=!(1u16<<(v-1));for p in PEERS[c] {CANDS[d][p as usize]&=clear;}}
unsafe fn propagate(d:usize)->bool {
 loop {
 let mut changed=false;
 for c in 0..81 {if VALS[d][c]==0 {let m=CANDS[d][c];if m==0{return false;}if m&(m-1)==0 {assign(d,c,(m.trailing_zeros()+1)as u8);changed=true;}}}
 for u in 0..27 {
 let(mut placed,mut once,mut twice)=(0u16,0u16,0u16);
 for i in 0..9 {let c=cell(u,i);let v=VALS[d][c];if v!=0 {let b=1u16<<(v-1);if placed&b!=0{return false;}placed|=b;}else {let m=CANDS[d][c];twice|=once&m;once|=m;}}
 if placed|once!=ALL{return false;}let mut hidden=once&!twice&!placed;
 while hidden!=0 {let b=hidden&hidden.wrapping_neg();hidden^=b;for i in 0..9 {let c=cell(u,i);if VALS[d][c]==0&&CANDS[d][c]&b!=0 {assign(d,c,(b.trailing_zeros()+1)as u8);changed=true;break;}}}
 }
 if !changed{return true;}
 }
}
unsafe fn search(d:usize,limit:u32,count:&mut u32)->bool {
 if !propagate(d){return false;}
 let(mut best,mut n)=(81,10);
 for c in 0..81 {if VALS[d][c]==0 {let k=CANDS[d][c].count_ones();if k<n {n=k;best=c;if k==2{break;}}}}
 if best==81 {*count+=1;if *count==1 {FIRST=VALS[d];}return *count>=limit;}
 let m=CANDS[d][best];for digit in 1..=9 {if m&(1<<(digit-1))!=0 {VALS[d+1]=VALS[d];CANDS[d+1]=CANDS[d];assign(d+1,best,digit);if search(d+1,limit,count){return true;}}}false
}
#[no_mangle] pub extern "C" fn abi_version()->u32 {1}
#[no_mangle] pub extern "C" fn input_ptr()->*mut u8 {core::ptr::addr_of_mut!(INPUT).cast()}
#[no_mangle] pub extern "C" fn solution_ptr()->*const u8 {core::ptr::addr_of!(FIRST).cast()}
// Return -1 for invalid ABI input. A contradictory board is valid input with zero solutions.
#[no_mangle] pub unsafe extern "C" fn count_solutions(limit:u32)->i32 {
 if limit==0||limit>100{return -1;}
 FIRST=[0;81];CANDS[0]=[0;81];VALS[0]=INPUT;
 for c in 0..81 {if INPUT[c]>9{return -1;}}
 for c in 0..81 {let v=INPUT[c];let mut used=0u16;for p in PEERS[c] {let p=p as usize;if INPUT[p]!=0 {if v!=0&&v==INPUT[p]{return 0;}used|=1<<(INPUT[p]-1);}}if v==0 {CANDS[0][c]=ALL&!used;}}
 let mut count=0;search(0,limit,&mut count);count as i32
}
