/* 过屿 diagram kit, part 1: road signs (v4, 2026-12-23: HOV, school, flagger, lane ends, divided highway, curve and the
   traffic lights re-traced from the handbook pictures by measuring each picture enlarged in Chrome; HOV 'Do Not Cross'
   added; the people come from the figure kit's 'slim' and 'block' sign builds. v3, 2026-12-22: people, lights and cars now come from the kit's figure,
   traffic-light and car pieces; v2, 2026-12-21)
   Redrawn as clean SVG to match the Ontario signs pictured in the Official MTO Driver's Handbook
   (ontario.ca, "Signs" and "Traffic lights" pages). For each sign the handbook picture is listed in SRC below,
   and prep/shots/signs-compare.html shows the handbook picture next to ours, with links.
   How it was matched: shape and aspect from the handbook picture (regular octagon, equilateral triangles,
   square diamonds, the 0.8 and 3:1 rectangles), then border, symbol position and text size by eye against
   the zoomed picture. The pictures themselves are not stored here.
   Built from reusable PARTS (shapes, symbols, frames) so later diagrams (cars, lanes, intersections)
   can reuse them. Every sign is a 100 x 100 SVG.

   KIT.sign(name)  returns an <svg> string, or '' for an unknown name.
   KIT.names()     lists every sign name (used by the tests).
   KIT.src(name)   the handbook picture and page the sign was matched to.
*/
(function(){
/* Colours: Ontario regulatory red, warning yellow, school-zone fluorescent yellow-green,
   temporary-conditions orange, slow-moving-vehicle orange and red, signal-housing yellow. */
var C = {red:'#c8102e', white:'#fff', black:'#111', yellow:'#ffcd00', school:'#c5e31a',
         orange:'#f68b1f', smvOrange:'#f7a440', smvRed:'#e0322b', green:'#00a651', amber:'#ffb200',
         signalRed:'#e8241c', housing:'#f2c12e', grey:'#555', blue:'#1f6fd1'};
var FONT = "font-family=\"'Roboto Condensed','Arial Narrow','Helvetica Neue',Arial,sans-serif\"";

function pts(a){ return a.map(function(p){ return (+p[0].toFixed(2))+','+(+p[1].toFixed(2)); }).join(' '); }
function poly(a, fill, extra){ return '<polygon points="'+pts(a)+'" fill="'+fill+'"'+(extra||'')+'/>'; }
/* shrink a convex polygon toward its centroid so each edge moves in by d (equal-angle shapes only) */
function inset(a, d){
  var cx=0, cy=0; a.forEach(function(p){ cx+=p[0]; cy+=p[1]; }); cx/=a.length; cy/=a.length;
  var m = Infinity; for (var i=0;i<a.length;i++){ var p=a[i], q=a[(i+1)%a.length], dx=q[0]-p[0], dy=q[1]-p[1];
    var dist = Math.abs(dx*(p[1]-cy)-dy*(p[0]-cx))/Math.hypot(dx,dy); if (dist<m) m=dist; }
  var k = (m-d)/m; return a.map(function(p){ return [cx+(p[0]-cx)*k, cy+(p[1]-cy)*k]; });
}
/* regular octagon w across the flats: each side is w/(1+sqrt2) */
function octagon(cx, cy, w){ var h=w/2, t=w/(1+Math.SQRT2)/2;
  return [[cx-t,cy-h],[cx+t,cy-h],[cx+h,cy-t],[cx+h,cy+t],[cx+t,cy+h],[cx-t,cy+h],[cx-h,cy+t],[cx-h,cy-t]]; }
function tri(cx, top, side, down){ var h=side*Math.sqrt(3)/2; return down ? [[cx-side/2,top],[cx+side/2,top],[cx,top+h]] : [[cx,top],[cx+side/2,top+h],[cx-side/2,top+h]]; }
/* round the corners of a polygon by cutting each corner with a short quadratic curve */
function rounded(a, r, fill, extra){
  var d=''; for (var i=0;i<a.length;i++){ var p=a[(i-1+a.length)%a.length], c=a[i], n=a[(i+1)%a.length];
    var l1=Math.hypot(c[0]-p[0],c[1]-p[1]), l2=Math.hypot(n[0]-c[0],n[1]-c[1]), k1=Math.min(r,l1/2)/l1, k2=Math.min(r,l2/2)/l2;
    var s=[c[0]+(p[0]-c[0])*k1, c[1]+(p[1]-c[1])*k1], e=[c[0]+(n[0]-c[0])*k2, c[1]+(n[1]-c[1])*k2];
    d += (i?' L':'M')+s[0].toFixed(2)+' '+s[1].toFixed(2)+' Q'+c[0].toFixed(2)+' '+c[1].toFixed(2)+' '+e[0].toFixed(2)+' '+e[1].toFixed(2); }
  return '<path d="'+d+' Z" fill="'+fill+'"'+(extra||'')+'/>';
}
function txt(t, x, y, size, fill, width, weight){
  return '<text x="'+x+'" y="'+y+'" text-anchor="middle" '+FONT+' font-weight="'+(weight||700)+'" font-size="'+size+'" fill="'+(fill||C.black)+'"'+
         (width?' textLength="'+width+'" lengthAdjust="spacingAndGlyphs"':'')+'>'+t+'</text>'; }

/* ---- shapes (frames) ---- */
var SHAPE = {
  /* Stop: regular octagon, thin white rim, red face. */
  octagon: function(fill){ var o=octagon(50,50,96); return rounded(o,2.5,C.white,' stroke="#999" stroke-width=".6"')+rounded(inset(o,2.6),2,fill); },
  /* Yield: equilateral triangle point down, wide red band, white centre. */
  yieldTri: function(){ var o=tri(50,8,96,true); return rounded(o,4,C.white,' stroke="#999" stroke-width=".6"')+rounded(inset(o,1.8),3.5,C.red)+rounded(inset(o,14),2,C.white); },
  /* Warning: square diamond, thin black border just inside the edge. */
  diamond: function(fill){ var o=[[50,2],[98,50],[50,98],[2,50]]; return rounded(o,5,fill)+rounded(inset(o,2.2),4,'none',' stroke="'+C.black+'" stroke-width="2.4"'); },
  /* Regulatory: white rectangle with a black border, w x h centred in the 100 box. */
  rect: function(fill, w, h, border){ w=w||80; h=h||100; var x=(100-w)/2, y=(100-h)/2;
    return '<rect x="'+(x+1.2)+'" y="'+(y+1.2)+'" width="'+(w-2.4)+'" height="'+(h-2.4)+'" rx="5" fill="'+fill+'" stroke="'+(border||C.black)+'" stroke-width="2.4"/>'; },
  square: function(fill){ return SHAPE.rect(fill||C.white, 94, 94); },
  /* School zone: five-sided, shoulders at about 40% of the height. */
  /* traced from handbook 3-1-2: square overall, shoulders at 48% of the height, thin border line set in about 3.6 */
  pentagon: function(fill){ var o=[[50,2],[96,48],[96,98],[4,98],[4,48]]; return rounded(o,3,fill,' stroke="#666" stroke-width=".6"')+rounded(inset(o,3.6),2.5,'none',' stroke="'+C.black+'" stroke-width="1.8"'); },
  /* Temporary conditions: orange diamond shown on a square with black corners. */
  workSquare: function(){ var L=22, a=6, b=94; return '<rect x="6" y="6" width="88" height="88" rx="4" fill="'+C.black+'"/>'+
      rounded([[a+L,a],[b-L,a],[b,a+L],[b,b-L],[b-L,b],[a+L,b],[a,b-L],[a,a+L]],2.5,C.orange); },
  /* Slow-moving vehicle: triangle point up, red border, orange centre, cut corners. */
  slowTri: function(){ var o=tri(50,8,96,false); return rounded(o,6,C.smvRed)+rounded(inset(o,9),4,C.smvOrange); },
  /* Traffic signal head as drawn in the handbook: yellow housing, three lenses. */
  housing: function(){ return '<rect x="32" y="3" width="36" height="94" rx="7" fill="'+C.housing+'" stroke="#b38b12" stroke-width="1.5"/>'+
      '<rect x="37" y="8" width="26" height="84" rx="5" fill="#d9a91f"/>'; }
};

/* ---- symbols ---- */
var SYM = {
  /* red ring and slash, sized to a square regulatory sign */
  prohibit: function(cx, cy, r){ cx=cx||50; cy=cy||50; r=r||38; var w=r*.2, k=r*.70;
    return '<circle cx="'+cx+'" cy="'+cy+'" r="'+(r-w/2)+'" fill="none" stroke="'+C.red+'" stroke-width="'+w+'"/>'+
           '<line x1="'+(cx-k)+'" y1="'+(cy-k)+'" x2="'+(cx+k)+'" y2="'+(cy+k)+'" stroke="'+C.red+'" stroke-width="'+w+'"/>'; },
  /* filled arrowhead at (x,y) pointing in direction deg (0 = up), width w, length l */
  head: function(x, y, deg, w, l, fill){ return '<path d="M0 0 L'+(w/2)+' '+l+' L'+(-w/2)+' '+l+' Z" transform="translate('+x+' '+y+') rotate('+deg+')" fill="'+(fill||C.black)+'"/>'; },
  stroke: function(d, w, fill, cap){ return '<path d="'+d+'" fill="none" stroke="'+(fill||C.black)+'" stroke-width="'+w+'" stroke-linecap="'+(cap||'butt')+'" stroke-linejoin="round"/>'; },
  text: function(t, y, size, fill, weight){ return txt(t, 50, y, size, fill, 0, weight); },
  /* walking person, our own pictogram (head, body, legs mid-stride) */
  person: function(fill, x, s, flip){ x=x||50; s=s||1; fill=fill||C.black;
    return '<g transform="translate('+x+' 50) scale('+(flip?-s:s)+' '+s+') translate(-50 -50)" fill="'+fill+'"><circle cx="51" cy="22" r="6.5"/>'+
      '<path d="M46 30 Q51 28 56 30 L60 52 L55 53 L53 43 L52 58 L60 80 L53 82 L47 66 L42 82 L35 80 L43 58 L44 43 L41 54 L36 52 Z"/></g>'; },
  light: function(cy, col, on){ var dim = {}; dim[C.signalRed]='#5a1d18'; dim[C.amber]='#5c4614'; dim[C.green]='#15402a';
    return '<circle cx="50" cy="'+cy+'" r="11" fill="#222"/><circle cx="50" cy="'+cy+'" r="9.5" fill="'+(on?col:dim[col])+'"/>'+
      (on?'<circle cx="46.5" cy="'+(cy-3.5)+'" r="3" fill="#fff" fill-opacity=".55"/>':''); },
  flash: function(cy, col){ var s=''; for (var i=0;i<8;i++){ var a=i*Math.PI/4, c=Math.cos(a), n=Math.sin(a);
      s+='<line x1="'+(50+c*14).toFixed(1)+'" y1="'+(cy+n*14).toFixed(1)+'" x2="'+(50+c*19).toFixed(1)+'" y2="'+(cy+n*19).toFixed(1)+'" stroke="'+col+'" stroke-width="2.6" stroke-linecap="round"/>'; } return s; }
};
/* Level 1 kits (ui-kit components, synced to kit/v1/): figure, traffic light, car. Signs compose from them.
   Load kit/v1/components/figure/figure.js, signal/signal.js and car/car.js before this file. */
function kit(name){ var k = (typeof window!=='undefined' && window[name]) || (typeof globalThis!=='undefined' && globalThis[name]);
  if (!k) throw new Error('signs.js needs kit/v1/components: '+name+' is not loaded'); return k; }
/* an arrow along a quadratic curve p0 -> (control c) -> p1, with the head pointing along the curve's end direction */
SYM.arrowQ = function(p0, c, p1, w, hw, hl){
  var tx=p1[0]-c[0], ty=p1[1]-c[1], L=Math.hypot(tx,ty); tx/=L; ty/=L;
  var b=[p1[0]-tx*hl*0.9, p1[1]-ty*hl*0.9], deg=Math.atan2(tx,-ty)*180/Math.PI;
  var cc=[c[0]+(b[0]-p1[0])*0.5, c[1]+(b[1]-p1[1])*0.5];
  return SYM.stroke('M'+p0[0]+' '+p0[1]+' Q'+cc[0].toFixed(2)+' '+cc[1].toFixed(2)+' '+b[0].toFixed(2)+' '+b[1].toFixed(2),w)+SYM.head(p1[0],p1[1],deg,hw,hl);
};
function svg(inner, label){ return '<svg class="sign" viewBox="0 0 100 100" role="img" aria-label="'+(label||'sign')+'" xmlns="http://www.w3.org/2000/svg">'+inner+'</svg>'; }
var B = C.black;

/* ---- signs, composed from the parts ---- */
var SIGNS = {
  stop:       function(){ return SHAPE.octagon(C.red)+txt('STOP',50,61.5,31,C.white,70,700); },
  yield:      function(){ return SHAPE.yieldTri(); },
  noentry:    function(){ return SHAPE.square()+'<circle cx="50" cy="50" r="40" fill="'+C.red+'"/><rect x="20" y="43.5" width="60" height="13" fill="#fff"/>'; },
  noleft:     function(){ return SHAPE.square()+SYM.stroke('M58 82 V44 Q58 36 50 36 H36',10)+SYM.head(24,36,-90,24,15)+SYM.prohibit(); },
  nouturn:    function(){ return SHAPE.square()+SYM.stroke('M60 82 V40 Q60 26 48 26 Q36 26 36 40 V58',9)+SYM.head(36,72,180,22,15)+SYM.prohibit(); },
  oneway:     function(){ return '<rect x="2" y="33" width="96" height="34" rx="3" fill="'+B+'"/><rect x="4.5" y="35.5" width="91" height="29" rx="2" fill="none" stroke="#fff" stroke-width="1.2"/>'+
                '<path d="M10 45 H66 V38.5 L90 50 L66 61.5 V55 H10 Z" fill="#fff"/>'; },
  max50:      function(){ return SHAPE.rect(C.white,78,98)+txt('MAXIMUM',50,20,12,B,52,700)+txt('50',50,66,44,B,48,700)+
                '<rect x="14.5" y="73" width="71" height="22" rx="2" fill="'+B+'"/>'+txt('km/h',50,90,17,C.white,40,700); },
  keepright:  function(){ return SHAPE.rect(C.white,76,98)+'<path d="M24 12 H46 V28 Q46 38 35 44 Q24 38 24 28 Z" fill="'+B+'"/>'+
                SYM.stroke('M36 90 V74 Q36 60 50 52 Q62 45 62 32 V26',9)+SYM.head(62,12,0,22,16); },
  nopark:     function(){ return SHAPE.square()+txt('P',50,58,38,B,0,700)+SYM.prohibit(50,44,32)+
                SYM.stroke('M24 84 H38 M62 84 H76',4)+SYM.head(14,84,-90,12,11)+SYM.head(86,84,90,12,11); },
  /* traced from handbook 3-1-34 (sign 0.6 wide : 1 tall): black panel with a white diamond outline top left,
     a bus and a car seen from the front (the car carries a 2) top right, '2 or More / Persons' below */
  hov:        function(){ return SHAPE.rect(C.white,59,98)+
                '<path d="M46 2.2 H26.7 Q21.7 2.2 21.7 7.2 V38 H46 Z" fill="'+B+'"/>'+
                '<polygon points="34.5,6.6 41.5,20.8 34.5,35 27.5,20.8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="miter"/>'+
                /* bus, front view: body, windscreen, roof line, headlights, wheels */
                '<rect x="52.8" y="6.9" width="17.4" height="13.9" rx="2" fill="'+B+'"/><rect x="54.7" y="10.7" width="13.6" height="5.7" rx=".8" fill="#fff"/>'+
                '<path d="M55.2 8.6 H67.8" stroke="#fff" stroke-width=".7"/><circle cx="55.9" cy="18.7" r=".9" fill="#fff"/><circle cx="67.1" cy="18.7" r=".9" fill="#fff"/>'+
                '<rect x="54.9" y="20" width="2.8" height="2.7" rx=".6" fill="'+B+'"/><rect x="65.5" y="20" width="2.8" height="2.7" rx=".6" fill="'+B+'"/>'+
                /* car, front view: roof, wider body, wheels, a white 2 */
                '<path d="M56.8 27.1 H65.9 Q66.6 27.1 66.9 27.8 L68.6 31 H69.2 Q70 31 70 31.8 V37.2 Q70 37.9 69.3 37.9 H53.5 Q52.8 37.9 52.8 37.2 V31.8 Q52.8 31 53.6 31 H54.2 L55.8 27.8 Q56.1 27.1 56.8 27.1 Z" fill="'+B+'"/>'+
                '<rect x="53.8" y="37" width="3.1" height="3.2" rx=".6" fill="'+B+'"/><rect x="65.8" y="37" width="3.1" height="3.2" rx=".6" fill="'+B+'"/>'+
                txt('2',61.4,36,7.2,C.white,0,700)+
                txt('2 or More',50,64.9,15.5,B,46.4,700)+txt('Persons',50,81.3,15.5,B,39.4,700); },
  /* traced from handbook 3-1-35 (square): a hatched barrier strip on the left, 'Do / Not / Cross' on the right */
  hovnocross: function(){ var h=''; for (var k=0;k<4;k++){ var y=12+k*20; h+='<polygon points="12.6,'+(y+14)+' 27.9,'+(y+1)+' 27.9,'+(y+7.5)+' 12.6,'+(y+20.5)+'" fill="'+B+'"/>'; }
                return SHAPE.square()+'<clipPath id="hovnc"><rect x="12.6" y="10.3" width="15.3" height="79.7"/></clipPath><g clip-path="url(#hovnc)">'+h+'</g>'+
                  '<rect x="10.3" y="10.3" width="2.3" height="79.7" fill="'+B+'"/><rect x="27.9" y="10.3" width="2.3" height="79.7" fill="'+B+'"/>'+
                  txt('Do',61.6,30.8,19,B,20.2,700)+txt('Not',61.6,57.8,19,B,28.4,700)+txt('Cross',61.6,83.5,19,B,46.9,700); },
  ped:        function(){ return SHAPE.rect(C.white,80,98)+txt('PEDESTRIAN',50,21,12,B,62,700)+
                SYM.stroke('M20 30 L80 92 M80 30 L20 92',12); },
  /* traced from handbook 3-1-42a: one stroke (straight, then bending right), the head on the stroke's end direction (49 deg) */
  curve:      function(){ return SHAPE.diamond(C.yellow)+SYM.stroke('M44.5 72 V51 C44.5 45 50.1 41.3 53.9 38',8.2)+SYM.head(63.7,29.5,49,16.4,14); },
  merge:      function(){ return SHAPE.diamond(C.yellow)+SYM.stroke('M45 80 V30',9)+SYM.head(45,16,0,22,16)+SYM.stroke('M62 80 V66 Q62 56 48 46',7); },
  /* scaled to sit inside the diamond like the handbook's (about 44% of the sign tall) */
  /* traced from handbook 3-1-55a: symbol 41 tall (28-69), left edge line, right edge line jogging left-to-right,
     three dashes of the lane line under the jog */
  laneends:   function(){ return SHAPE.diamond(C.yellow)+'<rect x="33" y="27.8" width="5.7" height="41.3" fill="'+B+'"/>'+
                '<rect x="50.4" y="46.4" width="5.1" height="5.1" fill="'+B+'"/><rect x="50.4" y="54.1" width="5.1" height="4.7" fill="'+B+'"/><rect x="50.4" y="61.9" width="5.1" height="7.2" fill="'+B+'"/>'+
                SYM.stroke('M53.3 27.8 V38.7 L62.8 51.5 V69.1',5.7); },
  stopahead:  function(){ return SHAPE.diamond(C.yellow)+SYM.head(50,20,0,18,12)+SYM.stroke('M50 32 V40',6)+rounded(octagon(50,60,30),1.5,C.red); },
  signalahead:function(){ return SHAPE.diamond(C.yellow)+kit('KitSignal').head({x:50,y:50,height:50,style:'symbol',on:['red','amber','green']}); },
  twoway:     function(){ return SHAPE.diamond(C.yellow)+SYM.stroke('M50 14 V26 M50 44 V56 M50 74 V86',3)+
                SYM.stroke('M41 34 V58',7)+SYM.head(41,72,180,18,14)+SYM.stroke('M59 66 V42',7)+SYM.head(59,28,0,18,14); },
  /* island at the top; below it the road is undivided. Each lane bends AWAY from the island to pass it. */
  /* traced from handbook 3-1-54a: symbol 24-76 tall, shield island, oncoming arrow on the left, ours on the right */
  divided:    function(){ return SHAPE.diamond(C.yellow)+'<path d="M42 24 H55 V35 Q55 41 48.5 44.5 Q42 41 42 35 Z" fill="'+B+'"/>'+
                SYM.stroke('M35.5 34 V41 C35.5 48 42 49 42 56 V64',6.2)+SYM.head(42,76,180,17,12.6)+
                SYM.stroke('M58 74 V63 C58 56 66.8 55 66.8 47.4',6.2)+SYM.head(66.8,36.6,0,16.7,11.4); },
  crossroad:  function(){ return SHAPE.diamond(C.yellow)+'<rect x="45.5" y="32" width="9" height="50" fill="'+B+'"/>'+SYM.head(50,17,0,24,17)+
                '<rect x="24" y="53" width="52" height="6" fill="'+B+'"/>'; },
  /* two children walking, the taller one with a book bag (figure kit, child build) */
  /* traced from handbook 3-1-2: two school children walking left (figure kit 'slim' build, school poses). The smaller
     one leads, front arm reaching forward, a book in the back hand; the taller one's front hand rests on her back and
     the back hand carries a bag. */
  school:     function(){ var F=kit('KitFigure'), a={build:'slim',pose:'school-lead',x:40.5,y:86,height:51.5,facing:-1},
                  b={build:'slim',pose:'school-follow',x:58,y:86,height:57.5,facing:-1}, ha=F.hand(a,0), hb=F.hand(b,0);
                return SHAPE.pentagon(C.school)+F.person(b)+F.person(a)+
                  '<rect x="'+(ha.x-2).toFixed(1)+'" y="'+(ha.y-2.5).toFixed(1)+'" width="4" height="5" rx=".6" fill="'+B+'"/>'+
                  '<rect x="'+(hb.x-2.65).toFixed(1)+'" y="'+(hb.y-3.35).toFixed(1)+'" width="5.3" height="6.7" rx="1" fill="'+B+'"/>'; },
  railahead:  function(){ return SHAPE.diamond(C.yellow)+'<rect x="45.5" y="18" width="9" height="64" fill="'+B+'"/>'+
                SYM.stroke('M20 46 H80 M20 54 H80',3)+SYM.stroke('M25 41 V59 M31 41 V59 M37 41 V59 M63 41 V59 M69 41 V59 M75 41 V59',2.6); },
  crossbuck:  function(){ var arm=function(deg){ return '<g transform="rotate('+deg+' 50 50)"><rect x="-6" y="43" width="112" height="14" fill="#fff" stroke="'+C.red+'" stroke-width="2.4"/></g>'; };
                return arm(45)+arm(-45)+'<rect x="43" y="43" width="14" height="14" transform="rotate(45 50 50)" fill="#fff"/>'; },
  /* a worker digging: figure kit 'dig' pose, a shovel from the hands to the pile */
  construction:function(){ var F=kit('KitFigure'), o={pose:'dig',x:38,y:80,height:54}, h=F.hand(o);
                return SHAPE.workSquare()+F.person(o)+SYM.stroke('M'+(h.x-4).toFixed(1)+' '+(h.y-5).toFixed(1)+' L62 71',2.6,B,'round')+
                  '<path d="M59 69 L67 67 L66 76 L58 75 Z" fill="'+B+'"/><path d="M60 80 Q70 62 82 80 Z" fill="'+B+'"/>'; },
  /* a traffic control person facing you: one hand holds the STOP/SLOW paddle's pole, the other arm out (figure kit) */
  /* traced from handbook 3-1-76: a traffic control person facing you (figure kit 'block' build): far arm straight out
     at shoulder height holding the pole, paddle (black octagon) above it, near forearm raised */
  flagger:    function(){ var F=kit('KitFigure'), o={build:'block',pose:'stop-paddle',x:57.5,y:82,height:58.5}, h=F.hand(o,0);
                return SHAPE.workSquare()+SYM.stroke('M'+h.x.toFixed(1)+' 82 V30',1.4)+rounded(octagon(h.x,29,12.2),.8,B)+F.person(o); },
  slowmoving: function(){ return SHAPE.slowTri(); },
  flashred:    function(){ return kit('KitSignal').head({x:50,y:50,height:94,on:'red',flash:true}); },
  flashamber:  function(){ return kit('KitSignal').head({x:50,y:50,height:94,on:'amber',flash:true}); },
  amber:       function(){ return kit('KitSignal').head({x:50,y:50,height:94,on:'amber',flash:false}); },
  red:         function(){ return kit('KitSignal').head({x:50,y:50,height:94,on:'red',flash:false}); },
  flashgreen:  function(){ return kit('KitSignal').head({x:50,y:50,height:94,on:'green',flash:true}); },
  lightsout:   function(){ return kit('KitSignal').head({x:50,y:50,height:94,on:[],flash:false}); },
  /* Not a sign: our own diagram of a centre line (solid and broken yellow) seen from above. */
  lines:      function(){ return '<rect x="0" y="0" width="100" height="100" rx="10" fill="#6b6b6b"/><path d="M45 0 V100" stroke="'+C.yellow+'" stroke-width="4"/><path d="M55 0 V100" stroke="'+C.yellow+'" stroke-width="4" stroke-dasharray="12 10"/>'+
                '<path d="M4 0 V100 M96 0 V100" stroke="#fff" stroke-width="2.5"/>'+kit('KitCar').top({x:76,y:58,length:30,heading:-90,colour:C.orange})+
                '<path d="M76 34 L76 20 M76 20 L71 27 M76 20 L81 27" stroke="#fff" stroke-width="2.5" fill="none"/>'; }
};
var LABEL = {stop:'stop',yield:'yield',noentry:'do not enter',noleft:'no left turn',nouturn:'no U-turn',oneway:'one way',max50:'maximum 50',keepright:'keep right',nopark:'no parking',hov:'HOV lane',hovnocross:'HOV lane: do not cross',ped:'pedestrian crossover',curve:'curve ahead',merge:'merge',laneends:'lane ends',stopahead:'stop ahead',signalahead:'signal ahead',twoway:'two-way traffic',divided:'divided highway begins',crossroad:'intersection ahead',school:'school zone',railahead:'railway crossing ahead',crossbuck:'railway crossing',construction:'road work ahead',flagger:'traffic control person ahead',slowmoving:'slow-moving vehicle',flashred:'flashing red light',flashamber:'flashing amber light',amber:'amber light',red:'red light',flashgreen:'flashing green light',lightsout:'lights out',lines:'centre lines'};

/* Which handbook picture each sign was matched to (files.ontario.ca/<file>). */
var HB = 'https://www.ontario.ca/document/official-mto-drivers-handbook/';
var SRC = {stop:'3-1-1',school:'3-1-2',yield:'3-1-3',crossbuck:'3-1-4',noentry:'3-1-8',nopark:'3-1-11',noleft:'3-1-12',nouturn:'3-1-14',
  keepright:'3-1-20',max50:'3-1-25',oneway:'3-1-28',ped:'3-1-29',hov:'3-1-34',hovnocross:'3-1-35',crossroad:'3-1-38a',curve:'3-1-42a',stopahead:'3-1-50a',
  twoway:'3-1-51a',divided:'3-1-54a',laneends:'3-1-55a',signalahead:'3-1-56a',merge:'3-1-58a',railahead:'3-1-63a',construction:'3-1-74',
  flagger:'3-1-76',slowmoving:'3-1-100',amber:'3-2-2',red:'3-2-3',flashgreen:'3-2-4',flashred:'3-2-13',flashamber:'3-2-14',lightsout:'3-2-15',lines:''};

window.KIT = {
  sign: function(n){ if (!SIGNS[n]) return '';
    try { return svg(SIGNS[n](), LABEL[n]||n); }
    catch(e){ if (typeof console!=='undefined') console.warn(e.message);   /* a kit piece is missing: show the name, don't break the page */
      return svg('<rect x="4" y="4" width="92" height="92" rx="10" fill="#eee" stroke="#bbb"/>'+txt(LABEL[n]||n,50,54,9,'#555',0,600), LABEL[n]||n); } },
  names: function(){ return Object.keys(SIGNS); },
  src: function(n){ var f=SRC[n]; if (f===undefined) return null; if (!f) return {img:'', page:HB+'pavement-markings', note:'our own diagram, not a sign'};
    return {img:'https://files.ontario.ca/'+f+'.jpg', page:HB+(f.indexOf('3-2-')===0?'traffic-lights':'signs'), file:f}; },
  parts: {SHAPE:SHAPE, SYM:SYM, COLOURS:C, octagon:octagon, tri:tri, inset:inset, rounded:rounded}
};
})();
