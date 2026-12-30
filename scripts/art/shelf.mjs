// A reading corner in Durgapur. Coordinates are local to the 256 × 206 crop.
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const W = 640, H = 250;
const hash = (x, y) => Math.abs(Math.sin(x * 127.1 + y * 311.7) * 43758.5453) % 1;

function draw(night) {
  const out = new Uint8Array(W * H * 4);
  const ink = 0x302536, dark = 0x54303a, wood = 0x965035, honey = 0xcc7945, gold = 0xffbc62, ivory = 0xffedbc;
  const books = [0xb34939,0x30787a,0xe99839,0x375480,0xb95a49,0xdabb87,0x6b8653,0x843a50,0x498da1];
  let glow = false;
  function dot(x,y,c,light=1) {
    x = Math.round(x);
    y = Math.round(y + 8 - x / 8);
    if (x < 0 || x >= 256 || y < 0 || y >= 206) throw new RangeError(`Outside shelf crop at ${x},${y}`);
    const rgb = [c>>16, c>>8&255, c&255];
    const warm = Math.max(0,1-Math.hypot(x-124,y-64)/103) ** 1.6;
    const cool = Math.max(0,1-Math.hypot(x-172,y-107)/52);
    const tone = rgb.map((v,k) => {
      if (night && !glow) return Math.min(255,Math.round([8,10,23][k] + v*light*([.31,.38,.57][k]+warm*[1.55,1.03,.41][k]+cool*[.15,.48,.62][k])));
      return Math.min(255,Math.round(v*light));
    });
    out.set([...tone,255], ((22+y)*W+192+x)*4);
  }
  function rect(x,y,w,h,c,l) {
    for(let i=0;i<w;i++) for(let j=0;j<h;j++) dot(x+i,y+j,c,l);
  }
  function oval(x,y,w,h,c,l) {
    for(let j=-h;j<=h;j++) {
      const r = Math.round(w*Math.sqrt(1-(j/h)**2));
      rect(x-r,y+j,r*2+1,1,c,l);
    }
  }
  function block(x,y,w,h,d,c) {
    for(let i=d;i>0;i--) {
      rect(x-i,y-i,w,1,c,1.33);
      rect(x-i,y-i,1,h,c,.58);
    }
    rect(x,y,w,h,c);
    rect(x,y,w,1,c,1.23);
    rect(x,y+h-1,w,1,c,.7);
  }
  // Red oxide over a cut brick foundation.
  block(31,182,224,19,30,0xc49778);
  for(let row=0;row<3;row++) for(let x=0;x<224;x++) {
    const u=x+row%2*8;
    if(u%16) rect(31+x,185+row*5,1,4,0xa1473d,.8+hash(u>>4,row)*.45);
  }
  for(let i=0;i<30;i++) for(let row=0;row<3;row++) {
    if((i+row*4)%8) rect(1+i,155+i+row*5,1,4,dark);
  }
  for(let z=0;z<31;z++) {
    rect(1+z,152+z,224,1,0xb84c3d,1+hash(z,7)*.09);
    if(z===4||z===26) rect(6+z,152+z,214,1,ink);
    if(z>4&&z<26) for(const x of [6,219]) dot(x+z,152+z,ink);
  }
  // Teal plaster and a timber window overlooking the steel works.
  block(111,29,111,124,5,0x659890);
  rect(111,30,110,3,0x507875);
  block(113,147,111,8,2,wood);
  block(145,38,65,45,3,wood);
  glow=true;
  rect(148,41,59,39,night?0x304674:0x91cce2);
  oval(191,50,5,5,night?0xffedbd:0xfff2cf);
  for(let i=0;i<30;i++) {
    const x=149+Math.floor(hash(i,4)*54);
    rect(x,43+Math.floor(hash(i,5)*13),night?1:4,1,night?0x91b7e2:0xc8e6e8);
  }
  for(const x of [155,162,182]) {
    rect(x,54+x%5,3,18,night?0x24304b:0x927275);
    for(let y=0;y<2;y++) rect(x,55+x%5+y*4,3,2,night?0x704453:ivory);
    for(let i=0;i<9;i++) oval(x+1+i,51+x%5-i/2,2,1,night?0x52618a:0xd4e6e3);
  }
  for(let x=148;x<207;x++) {
    const h=11+Math.floor(hash(x>>2,1)*6);
    rect(x,80-h,1,h,night?0x212743:0x537481);
    if(x%3===0) dot(x,68,night?gold:0xb8d0c9);
    rect(x,73,1,7,night?0x416386:0x6bb3c2);
    dot(x,74+hash(x,1)*4,night?0x8aa2b5:ivory);
  }
  glow=false;
  for(const x of [166,187]) rect(x,40,2,41,dark);
  rect(147,59,61,2,dark);
  block(144,83,70,4,4,honey);

  // Teak, with a shadow under each shelf and gilt bands on the bindings.
  block(18,52,95,111,14,wood);
  rect(21,55,89,102,ink);
  for(const y of [82,110,138]) {
    let x=22;
    while(x<108) {
      const w=x===65?7:Math.min(110-x,x<65?65-x:9,4+Math.floor(hash(x,y)*5));
      const h=x===65?22:14+Math.floor(hash(y,x)*10);
      const c=books[Math.floor(hash(x+3,y)*books.length)];
      rect(x,y-h,w-1,h,c);
      rect(x,y-h,1,h,c,1.26);
      rect(x,y-h,w-1,2,c,.68);
      rect(x,y-4,w-1,1,gold);
      if(w>=5) {
        rect(x+1,y-h+4,w-3,2,ivory);
        for(let j=7;j<h-6;j+=2) rect(x+2,y-h+j,1+Math.round(hash(j,x)),1,ivory,.84);
      }
      x+=w;
    }
    block(17,y,98,4,1,honey);
  }
  for(const x of [22,66]) {
    block(x,143,42,14,1,wood);
    rect(x+4,146,34,7,dark);
    rect(x+5,147,33,6,0xb46438);
    oval(x+21,150,3,1,gold);
  }
  block(16,158,100,6,2,wood);
  block(16,51,100,5,13,honey);
  block(15,47,102,5,14,wood);
  rect(15,48,102,1,gold);
  function plant(x,y) {
    for(let i=0;i<38;i++) {
      const dx=Math.round(hash(i,3)*30)-15, dy=Math.round(hash(i,7)*14)+6;
      for(let j=0;j<dy;j++) dot(x+dx*j/dy,y-j,0x365548);
      oval(x+dx,y-dy,4,3,[0x24524a,0x407847,0x8baa48,0x62904b][i%4],1-dx/60);
    }
    for(let j=0;j<14;j++) {
      const r=10-(j>>2);
      rect(x-r,y+j,r*2,1,0xd56639);
      rect(x-r,y+j,5,1,0x8a4038);
      dot(x+r-3,y+j,gold);
    }
    block(x-11,y,22,3,1,0xbb5434);
  }
  plant(32,29);
  for(let i=0;i<35;i++) {
    const x=20-Math.min(i,10)+Math.round(2*Math.sin(i/5));
    rect(x,30+i,2,1,0x355340);
    if(i%4===0) oval(x+(i%8?2:-2),30+i,2,3,i%8?0x669545:0x3c784a);
  }
  for(let j=0;j<3;j++) {
    const x=56+j%2*3;
    block(x,38-j*5,24,5,6,books[j]);
    rect(x+2,39-j*5,21,3,ivory);
  }
  // Mantel clock.
  oval(95,31,11,11,dark);
  oval(95,31,9,9,gold);
  oval(95,31,8,8,ivory);
  rect(94,25,1,7,ink);
  for(let i=0;i<5;i++) dot(95+i,31+i/2,ink);
  block(83,41,24,3,2,wood);
  oval(124,161,12,4,dark);
  rect(122,65,4,96,dark);
  rect(123,65,1,96,gold);
  glow=true;
  for(let i=0;i<22;i++) {
    const r=9+Math.floor(i/3);
    for(let j=-r;j<=r;j++) dot(124+j,58+i,night?0xffdf83:0xffab40,1.13-.36*Math.abs(j)/r-(j%4===0?.09:0));
  }
  oval(124,80,15,3,night?0xfff9b1:ivory);
  glow=false;
  // A chunky walnut television on its own low cabinet.
  for(const x of [145,208]) block(x,157,6,10,3,dark);
  block(140,137,79,22,11,wood);
  block(138,135,83,5,11,honey);
  rect(144,142,42,13,ink);
  for(let j=0;j<10;j++) rect(145+4*j,144+j%2,3,11-j%2,books[j%9]);
  block(188,142,28,13,1,honey);
  rect(199,147,7,2,dark);
  block(141,87,76,48,12,dark);
  rect(142,88,74,45,honey);
  rect(144,90,56,42,ink);
  rect(146,92,52,39,0x4a4251);
  rect(147,93,50,37,ink);
  rect(201,90,13,42,dark);
  for(const y of [97,109]) {
    oval(207,y,5,5,ink);
    oval(207,y,4,4,0xb59879);
    rect(206,y-4,2,8,dark);
  }
  for(let i=0;i<6;i++) rect(203,117+i*2,9,1,ink);
  glow=true;
  rect(203,130,2,1,0xff6831);
  rect(148,94,48,35,0x54b4d3);
  rect(148,105,48,12,0x9dddde);
  oval(180,104,6,6,0xffed9d);
  for(const x of [153,158,162,189]) oval(x,99+x%3,3,1,0xe8fff3);
  for(let i=0;i<48;i++) {
    const h=Math.round(8+4*Math.cos(i/5)+hash(i,6)*2);
    rect(148+i,118-h,1,h,0x347392);
    rect(148+i,119-h/2,1,Math.ceil(h/2),0x215665);
    rect(148+i,120,1,9,0x2992b1);
    dot(148+i,121+hash(i,5)*6,0x77d9d2);
  }
  for(let j=0;j<7;j+=2) rect(176+j%4,120+j,8-j,1,ivory);
  glow=false;
  // Woven floor mat and a deep green armchair.
  for(let i=0;i<18;i++) {
    rect(46+i,161+i,118,1,i%12===2||i%12===3?ivory:0xdf933f);
    for(let j=1;j<117;j+=9) dot(46+i+j+Math.abs(i%8-4),161+i,wood);
  }
  oval(99,169,35,5,dark);
  const pine=0x255158, teal=0x36766c, mint=0x65a580;
  for(const x of [74,123]) block(x,163,5,10,3,dark);
  block(66,119,60,44,7,pine);
  oval(96,118,30,8,teal);
  rect(68,118,56,29,teal);
  for(let i=0;i<4;i++) {
    const x=76+i*13;
    oval(x,128,6,15,0x418874);
    oval(x,129,1,1,pine);
  }
  block(75,153,51,15,9,pine);
  block(78,151,45,8,8,teal);
  rect(78,151,45,2,mint);
  for(const x of [69,121]) {
    block(x,143,12,21,10,pine);
    for(let i=10;i>0;i--) oval(x+5-i,143-i,6,5,teal);
    oval(x+5,143,6,6,teal);
    oval(x+5,141,5,3,mint);
  }
  for(let i=-10;i<=10;i++) {
    const r=11-Math.floor(Math.abs(i)*.42);
    rect(91-r+i*.31,134+i,r*2,1,0xe79836);
    for(let j=-r;j<r;j++) if((Math.abs(i)+Math.abs(j))%6===0) dot(91+j+i*.31,134+i,ivory);
  }
  plant(225,158);
  return out;
}
const chunk = (name, data) => { const b = Buffer.concat([Buffer.from(name), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
const png = d => { const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h.set([8, 6], 8); const rows = Buffer.alloc((W * 4 + 1) * H); for (let j = 0; j < H; j++) rows.set(d.subarray(j * W * 4, (j + 1) * W * 4), j * (W * 4 + 1) + 1); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); };
for (const night of [false, true]) writeFileSync(new URL(`../../public/art/shelf-${night ? 'night' : 'day'}.png`, import.meta.url), png(draw(night)));
