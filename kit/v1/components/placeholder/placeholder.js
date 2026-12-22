/* Photo placeholders (kit 1.5.0): drawn marker-doodle stand-ins that say which photo goes where.

     <link rel="stylesheet" href="kit/v1/components/placeholder/placeholder.css">
     <script src="kit/v1/components/placeholder/placeholder.js"></script>   (after kit.js if the page uses it)

     Kit.placeholder(el, {kind: 'upper-body', ratio: '4:5', note: 'Dad at the wheel, looking at the student'})
     or, with no script of your own:  <div data-ph="upper-body" data-ph-ratio="4:5" data-ph-note="..."></div>

   Options (data-ph-* attributes in brackets):
     kind     one of KitPlaceholder.KINDS (data-ph)                          default 'photo'
     ratio    '1:1' '4:5' '3:2' '16:9' '9:16' or any 'w:h', or 'auto' to fill the box you sized   (data-ph-ratio)
     note     what exactly goes here. A string, or {zh, en} (data-ph-note, data-ph-note-zh, data-ph-note-en)
     title    replaces the kind's name on the label (data-ph-title, -title-zh, -title-en)
     ways     extra ways to shoot it, shown first in the guide: [string or {zh, en}] (data-ph-ways, '|' between)
     lang     'en', 'zh', or 'pair' (both, as <span lang="zh"> and <span lang="en"> for a page that hides one) (data-ph-lang)
     safe     'left' or 'right': hatch the side where a headline will sit (data-ph-safe)
     thirds   true: draw the rule-of-thirds grid (data-ph-thirds)
     tint     'sun' 'sky' 'mint' 'coral' 'peach' 'sage': background tint (data-ph-tint)
     keep     selector for children to keep on the label, e.g. '.tbc' for the driving site's to-confirm tags (data-ph-keep)
     guide    false: no How to shoot button and no guide sheet (data-ph-guide="off"). Otherwise a click anywhere on the box
              opens the guide, since small boxes hide the button.
     variant  'b': long hair on the face and upper-body drawings, for a second person (data-ph-variant)

   The guide opens as a sheet over the page. Its Close button shows Esc, because Esc closes it.
   Plain-words page: components/placeholder/How this works.md. Gallery: components/placeholder/index.html. */
(function (root) {
  'use strict';

  // ---- drawing helpers. Every picture is drawn in a 160 x 120 box; classes are styled in placeholder.css:
  //      i ink line   a sun fill   b sky fill   c mint fill   d coral fill   w white fill   r road fill
  //      h hair (solid ink)   k solid ink dot   g dashed guide line   n thick ink line   dash road centre line
  function person(tx, ty, s, shirt, long) { // head and shoulders, the icon kit's person shape drawn as a doodle
    return '<g transform="translate(' + tx + ' ' + ty + ') scale(' + s + ')">' +
      (long ? '<path class="h" d="M61 46 C58 26 70 20 80 20 C92 20 102 26 99 46 L102 70 C94 73 66 73 58 70 Z"/>' : '') +
      '<path class="w" d="M73 60 V76 H87 V60"/>' +
      '<path class="' + (shirt || 'b') + '" d="M30 120 V106 C30 84 50 72 80 72 C110 72 130 84 130 106 V120 Z"/>' +
      '<path class="w" d="M70 73 L80 88 L90 73"/>' +
      '<ellipse class="a" cx="80" cy="44" rx="17" ry="20"/>' +
      '<path class="h" d="M63 42 C62 28 71 22 80 22 C90 22 98 28 97 42 C92 34 86 31 79 32 C72 33 67 37 63 42 Z"/>' +
      '<circle class="k" cx="74" cy="46" r="1.6"/><circle class="k" cx="86" cy="46" r="1.6"/>' +
      '<path class="i" d="M75 54 Q80 58 85 54"/></g>';
  }
  function carSide(tx, ty, s, paint) { // the icon kit's car, side on, facing right
    return '<g transform="translate(' + tx + ' ' + ty + ') scale(' + s + ')">' +
      '<path class="' + (paint || 'd') + '" d="M14 92 V78 C14 72 19 68 25 67 L44 64 L58 44 C61 40 66 38 71 38 H98 C104 38 108 40 111 44 L126 64 C136 65 146 70 146 78 V92 Z"/>' +
      '<path class="w" d="M62 62 L71 46 H84 V62 Z M90 46 H100 C103 46 105 47 107 50 L115 62 H90 Z"/>' +
      '<path class="i" d="M88 64 V90 M94 70 H100"/><path class="a" d="M139 71 H146 V76 H139 Z"/>' +
      '<circle class="w" cx="44" cy="92" r="12"/><circle class="k" cx="44" cy="92" r="4"/>' +
      '<circle class="w" cx="118" cy="92" r="12"/><circle class="k" cx="118" cy="92" r="4"/></g>';
  }

  var ART = {
    'face':
      '<path class="g" d="M14 51 H146"/>' +
      '<path class="w" d="M70 74 V90 Q80 96 90 90 V74"/>' +
      '<path class="b" d="M28 120 C30 98 50 88 80 88 C110 88 130 98 132 120 Z"/>' +
      '<ellipse class="a" cx="80" cy="50" rx="23" ry="28"/>' +
      '<path class="h" d="M57 47 C55 27 69 20 80 20 C94 20 106 28 103 47 C98 37 88 32 78 34 C70 35 62 40 57 47 Z"/>' +
      '<circle class="k" cx="72" cy="52" r="2"/><circle class="k" cx="88" cy="52" r="2"/><path class="i" d="M72 64 Q80 70 88 64"/>',
    'upper-body': person(0, 0, 1, 'b') + '<path class="i" d="M50 94 V120 M110 94 V120"/>',
    'full-body':
      '<path class="g" d="M16 113 H144"/>' +
      '<path class="c" d="M67 70 L65 110 H76 L80 84 L84 110 H95 L93 70 Z"/>' +
      '<path class="i" d="M65 40 L55 70 M95 40 L105 70"/>' +
      '<path class="b" d="M64 39 C64 35 68 32 72 32 H88 C92 32 96 35 96 39 L98 72 H62 Z"/>' +
      '<path class="k" d="M63 110 H77 V114 H61 Z M83 110 H97 L99 114 H83 Z"/>' +
      '<circle class="a" cx="80" cy="20" r="11"/>' +
      '<path class="h" d="M69 19 C69 11 74 8 80 8 C86 8 91 11 91 19 C87 14 73 14 69 19 Z"/>',
    'two-people': person(-28, 9.6, 0.92, 'b') + person(30, 14.4, 0.88, 'd', true),
    'car-seats':
      '<path class="w" d="M16 34 Q80 18 144 34 L154 96 H6 Z"/>' +
      '<path class="n" d="M12 31 Q80 13 148 31"/>' +
      '<rect class="w" x="71" y="25" width="18" height="7" rx="3"/>' +
      person(12, 36, 0.5, 'c') + person(68, 36, 0.5, 'b', true) +
      '<path class="i" d="M66 77 L48 96 M122 77 L104 96"/>' +
      '<path class="a" d="M4 92 Q80 82 156 92 V120 H4 Z"/>' +
      '<ellipse class="n" cx="108" cy="90" rx="18" ry="7"/>',
    'car-side': '<path class="g" d="M6 105 H154"/>' + carSide(0, 0, 1, 'd'),
    'car-front34': // the side of the car (facing left) plus its front face, seen from the front-left corner
      '<path class="g" d="M6 106 H154"/>' +
      '<path class="d" d="M50 96 V74 L60 66 L76 63 L88 46 Q91 42 97 42 H126 Q132 42 135 46 L146 63 Q152 66 152 74 V94 Z"/>' +
      '<path class="w" d="M84 62 L94 48 H108 V62 Z M113 48 H126 Q129 48 131 51 L138 62 H113 Z"/>' +
      '<path class="i" d="M110 64 V92 M116 70 H122"/>' +
      '<path class="d" d="M14 76 L50 74 V98 L16 98 Z"/>' +
      '<path class="d" d="M14 76 L30 64 L60 66 L50 74 Z"/>' +
      '<path class="w" d="M30 64 L46 46 L88 46 L76 63 L60 66 Z"/>' +
      '<ellipse class="a" cx="22" cy="81" rx="5" ry="3.5"/><ellipse class="a" cx="43" cy="80" rx="5" ry="3.5"/>' +
      '<path class="i" d="M22 90 H44"/>' +
      '<circle class="w" cx="74" cy="96" r="11"/><circle class="k" cx="74" cy="96" r="3.5"/>' +
      '<circle class="w" cx="134" cy="94" r="11"/><circle class="k" cx="134" cy="94" r="3.5"/>' +
      '<path class="k" d="M17 98 H27 V104 H17 Z M40 98 H49 V104 H40 Z"/>',
    'car-interior':
      '<path class="b" d="M8 28 Q80 8 152 28 L155 52 H5 Z"/>' +
      '<path class="c" d="M5 52 H155 L156 82 H4 Z"/>' +
      '<path class="w" d="M62 82 L77 52 H87 L104 82 Z"/><path class="dash" d="M82 55 V82"/>' +
      '<path class="i" d="M81 10 V18"/><rect class="w" x="70" y="18" width="22" height="8" rx="3"/>' +
      '<path class="a" d="M2 80 Q80 66 158 80 V120 H2 Z"/>' +
      '<rect class="b" x="98" y="88" width="34" height="20" rx="3"/>' +
      '<circle class="n" cx="48" cy="100" r="24"/><circle class="w" cx="48" cy="100" r="7"/>' +
      '<path class="i" d="M24 100 H41 M55 100 H72 M48 107 V124"/>',
    'hands-wheel':
      '<circle class="n" cx="80" cy="64" r="42"/>' +
      '<path class="i" d="M38 66 H68 M92 66 H122 M80 80 V106"/><circle class="w" cx="80" cy="68" r="12"/>' +
      '<path class="b" d="M31 57 L4 92 V120 H22 L33 80 Z"/><path class="b" d="M129 57 L156 92 V120 H138 L127 80 Z"/>' +
      '<path class="a" d="M30 54 C38 50 48 52 50 60 V74 C48 82 38 84 30 80 Z"/>' +
      '<path class="i" d="M36 59 H48 M35 65 H49 M35 71 H49"/>' +
      '<path class="a" d="M130 54 C122 50 112 52 110 60 V74 C112 82 122 84 130 80 Z"/>' +
      '<path class="i" d="M124 59 H112 M125 65 H111 M125 71 H111"/>',
    'mirror-check':
      '<path class="i" d="M6 58 Q16 47 26 58 Q16 69 6 58 Z"/><circle class="k" cx="16" cy="58" r="3"/>' +
      '<path class="g" d="M28 48 Q38 30 54 38"/><path class="i" d="M48 33 L55 38 L48 42"/>' +
      '<path class="n" d="M26 76 H44"/>' +
      '<path class="b" d="M44 36 H122 Q140 36 142 54 L144 76 Q144 96 124 96 H54 Q42 96 42 84 Z"/>' +
      '<path class="w" d="M52 44 H120 Q132 44 134 58 L135 76 Q135 88 122 88 H58 Q50 88 50 80 Z"/>' +
      '<path class="i" d="M56 60 H132 M62 88 L84 60 M124 88 L100 60"/>' +
      '<path class="d" d="M85 76 V71 Q85 67 89 67 H99 Q103 67 103 71 V76 Z"/>' +
      '<circle class="k" cx="89" cy="77" r="2"/><circle class="k" cx="99" cy="77" r="2"/>',
    'road':
      '<rect class="c" x="4" y="4" width="152" height="112" rx="10"/>' +
      '<path class="r" d="M4 44 H64 V4 H96 V44 H156 V76 H96 V116 H64 V76 H4 Z"/>' +
      '<path class="dash" d="M6 60 H56 M104 60 H154 M80 6 V36 M80 84 V114"/>' +
      '<path class="n" d="M60 61 V75 M100 45 V59 M65 40 H79 M81 80 H95"/>' +
      '<rect class="d" x="30" y="63" width="20" height="10" rx="3"/><rect class="b" x="83" y="88" width="10" height="18" rx="3"/>' +
      '<path class="d" d="M104 24 L110 18 H118 L124 24 V32 L118 38 H110 L104 32 Z"/>',
    'highway':
      '<path class="g" d="M4 40 H156"/>' +
      '<circle class="c" cx="16" cy="52" r="9"/><circle class="c" cx="30" cy="48" r="7"/>' +
      '<path class="r" d="M18 116 L72 40 H88 L142 116 Z"/>' +
      '<path class="r" d="M156 78 Q130 82 116 92 L110 82 Q128 70 156 66 Z"/>' +
      '<path class="dash" d="M60 116 L77 42 M100 116 L83 42"/>' +
      '<rect class="d" x="86" y="88" width="14" height="16" rx="3"/><rect class="b" x="68" y="62" width="9" height="10" rx="2"/>' +
      '<path class="i" d="M128 34 V58"/><rect class="c" x="110" y="14" width="36" height="20" rx="3"/><path class="i" d="M117 24 H139"/>',
    'parking':
      '<rect class="r" x="4" y="4" width="152" height="112" rx="10"/>' +
      '<path class="n" d="M20 10 V46 M44 10 V46 M68 10 V46 M92 10 V46 M116 10 V46 M140 10 V46 M20 74 V110 M44 74 V110 M68 74 V110 M92 74 V110 M116 74 V110 M140 74 V110"/>' +
      '<rect class="d" x="24" y="14" width="16" height="28" rx="4"/><rect class="b" x="96" y="14" width="16" height="28" rx="4"/>' +
      '<rect class="c" x="120" y="14" width="16" height="28" rx="4"/><rect class="b" x="48" y="78" width="16" height="28" rx="4"/>' +
      '<rect class="a" x="120" y="78" width="16" height="28" rx="4"/>' +
      '<rect class="g" x="71" y="13" width="18" height="30" rx="3"/><path class="i" d="M76 35 V21 H82 Q86 21 86 25 Q86 29 82 29 H76"/>' +
      '<path class="dash" d="M24 60 H118"/><path class="i" d="M112 55 L120 60 L112 65"/>',
    'classroom':
      '<rect class="w" x="24" y="8" width="112" height="58" rx="6"/>' +
      '<path class="a" d="M42 52 L55 28 L68 52 Z"/><path class="i" d="M80 26 H122 M80 38 H116 M80 50 H108"/>' +
      '<path class="i" d="M20 100 V118 M140 100 V118"/><path class="a" d="M8 88 H152 L146 100 H14 Z"/>' +
      '<path class="w" d="M30 86 Q44 78 58 83 Q72 78 86 86 Z"/><path class="i" d="M58 83 V86"/>' +
      '<path class="b" d="M98 68 H134 V84 H98 Z"/><path class="n" d="M92 87 H140"/>' +
      '<path class="d" d="M60 80 L82 72 L84 76 L62 84 Z"/>',
    'document':
      '<rect class="w" x="16" y="18" width="128" height="84" rx="10"/>' +
      '<path class="b" d="M16 30 Q16 18 28 18 H132 Q144 18 144 30 V34 H16 Z"/>' +
      '<rect class="a" x="26" y="44" width="34" height="46" rx="4"/>' +
      '<circle class="w" cx="43" cy="60" r="7"/><path class="w" d="M31 90 Q31 72 43 72 Q55 72 55 90 Z"/>' +
      '<path class="i" d="M70 50 H130 M70 62 H118"/><rect class="h" x="70" y="72" width="60" height="11" rx="3"/>' +
      '<path class="i" d="M70 93 H104"/>',
    'certificate':
      '<rect class="w" x="14" y="12" width="132" height="96" rx="4"/><rect class="g" x="22" y="20" width="116" height="80" rx="2"/>' +
      '<path class="n" d="M52 36 H108"/><path class="i" d="M40 52 H120 M48 62 H112"/>' +
      '<path class="i" d="M38 86 C44 78 48 92 54 84 S64 80 70 86"/>' +
      '<path class="d" d="M106 92 L101 108 L109 104 L114 110 L117 94 Z"/><circle class="d" cx="112" cy="84" r="12"/>',
    'map':
      '<path class="c" d="M12 22 L56 12 L104 22 L148 12 V98 L104 108 L56 98 L12 108 Z"/>' +
      '<path class="i" d="M56 12 V98 M104 22 V108"/>' +
      '<path class="b" d="M66 42 C76 30 96 36 94 50 C92 62 72 62 66 54 Z"/>' +
      '<path class="dash" d="M22 94 C40 72 50 82 62 68 S98 76 108 58 S130 44 134 36"/>' +
      '<path class="d" d="M136 38 C136 38 126 28 126 22 A10 10 0 1 1 146 22 C146 28 136 38 136 38 Z"/><circle class="w" cx="136" cy="22" r="3.5"/>',
    'pickup':
      '<path class="g" d="M4 101 H156"/>' +
      '<path class="a" d="M12 62 L44 34 L76 62 V100 H12 Z"/>' +
      '<rect class="w" x="36" y="76" width="16" height="24" rx="2"/><rect class="b" x="19" y="68" width="12" height="10" rx="1"/>' +
      '<rect class="b" x="57" y="68" width="12" height="10" rx="1"/>' +
      carSide(74, 43, 0.55, 'd'),
    'logo':
      '<rect class="g" x="30" y="12" width="100" height="96" rx="16"/>' +
      '<rect class="a" x="44" y="26" width="72" height="68" rx="18"/>' +
      '<path class="w" d="M80 36 C82 52 88 58 104 60 C88 62 82 68 80 84 C78 68 72 62 56 60 C72 58 78 52 80 36 Z"/>',
    'photo':
      '<rect class="w" x="14" y="16" width="132" height="88" rx="8"/>' +
      '<circle class="a" cx="112" cy="40" r="10"/>' +
      '<path class="c" d="M15 100 L52 54 L76 80 L96 62 L145 100 Z"/>',
    'video':
      '<rect class="w" x="14" y="14" width="132" height="80" rx="8"/>' +
      '<circle class="a" cx="80" cy="54" r="18"/><path class="h" d="M74 44 L90 54 L74 64 Z"/>' +
      '<path class="i" d="M14 106 H146"/><path class="n" d="M14 106 H60"/><circle class="w" cx="60" cy="106" r="4"/>',
    'qr':
      '<rect class="w" x="38" y="18" width="84" height="84" rx="6"/>' +
      '<rect class="w" x="45" y="25" width="22" height="22" rx="3"/><rect class="h" x="50" y="30" width="12" height="12" rx="1"/>' +
      '<rect class="w" x="93" y="25" width="22" height="22" rx="3"/><rect class="h" x="98" y="30" width="12" height="12" rx="1"/>' +
      '<rect class="w" x="45" y="73" width="22" height="22" rx="3"/><rect class="h" x="50" y="78" width="12" height="12" rx="1"/>' +
      '<path class="h" d="M74 26 h7 v7 h-7z M74 40 h7 v7 h-7z M84 33 h6 v7 h-6z M74 56 h7 v7 h-7z M86 52 h7 v7 h-7z M98 56 h7 v7 h-7z M108 62 h7 v7 h-7z M46 56 h7 v7 h-7z M58 60 h7 v7 h-7z M76 74 h7 v7 h-7z M90 78 h7 v7 h-7z M104 74 h7 v7 h-7z M80 88 h7 v7 h-7z M98 88 h7 v7 h-7z M110 86 h5 v9 h-5z"/>'
  };

  // ---- what each kind is, its usual shape, and how to take it (both languages). Ideas for the car and portrait
  //      kinds come from ~/project_ideas/photo-grade/"Shooting guide - parents in the car.md".
  function t(en, zh) { return { en: en, zh: zh }; }
  var KINDS = {
    'face': { group: 'People', name: t('Headshot', '头像'), ratio: '1:1', icon: 'camera',
      what: t('One face, head and shoulders.', '一个人的脸，拍到肩膀。'),
      angle: t('Phone at eye height, face turned a little.', '手机举到眼睛高度，脸稍微侧一点。'),
      framing: t('Eyes on the upper third line, a little room above the head.', '眼睛放在画面上三分之一，头顶留一点空。'),
      light: t('Soft window light or open shade, from the side or front. No noon sun.', '窗边或阴凉处的柔光，从侧面或正面来。别在中午大太阳下拍。'),
      ways: [t('Against a plain wall, smiling.', '靠着素色的墙，笑一下。'), t('Through the open car window, looking at the camera.', '从打开的车窗往里拍，看镜头。'), t('Outside in open shade, background far behind.', '户外阴凉处，背景离远一点。')] },
    'upper-body': { group: 'People', name: t('Upper body', '半身照'), ratio: '4:5', icon: 'camera',
      what: t('One person from the waist up.', '一个人，腰部以上。'),
      angle: t('Eye height, body turned a little, face to the camera.', '眼睛高度，身体稍微侧，脸朝镜头。'),
      framing: t('Cut at the waist or mid-chest, not at a joint. Hands can show.', '在腰或胸口下面截，别截在关节上。手可以入镜。'),
      light: t('Soft side light, from an overcast sky or the shade of a building.', '侧面柔光，阴天或楼的阴影里最好。'),
      ways: [t('Standing by the car, one arm on the roof.', '站在车旁，一只手搭在车顶。'), t('In the driver\'s seat, turned toward the camera.', '坐在驾驶座，转身看镜头。'), t('Holding a clipboard, mid-explanation.', '拿着记录板，像在讲解。')] },
    'full-body': { group: 'People', name: t('Full body', '全身照'), ratio: '9:16', icon: 'camera',
      what: t('The whole person, head to shoes.', '整个人，从头到脚。'),
      angle: t('Phone at waist height and step back. Don\'t tilt down.', '手机放在腰的高度，人往后退，别从上往下拍。'),
      framing: t('A little room under the feet and above the head.', '脚下和头顶都留一点空。'),
      light: t('Open shade, even light on the whole body.', '阴凉处，全身光线均匀。'),
      ways: [t('Standing by the car door.', '站在车门旁。'), t('Walking toward the camera.', '朝镜头走过来。'), t('Next to the school sign on the car.', '站在车上的驾校标志旁边。')] },
    'two-people': { group: 'People', name: t('Two people', '两人合照'), ratio: '3:2', icon: 'camera',
      what: t('Two people together, waist up.', '两个人一起，腰部以上。'),
      angle: t('Eye height, both faces the same distance from the phone.', '眼睛高度，两张脸离手机一样远。'),
      framing: t('Shoulders close, eyes on the upper third.', '肩膀靠近，眼睛在上三分之一。'),
      light: t('Soft light on both faces, nobody in shadow.', '两张脸都有柔光，别一个亮一个暗。'),
      ways: [t('Side by side by the car, talking to each other.', '并排站在车旁，互相聊着天。'), t('Laughing at a story, not posing.', '讲个趣事一起笑，不摆姿势。'), t('One in the driver\'s seat, one leaning on the window.', '一个坐驾驶座，一个靠在车窗边。')] },
    'car-seats': { group: 'Driving', name: t('Instructor and student in the car', '车里前排两人'), ratio: '16:9', icon: 'camera',
      what: t('Two people in the front seats, seen through the window or windshield.', '前排两个人，从车窗或挡风玻璃拍进去。'),
      angle: t('Outside the driver\'s window at eye level, or from the back seat over a shoulder.', '在驾驶座车窗外、眼睛高度拍，或者从后座越过肩膀拍。'),
      framing: t('Both faces, the wheel and the hands in frame. Leave one side clear for text.', '两张脸、方向盘和手都在画面里，一侧留空放文字。'),
      light: t('Overcast or shade, light through the side window onto the faces. No bright window behind them.', '阴天或阴凉处，光从侧窗照到脸上。人身后别是很亮的窗。'),
      safety: t('Parked, engine off, seatbelts on, hands at 9 and 3, no phone in hand.', '车停好、熄火、系好安全带，双手在 9 点和 3 点，手里不拿手机。'),
      ways: [t('Through the open driver\'s window, at 2x.', '从打开的驾驶座车窗拍，用 2x。'), t('From the back seat, the instructor pointing ahead.', '坐后座越过肩膀拍，教练指着前方。'), t('Through the windshield, a dark jacket held above the phone to cut reflections.', '从挡风玻璃外拍，手机上方挡一件深色外套，减少反光。')] },
    'car-side': { group: 'Driving', name: t('Car, side view', '车侧面'), ratio: '3:2', icon: 'camera',
      what: t('The whole car from the side.', '整辆车的侧面。'),
      angle: t('Phone at door-handle height, square to the car.', '手机放在门把手高度，正对车身。'),
      framing: t('The whole car with room at both ends, wheels fully in.', '拍全车，前后都留空，轮子完整。'),
      light: t('Overcast or late afternoon. Check you aren\'t reflected in the paint.', '阴天或傍晚。注意车身别映出自己。'),
      ways: [t('Clean car on a quiet street.', '洗干净，停在安静的街边。'), t('With the school sign on the door.', '车门上贴着驾校标志。'), t('Trees behind it, not other cars.', '背景是树，不是别的车。')] },
    'car-front34': { group: 'Driving', name: t('Car, front corner', '车头斜侧'), ratio: '3:2', icon: 'camera',
      what: t('The car from a front corner, showing the front and one side.', '从车头斜前方拍，看到车头和一侧。'),
      angle: t('Stand off the front corner, phone at headlight height, front wheels turned a little toward you.', '站在车头斜前方，手机在车灯高度，前轮稍微朝你转。'),
      framing: t('The whole car, a bit more room in front of it.', '拍全车，车头前面多留一点空。'),
      light: t('Soft light, low sun from the side.', '柔光，低角度的太阳从侧面来。'),
      ways: [t('Parked in an empty lot.', '停在空旷的停车场。'), t('At a curb, like outside a test centre.', '停在路边，像考场门口那样。'), t('Instructor standing by the front door.', '教练站在前门旁边。')] },
    'car-interior': { group: 'Driving', name: t('Car interior, dashboard', '车内仪表台'), ratio: '16:9', icon: 'camera',
      what: t('The driver\'s view of the wheel, dashboard and road ahead.', '从驾驶座看出去的样子，方向盘、仪表台和前方的路。'),
      angle: t('From the middle of the back seat, phone at head height.', '从后排中间往前拍，手机在头的高度。'),
      framing: t('Wheel on the left third, the road through the windshield.', '方向盘在左边三分之一，挡风玻璃外能看到路。'),
      light: t('An overcast day, so the windshield isn\'t a white hole. Tap the road to set exposure.', '阴天拍，挡风玻璃才不会一片白。点一下窗外的路来定亮度。'),
      ways: [t('Empty car, engine off.', '车里没人，熄火。'), t('With hands at 9 and 3.', '双手放在 9 点和 3 点。'), t('Dashboard tidy, no phone mount or clutter.', '仪表台收拾干净，别放手机架和杂物。')] },
    'hands-wheel': { group: 'Driving', name: t('Hands on the wheel', '双手握方向盘'), ratio: '3:2', icon: 'camera',
      what: t('Close-up of hands at 9 and 3.', '双手在 9 点和 3 点握方向盘的特写。'),
      angle: t('From the passenger seat, or over the driver\'s shoulder.', '从副驾驶拍，或越过司机肩膀拍。'),
      framing: t('The wheel fills most of the frame.', '方向盘占大部分画面。'),
      light: t('Soft light on the hands, no hard shadow from the roof.', '手上是柔光，别有车顶的硬阴影。'),
      safety: t('Parked, engine off.', '车停好、熄火。'),
      ways: [t('Both hands, wheel centred.', '两只手都拍到，方向盘居中。'), t('One hand and the turn signal stalk.', '一只手加转向灯拨杆。'), t('Hands passing the wheel in a turn (parked, wheel turning slowly).', '转弯时双手交替打方向（停着车慢慢转）。')] },
    'mirror-check': { group: 'Driving', name: t('Mirror check', '看后视镜'), ratio: '4:5', icon: 'camera',
      what: t('Eyes on the mirror, or a shoulder check for the blind spot.', '看后视镜，或转头看盲区。'),
      angle: t('From the passenger seat toward the driver, or outside with the side mirror in front.', '从副驾驶拍向司机，或者在车外，把侧镜放在前景。'),
      framing: t('Mirror sharp in the foreground, the face in it or turning.', '镜子在前景、清晰，脸在镜子里或正在转头。'),
      light: t('Shade. Keep the sun out of the mirror.', '阴凉处，别让太阳照进镜子。'),
      ways: [t('Face reflected in the side mirror.', '侧镜里映出脸。'), t('The head turning for the blind spot.', '转头看盲区的那一下。'), t('Eyes in the rear-view mirror.', '车内后视镜里的眼睛。')] },
    'road': { group: 'Driving', name: t('Road or intersection', '路口'), ratio: '16:9', icon: 'camera',
      what: t('A local road or intersection where lessons happen.', '平时上课常走的路或路口。'),
      angle: t('From the sidewalk at a corner, or through the windshield of a parked car.', '站在路口的人行道上拍，或停好车从挡风玻璃往外拍。'),
      framing: t('The road leading into the picture, signs readable, horizon level.', '路往画面里延伸，路牌看得清，地平线放平。'),
      light: t('Morning or late afternoon, not noon.', '早上或傍晚，别在中午。'),
      safety: t('Never shoot while driving.', '开车时不拍。'),
      ways: [t('A stop sign at a quiet four-way stop.', '安静的四向停车路口。'), t('A roundabout.', '环岛。'), t('The street outside a test centre.', '考场外面的街道。')] },
    'highway': { group: 'Driving', name: t('Highway', '高速'), ratio: '16:9', icon: 'camera',
      what: t('Highway lanes, a ramp, merging traffic.', '高速上的车道、匝道和汇入的车流。'),
      angle: t('From a pedestrian bridge over the highway, or a safe spot beside a ramp.', '站在高速上方的人行天桥上拍，或在匝道旁安全的地方拍。'),
      framing: t('Lanes leading into the picture, horizon on the upper third.', '车道往画面里延伸，地平线在上三分之一。'),
      light: t('Morning or evening, sun from the side.', '早上或傍晚，太阳在侧面。'),
      ways: [t('A ramp merging onto the 401 or QEW.', '汇入 401 或 QEW 的匝道。'), t('A highway sign, sharp.', '高速路牌，拍清楚。'), t('Light trails at dusk (night mode on a tripod).', '黄昏的车灯光轨（三脚架加夜间模式）。')] },
    'parking': { group: 'Driving', name: t('Parking lot', '停车场'), ratio: '3:2', icon: 'camera',
      what: t('Parking practice with lines, cones or a parked car.', '练停车的场景，车位线、雪糕筒或停好的车。'),
      angle: t('From a little higher (standing on a curb), looking down at the lines.', '站高一点（比如路沿上），往下拍车位线。'),
      framing: t('Car between the lines, the lines leading in.', '车停在线中间，车位线引向画面里。'),
      light: t('Overcast, so the lines don\'t glare.', '阴天拍，线不反光。'),
      ways: [t('Car backing into a spot.', '倒车入位。'), t('Parallel parked at a curb.', '沿路边平行停车。'), t('Cones set out for practice.', '摆好练习用的雪糕筒。')] },
    'pickup': { group: 'Driving', name: t('Car at a home (pickup)', '上门接送'), ratio: '3:2', icon: 'camera',
      what: t('The lesson car waiting outside a home.', '教练车停在家门口等学员。'),
      angle: t('From the sidewalk, phone at chest height.', '站在人行道上，手机在胸口高度。'),
      framing: t('Car in front, the house soft behind it. No readable house number.', '车在前面，房子在后面虚一点。门牌号别拍清楚。'),
      light: t('Morning light, sun behind you.', '早上的光，太阳在你身后。'),
      privacy: t('Use your own driveway, not a student\'s or a neighbour\'s home.', '在自己家门口拍，别拍学员家或邻居家。'),
      ways: [t('Instructor waving from the car.', '教练在车里挥手。'), t('Someone walking out to the car.', '有人走出家门上车。'), t('Car at the curb, door open.', '车停路边，车门开着。')] },
    'classroom': { group: 'Places and things', name: t('Desk or study', '桌面学习'), ratio: '3:2', icon: 'camera',
      what: t('Studying with the handbook, notes, or practice questions on a laptop.', '学习的样子，手册、笔记，或电脑上的练习题。'),
      angle: t('From above at about 45 degrees, or from the side at desk height.', '从斜上方 45 度拍，或在桌面高度侧拍。'),
      framing: t('The book or screen is the subject. Hands can show.', '书或屏幕是主角，手可以入镜。'),
      light: t('Daylight from a window, lamp off.', '窗边的自然光，关掉台灯。'),
      ways: [t('The open driver\'s handbook with a pencil.', '翻开的驾驶手册和一支笔。'), t('A laptop showing the practice page.', '电脑上开着备考页面。'), t('The instructor sketching a turn on paper.', '教练在纸上画图讲转弯。')] },
    'document': { group: 'Places and things', name: t('ID or document', '证件'), ratio: '3:2', icon: 'camera',
      what: t('A licence or document, with the numbers covered.', '驾照或证件，号码要遮住。'),
      angle: t('Straight from above, phone parallel to the card.', '从正上方拍，手机和证件平行。'),
      framing: t('The card fills most of the frame, edges straight.', '证件占大部分画面，边要正。'),
      light: t('Even daylight, no glare on the plastic.', '均匀的自然光，塑料面别反光。'),
      privacy: t('Cover the licence number, birth date and address before it goes online.', '上网前遮住驾照号码、生日和地址。'),
      ways: [t('Held in a hand, the number under the thumb.', '手拿着，拇指压住号码。'), t('Flat on a plain table.', '平放在素色桌面上。')] },
    'certificate': { group: 'Places and things', name: t('Certificate', '证书'), ratio: '4:3', icon: 'camera',
      what: t('A certificate or award, flat and readable.', '证书或奖状，平整、看得清。'),
      angle: t('Straight on, phone parallel to the paper.', '正对着拍，手机和纸平行。'),
      framing: t('The whole page with a thin margin, or held by the person.', '整张纸，四周留一点边；或者本人拿着。'),
      light: t('Window light, and no shadow of the phone on it.', '窗边的光，别让手机的影子落在纸上。'),
      ways: [t('On a table.', '平放在桌上。'), t('Held up by its owner.', '本人拿着。'), t('Framed on a wall.', '挂在墙上的相框里。')] },
    'map': { group: 'Places and things', name: t('Map', '地图'), ratio: '16:9', icon: 'file',
      what: t('Where lessons happen, as a drawn map or a map screenshot.', '上课的范围，画的地图或地图截图。'),
      angle: t('A screenshot or drawing works better than a photo.', '截图或画图比拍照好。'),
      framing: t('The main area in the middle, place names readable on a phone.', '主要区域在中间，手机上也能看清地名。'),
      light: t('No light needed. Use a map service whose terms allow it, and credit it.', '不用管光线。用条款允许的地图服务，并注明来源。'),
      ways: [t('A circle around the service area.', '画一圈服务范围。'), t('Test centres marked.', '标出考场。'), t('A map drawn in the site\'s own style.', '按网站风格画一张地图。')] },
    'logo': { group: 'Files', name: t('Logo', '标志'), ratio: '1:1', icon: 'file',
      what: t('The logo or wordmark file.', '标志或字标的文件。'),
      angle: t('Use the file itself, not a photo of it.', '用原文件，别拍照。'),
      framing: t('SVG, or PNG with a see-through background, with empty space around it.', 'SVG，或透明背景的 PNG，四周留空。'),
      light: t('Not a photo, so no light needed.', '不是照片，不用管光线。'),
      ways: [t('Wordmark on a light background.', '浅色背景上的字标。'), t('Square icon version (from the icon kit).', '方形图标版（用图标库做）。'), t('One-colour version for print.', '印刷用的单色版。')] },
    'qr': { group: 'Files', name: t('QR code', '二维码'), ratio: '1:1', icon: 'file',
      what: t('A QR code image (WeChat, payment or a link).', '二维码图片（微信、付款或链接）。'),
      angle: t('Save it from the app. Don\'t photograph a screen.', '从 App 里保存图片，别对着屏幕拍。'),
      framing: t('Square, with a white margin all round.', '正方形，四周留白边。'),
      light: t('Not a photo, so no light needed.', '不是照片，不用管光线。'),
      ways: [t('In WeChat, open Me, tap your profile, then My QR Code, the ··· menu and Save Image.', '在微信里打开“我”，点头像，进“我的二维码”，点右上角的 ···，选“保存图片”。')] },
    'photo': { group: 'Files', name: t('Photo', '照片'), ratio: '3:2', icon: 'camera',
      what: t('Any photo.', '任意一张照片。'),
      angle: t('Eye height unless there is a reason not to.', '一般在眼睛高度拍。'),
      framing: t('One clear subject, horizon level.', '只有一个主体，地平线放平。'),
      light: t('Soft light, such as overcast, open shade, or near sunrise or sunset.', '要柔光，阴天、阴凉处，或日出日落前后都行。'),
      ways: [t('Wide, for computers.', '横拍，给电脑看。'), t('Tall, for phones.', '竖拍，给手机看。')] },
    'video': { group: 'Files', name: t('Video', '视频'), ratio: '16:9', icon: 'play',
      what: t('A short video clip.', '一段短视频。'),
      angle: t('Phone steady in both hands, or resting on something.', '双手拿稳，或者靠在东西上。'),
      framing: t('Horizontal for a website, 15 to 30 seconds.', '网站用横拍，15 到 30 秒。'),
      light: t('Soft, even light. Dome light off.', '光线柔和均匀，关掉车顶灯。'),
      ways: [t('A hello in Chinese and English.', '用中英文打个招呼。'), t('A slow walk around the car.', '绕车慢慢走一圈。'), t('Explaining a mirror check, parked.', '停着车，讲怎么看后视镜。')] }
  };

  var EVERY = [t('Wipe the lens with a shirt first.', '先用衣服擦一下镜头。'),
    t('Use the 1x or 2x lens. 0.5x stretches faces.', '用 1x 或 2x 镜头，0.5x 会把脸拉变形。'),
    t('Tap and hold on the subject to lock focus, then slide brightness down a little.', '长按画面里的人锁定对焦，再把亮度往下拉一点。'),
    t('No flash, no beauty filter. Take a few bursts and keep the best.', '不开闪光灯，不开美颜。多拍几张，挑最好的。')];
  var WORDS = { how: t('How to shoot', '怎么拍'), howLong: t('How to take this photo', '怎么拍这张照片'), howFile: t('What to send', '要什么文件'), angle: t('Angle', '角度'),
    framing: t('Framing', '构图'), light: t('Light', '光线'), ways: t('Ways to shoot it', '几种拍法'), waysFile: t('Ways to make it', '几种做法'), every: t('Every photo', '每张都要'),
    safety: t('Safety', '安全'), privacy: t('Privacy', '隐私'), size: t('Size', '尺寸'), close: t('Close', '关闭'),
    text: t('Text here', '文字区'), goes: t('Goes here', '这里放'), photo: t('Photo', '照片'), file: t('File', '文件'), video: t('Video', '视频') };

  var ICON = { // small label icons in the icon kit's line style
    camera: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    play: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>' };
  function icon(n) { return '<svg class="k-ph-ico" viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + '</svg>'; }

  var uid = 0;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pick(v, lang) { // v: string or {en, zh}; returns HTML in the chosen language
    if (v == null) return '';
    if (typeof v === 'string') return esc(v);
    if (lang === 'pair') return '<span lang="zh">' + esc(v.zh || v.en || '') + '</span><span lang="en">' + esc(v.en || v.zh || '') + '</span>';
    return esc(v[lang] || v.en || v.zh || '');
  }
  function parseRatio(r) { var m = /^(\d+(?:\.\d+)?)\s*[:x/]\s*(\d+(?:\.\d+)?)$/.exec(String(r || '')); return m ? [+m[1], +m[2]] : null; }
  function sizeFor(r) { // a sensible pixel size to export at
    var p = parseRatio(r); if (!p) return '';
    var w, h;
    if (p[0] === p[1]) { w = h = 1600; } else if (p[0] > p[1]) { w = 1920; h = Math.round(1920 * p[1] / p[0]); } else { h = 1920; w = Math.round(1920 * p[0] / p[1]); }
    return w + ' × ' + h + ' px';
  }

  var LONG = { // variant 'b': the same person with long hair (so two instructors don't look alike)
    'face': '<path class="h" d="M56 48 C53 24 68 18 80 18 C93 18 108 25 104 48 L108 86 C96 90 64 90 52 86 Z"/>',
    'upper-body': '<path class="h" d="M61 46 C58 26 70 20 80 20 C92 20 102 26 99 46 L102 70 C94 73 66 73 58 70 Z"/>' };
  function art(kind, variant) {
    var id = 'kph' + (++uid), extra = variant === 'b' && LONG[kind] ? LONG[kind] : '';
    return '<svg class="k-ph-art" viewBox="0 0 160 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<defs><filter id="' + id + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="1" seed="' + (uid % 7 + 2) + '" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G"/></filter></defs>' +
      '<g filter="url(#' + id + ')">' + extra + (ART[kind] || ART.photo) + '</g></svg>';
  }

  function fromData(el) {
    var d = el.dataset, o = {};
    if (d.ph) o.kind = d.ph;
    if (d.phRatio) o.ratio = d.phRatio;
    if (d.phNoteZh || d.phNoteEn) o.note = { zh: d.phNoteZh, en: d.phNoteEn }; else if (d.phNote) o.note = d.phNote;
    if (d.phTitleZh || d.phTitleEn) o.title = { zh: d.phTitleZh, en: d.phTitleEn }; else if (d.phTitle) o.title = d.phTitle;
    if (d.phWaysZh || d.phWaysEn) {
      var z = (d.phWaysZh || '').split('|'), e = (d.phWaysEn || '').split('|');
      o.ways = z.map(function (s, i) { return { zh: s, en: e[i] || s }; });
    } else if (d.phWays) o.ways = d.phWays.split('|');
    ['lang', 'safe', 'tint', 'keep', 'variant'].forEach(function (k) { var v = d['ph' + k[0].toUpperCase() + k.slice(1)]; if (v) o[k] = v; });
    if (d.phThirds != null) o.thirds = d.phThirds !== 'off';
    if (d.phGuide === 'off') o.guide = false;
    return o;
  }

  function placeholder(el, opts) {
    if (!el) return null;
    opts = Object.assign({}, fromData(el), opts || {});
    var kind = KINDS[opts.kind] ? opts.kind : 'photo', K = KINDS[kind], lang = opts.lang || 'en';
    var ratio = opts.ratio || K.ratio, pr = parseRatio(ratio);
    var keep = opts.keep ? Array.prototype.slice.call(el.querySelectorAll(opts.keep)) : [];
    keep.forEach(function (k) { k.parentNode.removeChild(k); });
    var label = opts.title ? pick(opts.title, lang) : pick(K.name, lang);
    var kindWord = WORDS[K.icon === 'play' ? 'video' : K.icon === 'file' ? 'file' : 'photo'];
    el.classList.add('k-ph');
    el.classList.toggle('k-ph--auto', !pr);
    if (opts.tint) el.classList.add('k-ph--' + opts.tint);
    if (pr) el.style.aspectRatio = pr[0] + ' / ' + pr[1];
    el.setAttribute('role', 'img');
    var aria = (typeof opts.note === 'object' && opts.note) ? (opts.note[lang === 'zh' ? 'zh' : 'en'] || opts.note.zh || '') : (opts.note || '');
    el.setAttribute('aria-label', (lang === 'zh' ? '照片待补：' : 'Photo to come: ') + (K.name[lang === 'zh' ? 'zh' : 'en']) + (aria ? '. ' + aria : ''));
    el.dataset.phDone = kind;
    el.innerHTML =
      (opts.thirds ? '<div class="k-ph-thirds" aria-hidden="true"></div>' : '') +
      (opts.safe === 'left' || opts.safe === 'right' ? '<div class="k-ph-safe k-ph-safe--' + opts.safe + '" aria-hidden="true"><span>' + pick(WORDS.text, lang) + '</span></div>' : '') +
      '<div class="k-ph-in' + (opts.safe ? ' k-ph-in--' + opts.safe : '') + '">' +
        '<div class="k-ph-top"><span class="k-ph-kind">' + icon(K.icon) + '<span class="k-ph-word">' + pick(kindWord, lang) + ' · </span><b>' + label + '</b></span>' +
          '<span class="k-ph-keep"></span><span class="k-ph-ratio">' + esc(pr ? ratio : '') + '</span></div>' +
        '<div class="k-ph-stage">' + art(kind, opts.variant) + '</div>' +
        '<div class="k-ph-bottom"><p class="k-ph-note">' + (opts.note ? pick(opts.note, lang) : pick(K.what, lang)) + '</p>' +
          (opts.guide === false ? '' : '<button type="button" class="k-ph-howbtn">' + pick(K.icon === 'file' ? WORDS.howFile : WORDS.how, lang) + '</button>') +
        '</div></div>';
    var slot = el.querySelector('.k-ph-keep');
    keep.forEach(function (k) { slot.appendChild(k); });
    if (!pr) el.querySelector('.k-ph-ratio').remove();
    var btn = el.querySelector('.k-ph-howbtn');
    if (opts.guide !== false) {
      el.classList.add('k-ph--opens');
      el.onclick = function (e) { if (e.target.closest('a')) return; e.preventDefault(); openGuide(kind, opts, lang, ratio, btn || el); };
    }
    return el;
  }

  // ---- the guide sheet (one for the page)
  var sheet = null, lastBtn = null;
  function closeGuide() { if (sheet && !sheet.hidden) { sheet.hidden = true; if (lastBtn) lastBtn.focus(); } }
  function guideHTML(kind, opts, lang, ratio) {
    var K = KINDS[kind], ways = (opts.ways || []).concat(K.ways || []), rows = '';
    function row(w, v) { return v ? '<div class="k-ph-grow"><dt>' + pick(WORDS[w], lang) + '</dt><dd>' + pick(v, lang) + '</dd></div>' : ''; }
    rows += row('goes', opts.note || K.what) + row('angle', K.angle) + row('framing', K.framing) + row('light', K.light) +
      row('safety', K.safety) + row('privacy', K.privacy);
    var sz = sizeFor(ratio);
    if (sz) rows += '<div class="k-ph-grow"><dt>' + pick(WORDS.size, lang) + '</dt><dd>' + esc(ratio) + ' · ' + esc(sz) + (lang === 'zh' ? ' 或更大' : lang === 'pair' ? '<span lang="zh"> 或更大</span><span lang="en"> or larger</span>' : ' or larger') + '</dd></div>';
    return '<div class="k-ph-sheetbox" role="dialog" aria-modal="true" aria-label="' + esc(K.name[lang === 'zh' ? 'zh' : 'en']) + '">' +
      '<div class="k-ph-sheethead"><div class="k-ph-sheetart">' + art(kind, opts.variant) + '</div><div><div class="k-ph-sheetkicker">' + pick(K.icon === 'file' ? WORDS.howFile : WORDS.howLong, lang) + '</div>' +
      '<h3>' + (opts.title ? pick(opts.title, lang) : pick(K.name, lang)) + '</h3></div></div>' +
      '<dl class="k-ph-guide">' + rows + '</dl>' +
      (ways.length ? '<h4>' + pick(K.icon === 'file' ? WORDS.waysFile : WORDS.ways, lang) + '</h4><ol class="k-ph-ways">' + ways.map(function (w) { return '<li>' + pick(w, lang) + '</li>'; }).join('') + '</ol>' : '') +
      (K.icon === 'camera' ? '<h4>' + pick(WORDS.every, lang) + '</h4><ul class="k-ph-every">' + EVERY.map(function (w) { return '<li>' + pick(w, lang) + '</li>'; }).join('') + '</ul>' : '') +
      '<button type="button" class="k-ph-close">' + pick(WORDS.close, lang) + '<span class="k-kbd">Esc</span></button></div>';
  }
  function openGuide(kind, opts, lang, ratio, btn) {
    if (!sheet) {
      sheet = document.createElement('div'); sheet.className = 'k-ph-sheet'; sheet.hidden = true; document.body.appendChild(sheet);
      sheet.addEventListener('click', function (e) { if (e.target === sheet || e.target.closest('.k-ph-close')) closeGuide(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeGuide(); });
    }
    lastBtn = btn;
    sheet.innerHTML = guideHTML(kind, opts, lang, ratio);
    sheet.hidden = false;
    sheet.querySelector('.k-ph-close').focus();
  }

  function scan(rootEl) {
    var list = (rootEl || document).querySelectorAll('[data-ph]:not([data-ph-done])');
    Array.prototype.forEach.call(list, function (el) { placeholder(el); });
    return list.length;
  }

  placeholder.KINDS = KINDS;
  placeholder.kinds = Object.keys(KINDS);
  placeholder.art = art;
  placeholder.scan = scan;
  placeholder.open = function (kind, opts) { openGuide(KINDS[kind] ? kind : 'photo', opts || {}, (opts && opts.lang) || 'en', (opts && opts.ratio) || (KINDS[kind] || KINDS.photo).ratio, null); };
  placeholder.close = closeGuide;
  placeholder.RATIOS = ['1:1', '4:5', '3:2', '16:9', '9:16'];
  root.KitPlaceholder = placeholder;
  if (root.Kit) root.Kit.placeholder = placeholder; else root.Kit = { placeholder: placeholder };

  // Fill [data-ph] boxes now (the script sits at the end of the page) and again once the page has loaded.
  if (typeof document !== 'undefined') {
    scan();
    document.addEventListener('DOMContentLoaded', function () { scan(); if (root.Kit && !root.Kit.placeholder) root.Kit.placeholder = placeholder; });
  }
})(typeof window !== 'undefined' ? window : this);
