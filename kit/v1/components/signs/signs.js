/* 过屿 diagram kit, part 1: road signs (v2, 2026-12-21)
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
  pentagon: function(fill){ var o=[[50,2],[96,40],[96,98],[4,98],[4,40]]; return rounded(o,3,fill)+rounded(inset(o,2.2),2.5,'none',' stroke="'+C.black+'" stroke-width="2.2"'); },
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
  hov:        function(){ return SHAPE.rect(C.white,62,98)+'<rect x="20.2" y="2.2" width="29.8" height="44" fill="'+B+'"/>'+
                '<path d="M35 8 L44 24 L35 40 L26 24 Z" fill="none" stroke="#fff" stroke-width="3"/>'+
                '<rect x="55" y="8" width="20" height="15" rx="3" fill="'+B+'"/><rect x="57.5" y="10.5" width="15" height="5" fill="#fff"/>'+
                '<path d="M54 40 L56 31 H74 L76 40 Z" fill="'+B+'"/>'+txt('2',65,39.5,8,C.white,0,700)+
                txt('2 or More',50,64,11,B,46,700)+txt('Persons',50,80,11,B,40,700); },
  ped:        function(){ return SHAPE.rect(C.white,80,98)+txt('PEDESTRIAN',50,21,12,B,62,700)+
                SYM.stroke('M20 30 L80 92 M80 30 L20 92',12); },
  curve:      function(){ return SHAPE.diamond(C.yellow)+SYM.stroke('M45 78 V58 Q45 40 58 34',9)+SYM.head(63,24,30,20,15); },
  merge:      function(){ return SHAPE.diamond(C.yellow)+SYM.stroke('M45 80 V30',9)+SYM.head(45,16,0,22,16)+SYM.stroke('M62 80 V66 Q62 56 48 46',7); },
  laneends:   function(){ return SHAPE.diamond(C.yellow)+'<rect x="34" y="22" width="7" height="58" fill="'+B+'"/>'+
                SYM.stroke('M51 80 V73 M51 66 V59',4)+SYM.stroke('M63 80 V60 L54 42 V22',7); },
  stopahead:  function(){ return SHAPE.diamond(C.yellow)+SYM.head(50,20,0,18,12)+SYM.stroke('M50 32 V40',6)+rounded(octagon(50,60,30),1.5,C.red); },
  signalahead:function(){ return SHAPE.diamond(C.yellow)+'<rect x="39" y="20" width="22" height="60" rx="4" fill="'+B+'"/>'+
                '<circle cx="50" cy="31" r="7" fill="'+C.signalRed+'"/><circle cx="50" cy="50" r="7" fill="'+C.yellow+'" stroke="#fff" stroke-width=".8"/><circle cx="50" cy="69" r="7" fill="'+C.green+'"/>'; },
  twoway:     function(){ return SHAPE.diamond(C.yellow)+SYM.stroke('M50 14 V26 M50 44 V56 M50 74 V86',3)+
                SYM.stroke('M41 34 V58',7)+SYM.head(41,72,180,18,14)+SYM.stroke('M59 66 V42',7)+SYM.head(59,28,0,18,14); },
  divided:    function(){ return SHAPE.diamond(C.yellow)+'<path d="M44 18 H56 V28 Q56 36 50 40 Q44 36 44 28 Z" fill="'+B+'"/>'+
                SYM.stroke('M42 30 Q38 40 38 50 V62',7)+SYM.head(38,76,180,18,14)+SYM.stroke('M62 82 V52 Q62 44 58 38',7)+SYM.head(57,28,-15,18,13); },
  crossroad:  function(){ return SHAPE.diamond(C.yellow)+'<rect x="45.5" y="32" width="9" height="50" fill="'+B+'"/>'+SYM.head(50,17,0,24,17)+
                '<rect x="24" y="53" width="52" height="6" fill="'+B+'"/>'; },
  school:     function(){ return SHAPE.pentagon(C.school)+'<g transform="translate(0 8)">'+SYM.person(B,41,.66)+SYM.person(B,59,.74)+'<rect x="63" y="52" width="7" height="8" rx="1.5" fill="'+B+'"/></g>'; },
  railahead:  function(){ return SHAPE.diamond(C.yellow)+'<rect x="45.5" y="18" width="9" height="64" fill="'+B+'"/>'+
                SYM.stroke('M20 46 H80 M20 54 H80',3)+SYM.stroke('M25 41 V59 M31 41 V59 M37 41 V59 M63 41 V59 M69 41 V59 M75 41 V59',2.6); },
  crossbuck:  function(){ var arm=function(deg){ return '<g transform="rotate('+deg+' 50 50)"><rect x="-6" y="43" width="112" height="14" fill="#fff" stroke="'+C.red+'" stroke-width="2.4"/></g>'; };
                return arm(45)+arm(-45)+'<rect x="43" y="43" width="14" height="14" transform="rotate(45 50 50)" fill="#fff"/>'; },
  construction:function(){ return SHAPE.workSquare()+'<circle cx="38" cy="27" r="5.5" fill="'+B+'"/>'+
                '<path d="M33 35 Q39 33 44 37 L48 54 L43 56 L42 50 L40 62 L45 78 L39 79 L34 66 L31 79 L25 78 L31 60 Z" fill="'+B+'"/>'+
                SYM.stroke('M42 42 L60 64',3)+'<path d="M56 62 L66 60 L64 70 Z" fill="'+B+'"/>'+'<path d="M58 80 Q68 62 80 80 Z" fill="'+B+'"/>'; },
  flagger:    function(){ return SHAPE.workSquare()+'<circle cx="31" cy="28" r="8" fill="'+B+'"/>'+SYM.stroke('M31 34 V78',3)+
                '<circle cx="60" cy="25" r="5.5" fill="'+B+'"/><path d="M54 33 H66 L68 56 L64 57 L63 80 H57.5 L56 64 L55.5 80 H50 L49 57 L48 46 L40 46 L40 41 L54 40 Z" fill="'+B+'"/>'+
                SYM.stroke('M66 36 L76 46',4,B,'round'); },
  slowmoving: function(){ return SHAPE.slowTri(); },
  flashred:   function(){ return SHAPE.housing()+SYM.light(22,C.signalRed,true)+SYM.flash(22,C.signalRed)+SYM.light(50,C.amber,false)+SYM.light(78,C.green,false); },
  flashamber: function(){ return SHAPE.housing()+SYM.light(22,C.signalRed,false)+SYM.light(50,C.amber,true)+SYM.flash(50,C.amber)+SYM.light(78,C.green,false); },
  amber:      function(){ return SHAPE.housing()+SYM.light(22,C.signalRed,false)+SYM.light(50,C.amber,true)+SYM.light(78,C.green,false); },
  red:        function(){ return SHAPE.housing()+SYM.light(22,C.signalRed,true)+SYM.light(50,C.amber,false)+SYM.light(78,C.green,false); },
  flashgreen: function(){ return SHAPE.housing()+SYM.light(22,C.signalRed,false)+SYM.light(50,C.amber,false)+SYM.light(78,C.green,true)+SYM.flash(78,C.green); },
  lightsout:  function(){ return SHAPE.housing()+SYM.light(22,C.signalRed,false)+SYM.light(50,C.amber,false)+SYM.light(78,C.green,false); },
  /* Not a sign: our own diagram of a centre line (solid and broken yellow) seen from above. */
  lines:      function(){ return '<rect x="0" y="0" width="100" height="100" rx="10" fill="#6b6b6b"/><path d="M45 0 V100" stroke="'+C.yellow+'" stroke-width="4"/><path d="M55 0 V100" stroke="'+C.yellow+'" stroke-width="4" stroke-dasharray="12 10"/>'+
                '<path d="M4 0 V100 M96 0 V100" stroke="#fff" stroke-width="2.5"/><g transform="translate(76 56)"><rect x="-8" y="-14" width="16" height="28" rx="4" fill="'+C.orange+'"/><rect x="-6" y="-9" width="12" height="7" rx="2" fill="#cfe8ff"/></g>'+
                '<path d="M76 34 L76 20 M76 20 L71 27 M76 20 L81 27" stroke="#fff" stroke-width="2.5" fill="none"/>'; }
};
var LABEL = {stop:'stop',yield:'yield',noentry:'do not enter',noleft:'no left turn',nouturn:'no U-turn',oneway:'one way',max50:'maximum 50',keepright:'keep right',nopark:'no parking',hov:'HOV lane',ped:'pedestrian crossover',curve:'curve ahead',merge:'merge',laneends:'lane ends',stopahead:'stop ahead',signalahead:'signal ahead',twoway:'two-way traffic',divided:'divided highway begins',crossroad:'intersection ahead',school:'school zone',railahead:'railway crossing ahead',crossbuck:'railway crossing',construction:'road work ahead',flagger:'traffic control person ahead',slowmoving:'slow-moving vehicle',flashred:'flashing red light',flashamber:'flashing amber light',amber:'amber light',red:'red light',flashgreen:'flashing green light',lightsout:'lights out',lines:'centre lines'};

/* Which handbook picture each sign was matched to (files.ontario.ca/<file>). */
var HB = 'https://www.ontario.ca/document/official-mto-drivers-handbook/';
var SRC = {stop:'3-1-1',school:'3-1-2',yield:'3-1-3',crossbuck:'3-1-4',noentry:'3-1-8',nopark:'3-1-11',noleft:'3-1-12',nouturn:'3-1-14',
  keepright:'3-1-20',max50:'3-1-25',oneway:'3-1-28',ped:'3-1-29',hov:'3-1-34',crossroad:'3-1-38a',curve:'3-1-42a',stopahead:'3-1-50a',
  twoway:'3-1-51a',divided:'3-1-54a',laneends:'3-1-55a',signalahead:'3-1-56a',merge:'3-1-58a',railahead:'3-1-63a',construction:'3-1-74',
  flagger:'3-1-76',slowmoving:'3-1-100',amber:'3-2-2',red:'3-2-3',flashgreen:'3-2-4',flashred:'3-2-13',flashamber:'3-2-14',lightsout:'3-2-15',lines:''};

window.KIT = {
  sign: function(n){ return SIGNS[n] ? svg(SIGNS[n](), LABEL[n]||n) : ''; },
  names: function(){ return Object.keys(SIGNS); },
  src: function(n){ var f=SRC[n]; if (f===undefined) return null; if (!f) return {img:'', page:HB+'pavement-markings', note:'our own diagram, not a sign'};
    return {img:'https://files.ontario.ca/'+f+'.jpg', page:HB+(f.indexOf('3-2-')===0?'traffic-lights':'signs'), file:f}; },
  parts: {SHAPE:SHAPE, SYM:SYM, COLOURS:C, octagon:octagon, tri:tri, inset:inset, rounded:rounded}
};
})();
