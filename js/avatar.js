/* DartPro 0.50 – Ganzkörper-Avatare als SVG. Reine Darstellung, Käufe laufen über dart_rewards_account. */
(function(root){
'use strict';
const SKIN={skin_1:'#f6d3b3',skin_2:'#e8b48f',skin_3:'#c98d62',skin_4:'#9a643f',skin_5:'#6b4428'};
const DEFAULTS={skin:'skin_2',body:'body_classic',hair:'hair_short',top:'top_club',pants:'pants_jeans',shoes:'shoes_sneaker'};
const SLOTS=[['skin','Haut'],['body','Figur'],['hair','Frisur'],['hat','Kopf'],['face','Gesicht'],['top','Oberteil'],['pants','Hose'],['shoes','Schuhe'],['extra','In der Hand']];
const OPTIONAL=['hat','face','extra'];
let uid=0;
// 0.63: Kleider, Röcke, Tops, Jeans, Frisuren und eine Figur mit Taille.
const DRESSES=new Set(['top_dress','top_sundress','top_dirndl','top_sequin']);
const SLEEVELESS=new Set(['top_tank','top_crop','top_sundress','top_sequin']);
const SKIRTS=new Set(['pants_skirt','pants_mini']);
const SLIM=new Set(['pants_skinny','pants_leggings']);
function look(raw){const l={...DEFAULTS};for(const [k,v] of Object.entries(raw||{}))if(typeof v==='string'&&/^[a-z0-9_]+$/.test(v))l[k]=v;return l;}
function shade(hex,f){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;const t=f<0?0:255,p=Math.abs(f);r=Math.round((t-r)*p+r);g=Math.round((t-g)*p+g);b=Math.round((t-b)*p+b);return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);}

// ---------- Hinterer Layer (hinter dem Körper) ----------
function back(l,id){
 let s='';
 if(l.top==='top_hero')s+='<path d="M38 80 L82 80 L98 178 Q60 190 22 178 Z" fill="#d7263d"/><path d="M38 80 L82 80 L90 120 Q60 128 30 120Z" fill="#b51d31"/>';
 if(l.hair==='hair_long')s+=`<path d="M34 46 Q30 92 40 100 L80 100 Q90 92 86 46 Z" fill="#3b2416"/>`;
 if(l.hair==='hair_mullet')s+=`<path d="M38 50 Q36 90 46 94 L74 94 Q84 90 82 50 Z" fill="#9a6a2f"/>`;
 if(l.hair==='hair_waves')s+='<path d="M33 46 Q26 74 32 98 Q36 112 46 108 Q42 118 52 116 L68 116 Q78 118 74 108 Q84 112 88 98 Q94 74 87 46 Z" fill="#4a2c18"/><path d="M36 70 q6 8 0 16 q-5 8 2 16 M84 70 q-6 8 0 16 q5 8 -2 16" stroke="#3a2212" stroke-width="2" fill="none"/>';
 if(l.hair==='hair_curls')s+='<g fill="#5a3520">'+[[34,60],[32,74],[36,88],[42,100],[86,60],[88,74],[84,88],[78,100],[50,104],[60,106],[70,104]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="9"/>`).join('')+'</g>';
 if(l.hair==='hair_bob')s+='<path d="M33 46 Q31 66 34 76 Q46 82 60 80 Q74 82 86 76 Q89 66 87 46 Z" fill="#4a2c18"/>';
 if(l.hair==='hair_ponytail')s+='<path d="M80 34 Q100 40 98 70 Q96 92 86 104 Q90 84 86 66 Q84 48 76 40 Z" fill="#4a2c18"/><path d="M90 52 q4 18 -2 36" stroke="#3a2212" stroke-width="2" fill="none"/>';
 if(l.top==='top_hoodie')s+='<path d="M40 82 Q60 66 80 82 L76 92 Q60 84 44 92Z" fill="#232831"/>';
 return s;
}
// ---------- Beine & Hose ----------
function legs(l,skin,id){
 const p=l.pants,dress=DRESSES.has(l.top),skirt=SKIRTS.has(p);let s='';
 const short=p==='pants_shorts'||p==='pants_leder'||p==='pants_kilt';
 // Haut der Beine (sichtbar bei kurzen Hosen)
 s+=`<rect x="44" y="130" width="13" height="52" rx="5" fill="${skin}"/><rect x="63" y="130" width="13" height="52" rx="5" fill="${skin}"/>`;
 const fills={pants_jeans:'#3b5b8c',pants_shorts:'#c9a66b',pants_jogger:'#7d838e',pants_golf:`url(#golf${id})`,pants_leder:'#7a4a25',pants_glitter:`url(#glit${id})`,pants_pyjama:`url(#pj${id})`,pants_camo:`url(#camo${id})`,pants_kilt:`url(#tartan${id})`};
 if(dress)return s; // Kleid: nur Beine, der Rock kommt mit dem Oberteil
 if(skirt){
  if(p==='pants_skirt')s+='<path d="M39 120 H81 L89 162 Q60 168 31 162 Z" fill="#2b3a67"/><path d="M47 122 L42 164 M55 122 L53 166 M65 122 L67 166 M73 122 L78 164" stroke="#1f2b4d" stroke-width="1.4"/><rect x="39" y="118" width="42" height="7" rx="3" fill="#1f2b4d"/>';
  if(p==='pants_mini')s+='<path d="M40 120 H80 L85 148 Q60 152 35 148 Z" fill="#5a80b8"/><path d="M40 125 H80" stroke="#c9a14a" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M60 125 V150" stroke="#46689a" stroke-width="1.2"/><path d="M37 145 Q60 149 83 145" stroke="#c9a14a" stroke-width="1.2" stroke-dasharray="3 2" fill="none"/><rect x="47" y="129" width="8" height="7" rx="1.5" fill="none" stroke="#46689a" stroke-width="1"/>';
  return s;
 }
 const fills2={pants_skinny:'#23262d',pants_mom:'#9dbde3',pants_leggings:'#15161a'};
 const f=fills[p]||fills2[p]||fills.pants_jeans,end=short?158:182;
 const slim=SLIM.has(p)?2:0;
 s+=`<rect x="40" y="${p==='pants_mom'?118:124}" width="40" height="${p==='pants_mom'?22:16}" rx="6" fill="${f}"/><rect x="${42+slim}" y="130" width="${16-slim}" height="${end-130}" rx="5" fill="${f}"/><rect x="62" y="130" width="${16-slim}" height="${end-130}" rx="5" fill="${f}"/>`;
 if(p==='pants_skinny')s+=`<path d="M51 136 V178 M68 136 V178" stroke="#383c45" stroke-width="1"/><ellipse cx="51" cy="150" rx="4.2" ry="1.6" fill="${skin}"/><ellipse cx="51" cy="155" rx="3.4" ry="1.2" fill="${skin}"/><ellipse cx="69" cy="160" rx="4" ry="1.5" fill="${skin}"/><path d="M40 129 H80" stroke="#9aa0aa" stroke-width="1.2" stroke-dasharray="3 2"/>`;
 if(p==='pants_leggings')s+='<path d="M47 134 V178 M67 134 V178" stroke="#3a3d46" stroke-width="2" opacity=".8"/>';
 if(p==='pants_mom')s+='<path d="M50 134 V172 M70 134 V172" stroke="#7d9fc8" stroke-width="1.2"/><rect x="42" y="171" width="16" height="7" rx="2" fill="#c3d8f0"/><rect x="62" y="171" width="16" height="7" rx="2" fill="#c3d8f0"/><path d="M40 123 H80" stroke="#c9a14a" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="60" cy="121" r="1.6" fill="#c9a14a"/>';
 if(p==='pants_jeans')s+='<path d="M50 136 V178 M70 136 V178" stroke="#2c4670" stroke-width="1.2"/><path d="M40 129 H80" stroke="#c9a14a" stroke-width="1.5" stroke-dasharray="3 2"/>';
 if(p==='pants_jogger')s+='<rect x="42" y="174" width="16" height="7" rx="3" fill="#5f646d"/><rect x="62" y="174" width="16" height="7" rx="3" fill="#5f646d"/><path d="M45 132 V172 M75 132 V172" stroke="#e8e8e8" stroke-width="2"/>';
 if(p==='pants_leder')s+='<path d="M46 126 l6 32 M74 126 l-6 32" stroke="#5a3418" stroke-width="1.4"/><rect x="44" y="164" width="13" height="18" rx="3" fill="#f3f0e6"/><rect x="63" y="164" width="13" height="18" rx="3" fill="#f3f0e6"/><path d="M44 168h13M44 172h13M63 168h13M63 172h13" stroke="#3f7a3a" stroke-width="1.2"/>';
 if(p==='pants_kilt')s+=`<path d="M38 124 H82 L86 160 H34 Z" fill="url(#tartan${id})"/><path d="M46 126 L44 160 M56 126 L56 160 M66 126 L68 160 M76 126 L80 160" stroke="#0006" stroke-width=".8"/><rect x="56" y="132" width="8" height="10" rx="2" fill="#f3f0e6"/><rect x="44" y="166" width="13" height="16" rx="3" fill="#2b3a67"/><rect x="63" y="166" width="13" height="16" rx="3" fill="#2b3a67"/>`;
 if(p==='pants_pyjama')s+='<path d="M42 179 h16 M62 179 h16" stroke="#fff" stroke-width="2"/>';
 if(p==='pants_shorts')s+='<path d="M50 136 V156 M70 136 V156" stroke="#a8874f" stroke-width="1"/>';
 return s;
}
function shoes(l){
 const s=l.shoes;
 if(s==='shoes_flip')return '<ellipse cx="50" cy="187" rx="10" ry="3.5" fill="#2bb3c0"/><ellipse cx="70" cy="187" rx="10" ry="3.5" fill="#2bb3c0"/><path d="M46 186 L50 181 L54 186 M66 186 L70 181 L74 186" stroke="#ff6fa1" stroke-width="2" fill="none"/>';
 if(s==='shoes_slipper')return '<ellipse cx="49" cy="184" rx="13" ry="8" fill="#ff9fc8"/><ellipse cx="71" cy="184" rx="13" ry="8" fill="#ff9fc8"/><ellipse cx="44" cy="176" rx="3" ry="7" fill="#ffc2dc" transform="rotate(-15 44 176)"/><ellipse cx="51" cy="175" rx="3" ry="7" fill="#ffc2dc" transform="rotate(12 51 175)"/><ellipse cx="69" cy="175" rx="3" ry="7" fill="#ffc2dc" transform="rotate(-12 69 175)"/><ellipse cx="76" cy="176" rx="3" ry="7" fill="#ffc2dc" transform="rotate(15 76 176)"/><circle cx="45" cy="184" r="1.6" fill="#333"/><circle cx="53" cy="184" r="1.6" fill="#333"/><circle cx="67" cy="184" r="1.6" fill="#333"/><circle cx="75" cy="184" r="1.6" fill="#333"/>';
 if(s==='shoes_cowboy')return '<path d="M42 166 h16 v16 h6 q2 7 -6 7 h-18 z" fill="#8b5a2b"/><path d="M62 166 h16 v16 h6 q2 7 -6 7 h-18 z" fill="#8b5a2b"/><path d="M45 172 l5 4 l5 -4 M65 172 l5 4 l5 -4" stroke="#e2b46b" stroke-width="1.4" fill="none"/><rect x="41" y="187" width="5" height="4" fill="#5a3418"/><rect x="61" y="187" width="5" height="4" fill="#5a3418"/>';
 if(s==='shoes_heels')return '<path d="M40 186 Q42 180 52 181 L58 183 L58 188 L42 189 Z" fill="#c2185b"/><path d="M62 183 L68 181 Q78 180 80 186 L78 189 L62 188 Z" fill="#c2185b"/><rect x="55" y="186" width="2.4" height="6" fill="#7a0f36"/><rect x="62.6" y="186" width="2.4" height="6" fill="#7a0f36"/><ellipse cx="47" cy="183" rx="3" ry="1.2" fill="#f8bbd0"/><ellipse cx="73" cy="183" rx="3" ry="1.2" fill="#f8bbd0"/>';
 if(s==='shoes_boots')return '<path d="M42 148 h16 v34 h4 q2 8 -6 8 h-16 z" fill="#5a3418"/><path d="M62 148 h16 v34 h4 q2 8 -6 8 h-16 z" fill="#5a3418"/><rect x="41" y="146" width="18" height="5" rx="2" fill="#7a4a25"/><rect x="61" y="146" width="18" height="5" rx="2" fill="#7a4a25"/><path d="M48 152 V180 M68 152 V180" stroke="#3f2410" stroke-width="1" stroke-dasharray="2 2"/>';
 if(s==='shoes_ballet')return '<ellipse cx="49" cy="186" rx="10" ry="4.5" fill="#f48fb1"/><ellipse cx="71" cy="186" rx="10" ry="4.5" fill="#f48fb1"/><path d="M46 182 l3 2 l3 -2 l-3 3z M68 182 l3 2 l3 -2 l-3 3z" fill="#c2185b"/>';
 if(s==='shoes_gold')return '<ellipse cx="49" cy="185" rx="12" ry="6.5" fill="#f2c230"/><ellipse cx="71" cy="185" rx="12" ry="6.5" fill="#f2c230"/><ellipse cx="45" cy="183" rx="4" ry="1.8" fill="#fff6c2"/><ellipse cx="67" cy="183" rx="4" ry="1.8" fill="#fff6c2"/>';
 return '<ellipse cx="49" cy="185" rx="12" ry="6.5" fill="#f4f4f4"/><ellipse cx="71" cy="185" rx="12" ry="6.5" fill="#f4f4f4"/><path d="M40 185 h18 M62 185 h18" stroke="#e0383e" stroke-width="2.4"/><rect x="38" y="189" width="22" height="2.5" rx="1" fill="#bbb"/><rect x="60" y="189" width="22" height="2.5" rx="1" fill="#bbb"/>';
}
// ---------- Kleid: Rockteil ----------
function dressSkirt(l,id){
 if(l.top==='top_dress')return '<path d="M40 116 H80 L91 164 Q60 171 29 164 Z" fill="#c2185b"/><path d="M48 120 L42 164 M60 120 V168 M72 120 L78 164" stroke="#9c1449" stroke-width="1.2" opacity=".7"/><path d="M30 162 Q60 169 90 162" stroke="#f8bbd0" stroke-width="2" fill="none"/>';
 if(l.top==='top_dirndl')return '<path d="M40 116 H80 L90 166 Q60 172 30 166 Z" fill="#2e7d32"/><path d="M47 118 H73 L77 160 Q60 164 43 160 Z" fill="#f8bbd0"/><path d="M47 118 H73 L77 160 Q60 164 43 160 Z" fill="url(#check'+id+')" opacity=".35"/><path d="M31 164 Q60 171 89 164" stroke="#c62828" stroke-width="2.4" fill="none"/>';
 if(l.top==='top_sequin')return `<path d="M42 116 H78 L86 168 Q60 174 34 168 Z" fill="url(#glit${id})"/><path d="M35 166 Q60 172 85 166" stroke="#fff" stroke-width="1.2" fill="none" opacity=".7"/>`;
 if(l.top==='top_sundress')return `<path d="M41 116 H79 L89 160 Q60 167 31 160 Z" fill="url(#flower${id})"/><path d="M32 158 Q60 165 88 158" stroke="#ffffff" stroke-width="2.2" fill="none" opacity=".8"/>`;
 return '';
}
// ---------- Oberkörper ----------
function torso(l,skin,id){
 const t=l.top;
 const col={top_club:'#2f7d46',top_hawaii:'#ff8a3d',top_tracht:`url(#check${id})`,top_hoodie:'#2e3440',top_hero:'#2a5bd7',top_tux:'#1b1d22',top_glitter:`url(#glit${id})`,top_football:'#d7263d',top_robe:'#9fd3f0',top_knight:'#9aa3ad',top_astro:'#eef1f4',top_xmas:'#c62828',top_clown:`url(#dots${id})`,top_dress:'#c2185b',top_sundress:`url(#flower${id})`,top_tank:'#ff7eb6',top_crop:'#1f2937',top_blouse:'#fbfbf8',top_dirndl:'#1b1d22',top_sequin:`url(#glit${id})`,top_leather:'#1c1c22',top_knit:'#e8a0bf'}[t]||'#2f7d46';
 const sleeve=SLEEVELESS.has(t)?0:t==='top_dirndl'?10:t==='top_hawaii'||t==='top_club'||t==='top_blouse'||t==='top_dress'?16:36;
 let s=`<rect x="${26}" y="84" width="12" height="44" rx="6" fill="${skin}"/><rect x="82" y="84" width="12" height="44" rx="6" fill="${skin}"/>`;
 s+=`<rect x="26" y="82" width="12" height="${sleeve}" rx="6" fill="${col}"/><rect x="82" y="82" width="12" height="${sleeve}" rx="6" fill="${col}"/>`;
 if(SLEEVELESS.has(t)){
  // Schultern frei, Träger; Crop-Top lässt den Bauch frei.
  const bottom=t==='top_crop'?114:132;
  s+=`<rect x="36" y="78" width="48" height="16" rx="10" fill="${skin}"/><rect x="36" y="88" width="48" height="${bottom-88}" rx="${t==='top_crop'?8:12}" fill="${col}"/>`;
  s+=`<path d="M46 79 V90 M74 79 V90" stroke="${t==='top_sundress'?'#ffffff':col}" stroke-width="3.5" stroke-linecap="round"/>`;
  if(t==='top_crop')s+=`<rect x="39" y="112" width="42" height="12" rx="5" fill="${skin}"/><ellipse cx="60" cy="119" rx="1.3" ry="1.6" fill="${shade(skin,-.25)}"/>`;
  if(t==='top_tank')s+='<path d="M48 90 Q60 98 72 90" stroke="#ffffff" stroke-width="1.6" fill="none" opacity=".8"/>';
 }else s+=`<rect x="36" y="78" width="48" height="54" rx="13" fill="${col}"/>`;
 if(t==='top_blouse')s+='<path d="M50 78 L60 90 L70 78 Z" fill="#e7e3da"/><path d="M48 78 L56 86 L52 90 Z M72 78 L64 86 L68 90 Z" fill="#ffffff" stroke="#d9d4c8" stroke-width=".8"/><circle cx="60" cy="98" r="1.3" fill="#c9b99a"/><circle cx="60" cy="108" r="1.3" fill="#c9b99a"/><circle cx="60" cy="118" r="1.3" fill="#c9b99a"/><ellipse cx="32" cy="90" rx="8" ry="6" fill="#fbfbf8" stroke="#e7e3da" stroke-width="1"/><ellipse cx="88" cy="90" rx="8" ry="6" fill="#fbfbf8" stroke="#e7e3da" stroke-width="1"/>';
 if(t==='top_dress')s+='<path d="M50 78 Q60 90 70 78" fill="none" stroke="#f8bbd0" stroke-width="2"/><rect x="38" y="114" width="44" height="6" rx="3" fill="#7a0f36"/><circle cx="60" cy="117" r="2.6" fill="#f2c230"/>';
 if(t==='top_dirndl')s+=`<rect x="36" y="78" width="48" height="14" rx="8" fill="#fbfbf8"/><ellipse cx="32" cy="88" rx="8" ry="6" fill="#fbfbf8"/><ellipse cx="88" cy="88" rx="8" ry="6" fill="#fbfbf8"/><path d="M42 92 Q60 100 78 92" stroke="#c62828" stroke-width="2" fill="none"/><path d="M52 96 L68 112 M68 96 L52 112" stroke="#c9a14a" stroke-width="1.4"/><circle cx="60" cy="98" r="1.4" fill="#c9a14a"/><circle cx="60" cy="108" r="1.4" fill="#c9a14a"/><rect x="38" y="114" width="44" height="5" rx="2.5" fill="#c62828"/>`;
 if(t==='top_sequin')s+='<rect x="38" y="113" width="44" height="4" rx="2" fill="#f2c230"/>';
 if(t==='top_leather')s+='<path d="M50 78 L60 106 L70 78 Z" fill="#d9dde3"/><path d="M48 78 L58 100 L44 94 Z M72 78 L62 100 L76 94Z" fill="#2c2e35"/><path d="M62 100 L66 132" stroke="#9aa0aa" stroke-width="1.4"/><rect x="42" y="112" width="10" height="2" fill="#9aa0aa"/><rect x="26" y="110" width="12" height="4" fill="#2c2e35"/><rect x="82" y="110" width="12" height="4" fill="#2c2e35"/>';
 if(t==='top_knit')s+='<path d="M50 78 Q60 86 70 78" stroke="#c97a9e" stroke-width="4" fill="none"/>'+[88,98,108,118].map(y=>`<path d="M40 ${y} l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4" stroke="#c97a9e" stroke-width="1.2" fill="none"/>`).join('')+'<rect x="36" y="126" width="48" height="6" rx="3" fill="#c97a9e"/><rect x="26" y="112" width="12" height="6" rx="3" fill="#c97a9e"/><rect x="82" y="112" width="12" height="6" rx="3" fill="#c97a9e"/>';
 if(t==='top_sundress')s+='<rect x="38" y="113" width="44" height="5" rx="2.5" fill="#ffffff" opacity=".9"/>';
 if(t==='top_club')s+='<path d="M52 78 L60 88 L68 78" fill="none" stroke="#b7ed65" stroke-width="3"/><rect x="36" y="104" width="48" height="5" fill="#b7ed65"/><circle cx="60" cy="96" r="5.5" fill="#fff"/><circle cx="60" cy="96" r="3.2" fill="#d7263d"/><circle cx="60" cy="96" r="1.2" fill="#2f7d46"/>';
 if(t==='top_hawaii')s+='<path d="M52 78 L60 92 L68 78" fill="#ffd9a8"/>'+[[44,92],[72,90],[52,112],[70,118],[42,122],[62,102]].map(([x,y])=>`<g transform="translate(${x} ${y})"><circle r="3" cx="0" cy="-3" fill="#fff"/><circle r="3" cx="3" cy="0" fill="#fff"/><circle r="3" cx="0" cy="3" fill="#fff"/><circle r="3" cx="-3" cy="0" fill="#fff"/><circle r="2" fill="#ffd23f"/></g>`).join('')+'<path d="M60 92 V132" stroke="#e5722f" stroke-width="1"/>';
 if(t==='top_tracht')s+='<path d="M52 78 L60 90 L68 78" fill="#fff"/><path d="M60 90 V132" stroke="#9aa6b8" stroke-width="1"/><circle cx="60" cy="98" r="1.4" fill="#7a4a25"/><circle cx="60" cy="108" r="1.4" fill="#7a4a25"/><circle cx="60" cy="118" r="1.4" fill="#7a4a25"/>';
 if(t==='top_hoodie')s+='<rect x="46" y="108" width="28" height="16" rx="5" fill="#252a33"/><text x="60" y="102" font-family="Arial Black,Arial" font-weight="900" font-size="13" fill="#ffd23f" text-anchor="middle">180</text><path d="M55 82 V96 M65 82 V96" stroke="#c8ccd4" stroke-width="1.5"/>';
 if(t==='top_hero')s+='<path d="M60 88 L72 96 L66 112 H54 L48 96 Z" fill="#ffd23f"/><path d="M62 92 L55 103 H60 L57 110 L66 99 H61 Z" fill="#d7263d"/><rect x="36" y="120" width="48" height="6" fill="#ffd23f"/>';
 if(t==='top_tux')s+='<path d="M50 78 L60 112 L70 78 Z" fill="#fff"/><path d="M50 78 L58 104 L46 92 Z M70 78 L62 104 L74 92Z" fill="#2b2e35"/><path d="M53 84 L60 88 L67 84 L67 92 L60 88 L53 92Z" fill="#d7263d"/><circle cx="60" cy="100" r="1.3" fill="#222"/><circle cx="60" cy="107" r="1.3" fill="#222"/>';
 if(t==='top_glitter')s+='<path d="M50 78 L60 108 L70 78 Z" fill="#14121d"/><path d="M50 78 L58 104 L44 92 Z M70 78 L62 104 L76 92Z" fill="#f2c230"/>'+[[42,98],[78,102],[46,120],[74,122],[30,92],[90,94],[56,124],[66,116]].map(([x,y])=>`<path d="M${x} ${y-3} L${x+1} ${y-1} L${x+3} ${y} L${x+1} ${y+1} L${x} ${y+3} L${x-1} ${y+1} L${x-3} ${y} L${x-1} ${y-1}Z" fill="#fff"/>`).join('');
 // Hände
 s+=`<circle cx="32" cy="130" r="6.5" fill="${skin}"/><circle cx="88" cy="130" r="6.5" fill="${skin}"/>`;
 if(l.pants==='pants_leder')s+='<path d="M46 80 L50 126 M74 80 L70 126" stroke="#5a3418" stroke-width="3.5"/><path d="M48 100 H72" stroke="#5a3418" stroke-width="3"/>';
 return s;
}
// ---------- Kopf ----------
function head(l,skin,id){
 let s=`<rect x="54" y="68" width="12" height="14" rx="4" fill="${shade(skin,-.08)}"/><circle cx="36" cy="52" r="5.5" fill="${skin}"/><circle cx="84" cy="52" r="5.5" fill="${skin}"/><circle cx="60" cy="50" r="25" fill="${skin}"/>`;
 s+='<circle cx="51" cy="50" r="3.4" fill="#1d1d24"/><circle cx="69" cy="50" r="3.4" fill="#1d1d24"/><circle cx="52.2" cy="48.8" r="1.1" fill="#fff"/><circle cx="70.2" cy="48.8" r="1.1" fill="#fff"/>';
 s+='<path d="M47 43 q4 -3 8 0 M65 43 q4 -3 8 0" stroke="#3a2a20" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
 s+=`<path d="M58 55 q2 3 4 0" stroke="${shade(skin,-.3)}" stroke-width="1.6" fill="none" stroke-linecap="round"/><ellipse cx="45" cy="59" rx="4" ry="2.4" fill="#ff8f8f" opacity=".45"/><ellipse cx="75" cy="59" rx="4" ry="2.4" fill="#ff8f8f" opacity=".45"/>`;
 s+='<path d="M52 62 Q60 70 68 62" stroke="#7a2e2e" stroke-width="2.2" fill="#fff" stroke-linejoin="round"/>';
 return s;
}
function hair(l){
 const h=l.hair;
 if(h==='hair_bald')return '<ellipse cx="52" cy="32" rx="6" ry="3" fill="#fff" opacity=".35"/>';
 if(h==='hair_short')return '<path d="M35 46 Q34 22 60 22 Q86 22 85 46 Q80 32 66 33 Q58 28 50 34 Q40 34 35 46Z" fill="#5b3a1e"/>';
 if(h==='hair_grey')return '<path d="M35 46 Q34 22 60 22 Q86 22 85 46 Q80 34 68 34 Q60 30 52 34 Q40 34 35 46Z" fill="#c9ccd1"/><path d="M36 46 Q35 38 39 34 M84 46 Q85 38 81 34" stroke="#aeb2b8" stroke-width="3" fill="none"/>';
 if(h==='hair_blond')return '<path d="M35 47 Q32 20 62 21 Q88 23 85 47 Q84 34 74 30 Q62 40 40 36 Q36 40 35 47Z" fill="#e8c15a"/><path d="M62 22 Q70 30 74 30" stroke="#c99f3d" stroke-width="1.5" fill="none"/>';
 if(h==='hair_long')return '<path d="M34 52 Q30 20 60 20 Q90 20 86 52 Q84 34 72 30 Q62 38 48 32 Q38 36 34 52Z" fill="#3b2416"/>';
 if(h==='hair_curly')return '<g fill="#2b1b10">'+[[38,40],[42,30],[50,24],[60,22],[70,24],[78,30],[82,40],[46,34],[56,30],[66,30],[74,35]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7"/>`).join('')+'</g>';
 if(h==='hair_waves')return '<path d="M34 52 Q30 18 60 19 Q90 18 86 52 Q84 36 74 31 Q70 40 56 38 Q46 36 40 42 Q36 46 34 52Z" fill="#4a2c18"/><path d="M58 22 Q64 30 74 31" stroke="#3a2212" stroke-width="1.5" fill="none"/>';
 if(h==='hair_bob')return '<path d="M34 56 Q30 20 60 20 Q90 20 86 56 Q84 40 74 34 L46 34 Q36 40 34 56Z" fill="#4a2c18"/><path d="M40 34 H80 Q80 40 74 41 H46 Q40 40 40 34Z" fill="#4a2c18"/>';
 if(h==='hair_ponytail')return '<path d="M35 46 Q33 20 60 20 Q87 20 85 46 Q82 32 70 30 Q60 34 48 31 Q38 34 35 46Z" fill="#4a2c18"/><circle cx="82" cy="34" r="4" fill="#ff7eb6"/>';
 if(h==='hair_braids')return '<path d="M35 46 Q34 21 60 21 Q86 21 85 46 Q82 32 60 31 Q38 32 35 46Z" fill="#4a2c18"/><path d="M60 21 V31" stroke="#3a2212" stroke-width="1.4"/>'+[[33,1],[87,-1]].map(([x,d])=>[52,60,68,76,84,92].map((y,i)=>`<ellipse cx="${x+d*(i%2)}" cy="${y}" rx="4.5" ry="5" fill="#4a2c18" stroke="#3a2212" stroke-width=".8"/>`).join('')+`<rect x="${x-3}" y="96" width="6" height="3" rx="1.5" fill="#ff7eb6"/><path d="M${x-2} 99 l2 6 l2 -6z" fill="#4a2c18"/>`).join('');
 if(h==='hair_curls')return '<g fill="#5a3520">'+[[38,40],[42,30],[50,24],[60,22],[70,24],[78,30],[82,40],[46,33],[56,29],[66,29],[74,34],[35,50],[85,50]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7"/>`).join('')+'</g>';
 if(h==='hair_bun')return '<circle cx="60" cy="14" r="11" fill="#4a2c18"/><path d="M35 46 Q34 22 60 22 Q86 22 85 46 Q82 32 70 31 Q60 28 50 31 Q38 32 35 46Z" fill="#4a2c18"/><path d="M51 14 q9 -6 18 0" stroke="#3a2212" stroke-width="1.6" fill="none"/>';
 if(h==='hair_mullet')return '<path d="M36 44 Q34 22 60 22 Q86 22 84 44 Q78 34 60 33 Q42 34 36 44Z" fill="#b07c3a"/>';
 if(h==='hair_mohawk')return '<path d="M52 30 L48 6 L56 22 L60 2 L64 22 L72 6 L68 30 Z" fill="#ff4fa3"/><path d="M54 28 L56 14 L60 24 L64 14 L66 28Z" fill="#43d9ad"/><path d="M38 46 Q38 34 46 30 M82 46 Q82 34 74 30" stroke="#6b4a2a" stroke-width="2" fill="none" opacity=".6"/>';
 return '';
}
function face(l){
 switch(l.face){
  case 'face_lashes':return '<path d="M46.5 47.5 l-2.5 -2.5 M48.5 46.5 l-1.5 -3 M64.5 47.5 l-2.5 -2.5 M66.5 46.5 l-1.5 -3 M55.5 47.5 l2.5 -2.5 M53.5 46.5 l1.5 -3 M73.5 47.5 l2.5 -2.5 M71.5 46.5 l1.5 -3" stroke="#1d1d24" stroke-width="1.3" stroke-linecap="round"/><path d="M52 62 Q56 60 60 62 Q64 60 68 62 Q60 70 52 62Z" fill="#d81b60"/>';
  case 'face_earrings':return '<circle cx="36" cy="62" r="3.6" fill="none" stroke="#f2c230" stroke-width="1.6"/><circle cx="84" cy="62" r="3.6" fill="none" stroke="#f2c230" stroke-width="1.6"/>';
  case 'face_clown':return '<circle cx="60" cy="56" r="5.5" fill="#e3242b"/><circle cx="58" cy="54" r="1.6" fill="#fff" opacity=".7"/>';
  case 'face_shades':return '<path d="M42 45 h14 a2 2 0 0 1 2 2 v4 a6 6 0 0 1 -6 6 h-4 a6 6 0 0 1 -6 -6 z M62 47 a2 2 0 0 1 2 -2 h14 v6 a6 6 0 0 1 -6 6 h-4 a6 6 0 0 1 -6 -6 z" fill="#111"/><path d="M58 48 h4 M42 46 l-6 2 M78 46 l6 2" stroke="#111" stroke-width="2"/><path d="M45 48 l4 0" stroke="#666" stroke-width="1.5"/>';
  case 'face_stache':return '<path d="M60 60 Q52 56 46 60 Q42 62 40 58 Q42 66 50 64 Q56 63 60 61 Q64 63 70 64 Q78 66 80 58 Q78 62 74 60 Q68 56 60 60Z" fill="#4a2c16"/>';
  case 'face_patch':return '<path d="M38 36 L82 60" stroke="#111" stroke-width="1.6"/><ellipse cx="69" cy="50" rx="7" ry="6" fill="#111"/><path d="M66 48 l6 4 M72 48 l-6 4" stroke="#d7263d" stroke-width="1.4"/>';
  case 'face_aviator':return '<path d="M43 45 h13 q1 8 -4 11 q-7 2 -9 -5 z M64 45 h13 l0 6 q-2 7 -9 5 q-5 -3 -4 -11z" fill="#7cc3e8" fill-opacity=".55" stroke="#d9a520" stroke-width="1.8"/><path d="M56 46 q4 -3 8 0" stroke="#d9a520" stroke-width="1.8" fill="none"/>';
  case 'face_monocle':return '<circle cx="51" cy="50" r="7" fill="#bfe7ff" fill-opacity=".25" stroke="#d9a520" stroke-width="2"/><path d="M45 54 Q38 70 46 82" stroke="#d9a520" stroke-width="1.2" fill="none"/>';
 }return '';
}
function hat(l,id){
 switch(l.hat){
  case 'hat_headband':return '<path d="M36 40 Q38 22 60 21 Q82 22 84 40" stroke="#ff7eb6" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M70 22 l8 -6 l1 9z M70 22 l-2 -9 l8 4z" fill="#ff4fa3"/><circle cx="71" cy="21" r="2.4" fill="#ffd1e3"/>';
  case 'hat_sunhat':return '<ellipse cx="60" cy="30" rx="38" ry="8" fill="#e9d29a"/><path d="M42 30 Q42 10 60 10 Q78 10 78 30 Z" fill="#f1dfae"/><path d="M42 26 Q60 31 78 26 L78 30 Q60 34 42 30 Z" fill="#ef476f"/><path d="M74 28 q8 2 10 8" stroke="#ef476f" stroke-width="2" fill="none"/>';
  case 'hat_party':return '<g transform="rotate(-12 60 26)"><path d="M46 30 L60 -2 L74 30 Z" fill="#ff4fa3"/><path d="M50 22 L70 22 M53 14 L67 14 M56 7 L64 7" stroke="#ffe14d" stroke-width="3"/><circle cx="60" cy="-3" r="5" fill="#43d9ad"/><path d="M44 30 h32" stroke="#fff" stroke-width="2"/></g>';
  case 'hat_cook':return '<rect x="42" y="18" width="36" height="14" rx="3" fill="#f4f4f4" stroke="#ddd"/><circle cx="46" cy="12" r="9" fill="#fff"/><circle cx="60" cy="6" r="11" fill="#fff"/><circle cx="74" cy="12" r="9" fill="#fff"/><path d="M48 24 V31 M60 24 V31 M72 24 V31" stroke="#e2e2e2" stroke-width="1.5"/>';
  case 'hat_cap':return '<path d="M35 34 Q36 12 60 12 Q84 12 85 34 Z" fill="#d7263d"/><path d="M60 33 Q88 30 98 37 Q86 41 60 37Z" fill="#a51b2c"/><circle cx="60" cy="23" r="6" fill="#fff"/><circle cx="60" cy="23" r="3.6" fill="#2f7d46"/><circle cx="60" cy="23" r="1.4" fill="#d7263d"/><circle cx="60" cy="12.5" r="2" fill="#a51b2c"/>';
  case 'hat_cowboy':return '<ellipse cx="60" cy="31" rx="38" ry="7" fill="#8b5a2b"/><path d="M42 31 Q40 6 52 10 Q60 14 68 10 Q80 6 78 31 Z" fill="#a06a35"/><rect x="42" y="24" width="36" height="5" fill="#4a2c16"/><path d="M22 31 Q16 22 24 24 M98 31 Q104 22 96 24" stroke="#8b5a2b" stroke-width="4" fill="none" stroke-linecap="round"/>';
  case 'hat_viking':return '<path d="M38 22 Q24 18 22 0 Q32 10 42 14Z" fill="#f2ead3" stroke="#c9bd98"/><path d="M82 22 Q96 18 98 0 Q88 10 78 14Z" fill="#f2ead3" stroke="#c9bd98"/><path d="M34 36 Q34 10 60 10 Q86 10 86 36 Z" fill="#8f98a3"/><rect x="33" y="31" width="54" height="7" rx="3" fill="#6c7480"/><rect x="57" y="10" width="6" height="26" fill="#6c7480"/><circle cx="40" cy="34.5" r="1.6" fill="#d9a520"/><circle cx="80" cy="34.5" r="1.6" fill="#d9a520"/><circle cx="60" cy="34.5" r="1.6" fill="#d9a520"/>';
  case 'hat_beer':return '<rect x="22" y="12" width="12" height="20" rx="3" fill="#e9b949"/><rect x="86" y="12" width="12" height="20" rx="3" fill="#e9b949"/><rect x="22" y="12" width="12" height="5" fill="#fff"/><rect x="86" y="12" width="12" height="5" fill="#fff"/><path d="M34 32 Q34 8 60 8 Q86 8 86 32 Z" fill="#ffd23f"/><rect x="32" y="29" width="56" height="6" rx="3" fill="#e2b417"/><path d="M28 32 C30 50 40 62 54 66 M92 32 C90 50 80 62 66 66" stroke="#ff4f4f" stroke-width="2" fill="none"/><path d="M28 32 C30 50 40 62 54 66 M92 32 C90 50 80 62 66 66" stroke="#fff" stroke-width="2" stroke-dasharray="3 3" fill="none"/>';
  case 'hat_wizard':return '<ellipse cx="60" cy="31" rx="34" ry="6" fill="#4b2a8a"/><path d="M40 31 Q52 -10 76 -14 Q66 0 80 31 Z" fill="#5e35b1"/><path d="M58 12 l1.6 3.4 3.6 .4 -2.7 2.4 .8 3.6 -3.3 -1.8 -3.3 1.8 .8 -3.6 -2.7 -2.4 3.6 -.4z" fill="#ffe14d"/><circle cx="68" cy="22" r="2" fill="#ffe14d"/><circle cx="52" cy="25" r="1.6" fill="#ffe14d"/>';
  case 'hat_crown':return '<path d="M38 32 L36 8 L48 20 L60 2 L72 20 L84 8 L82 32 Z" fill="#f2c230" stroke="#c99a12" stroke-width="1.5"/><rect x="38" y="27" width="44" height="6" fill="#e0ad1c"/><circle cx="60" cy="20" r="3.2" fill="#d7263d"/><circle cx="48" cy="24" r="2.4" fill="#2a5bd7"/><circle cx="72" cy="24" r="2.4" fill="#43d9ad"/><circle cx="36" cy="8" r="2" fill="#fff6c2"/><circle cx="60" cy="2" r="2" fill="#fff6c2"/><circle cx="84" cy="8" r="2" fill="#fff6c2"/>';
 }return '';
}
function extra(l){
 switch(l.extra){
  case 'extra_handbag':return '<g transform="translate(90 128)"><path d="M-6 0 Q0 -14 6 0" stroke="#7a0f36" stroke-width="2" fill="none"/><rect x="-10" y="0" width="20" height="16" rx="4" fill="#c2185b"/><rect x="-10" y="0" width="20" height="6" rx="3" fill="#9c1449"/><circle cx="0" cy="6" r="1.8" fill="#f2c230"/></g>';
  case 'extra_cocktail':return '<g transform="translate(90 112)"><path d="M-10 -6 H10 L0 8 Z" fill="#ff8fb7" opacity=".9"/><path d="M-10 -6 H10" stroke="#fff" stroke-width="1.5"/><path d="M0 8 V20 M-6 20 H6" stroke="#e8eef2" stroke-width="2"/><path d="M4 -6 L10 -16" stroke="#43d9ad" stroke-width="1.6"/><circle cx="-5" cy="-7" r="3" fill="#ffd23f"/></g>';
  case 'extra_beer':return '<g transform="translate(88 118)"><rect x="-8" y="-6" width="16" height="22" rx="2" fill="#f3b33d" stroke="#fff" stroke-width="1.5" stroke-opacity=".8"/><path d="M8 -1 h4 a4 4 0 0 1 4 4 v6 a4 4 0 0 1 -4 4 h-4" fill="none" stroke="#e8e8e8" stroke-width="2.4"/><ellipse cx="0" cy="-7" rx="10" ry="5" fill="#fff"/><circle cx="-6" cy="-9" r="3.4" fill="#fff"/><circle cx="5" cy="-10" r="3.6" fill="#fff"/><circle cx="-3" cy="4" r="1" fill="#fff8" /><circle cx="3" cy="9" r="1.2" fill="#fff8"/></g><circle cx="88" cy="130" r="6.5" fill="${SKIN}"/>';
  case 'extra_wurst':return '<g transform="rotate(-25 92 120)"><rect x="74" y="116" width="36" height="12" rx="6" fill="#e8b86a"/><rect x="72" y="113" width="40" height="9" rx="4.5" fill="#a5502a"/><path d="M76 117 q4 -3 8 0 q4 3 8 0 q4 -3 8 0 q4 3 8 0" stroke="#ffd23f" stroke-width="1.8" fill="none"/></g>';
  case 'extra_duck':return '<g transform="translate(92 116)"><ellipse cx="0" cy="6" rx="12" ry="8" fill="#ffd23f"/><circle cx="-4" cy="-5" r="7" fill="#ffd23f"/><path d="M-11 -5 l-6 2 l6 2z" fill="#ff8a3d"/><circle cx="-6" cy="-7" r="1.4" fill="#222"/><path d="M4 4 q6 -2 8 4" stroke="#f0b800" stroke-width="1.5" fill="none"/></g>';
  case 'extra_dart':return '<g transform="translate(90 128) rotate(28)"><path d="M0 -58 l-2 12 h4z" fill="#9aa0a8"/><rect x="-3" y="-46" width="6" height="22" rx="2" fill="#2a5bd7"/><path d="M-3 -42 h6 M-3 -37 h6 M-3 -32 h6" stroke="#8fb4ff" stroke-width="1"/><rect x="-1.2" y="-24" width="2.4" height="16" fill="#c0c6cf"/><path d="M0 -12 l-9 6 l1 12 l8 -6 z M0 -12 l9 6 l-1 12 l-8 -6z" fill="#d7263d"/></g><circle cx="88" cy="130" r="6.5" fill="${SKIN}"/>';
  case 'extra_mic':return '<g transform="rotate(-20 88 128)"><rect x="85" y="110" width="6" height="22" rx="2" fill="#2b2e35"/><circle cx="88" cy="106" r="7" fill="#8f98a3"/><path d="M82 104 h12 M82 108 h12 M88 99 v14" stroke="#5f6670" stroke-width="1"/></g>';
  case 'extra_trophy':return '<g transform="translate(90 106)"><path d="M-10 -12 h20 v6 a10 10 0 0 1 -20 0z" fill="#f2c230"/><path d="M-10 -9 h-5 a4 4 0 0 0 5 8 M10 -9 h5 a4 4 0 0 1 -5 8" fill="none" stroke="#f2c230" stroke-width="2.4"/><rect x="-2" y="3" width="4" height="9" fill="#e0ad1c"/><rect x="-8" y="12" width="16" height="5" rx="1" fill="#8b5a2b"/><path d="M-5 -10 v8" stroke="#fff6c2" stroke-width="2" stroke-linecap="round"/></g>';
 }return '';
}

// ---------- 0.52: weitere Teile ----------
function back2(l){
 if(l.top==='top_astro')return '<rect x="34" y="80" width="52" height="46" rx="10" fill="#cfd6de"/>';
 return '';
}
function torso2(l,skin){
 switch(l.top){
  case 'top_football':return '<path d="M52 78 L60 86 L68 78" fill="none" stroke="#fff" stroke-width="3"/><rect x="26" y="92" width="12" height="3" fill="#fff"/><rect x="82" y="92" width="12" height="3" fill="#fff"/><text x="60" y="114" font-family="Arial Black,Arial" font-weight="900" font-size="18" fill="#fff" text-anchor="middle">10</text>';
  case 'top_robe':return `<path d="M50 78 L60 104 L70 78 Z" fill="${skin}"/><path d="M48 78 L60 108 M72 78 L60 108" stroke="#7fbfe2" stroke-width="5"/><rect x="36" y="110" width="48" height="5" fill="#5d9fca"/><path d="M60 115 l-6 12 M60 115 l6 12" stroke="#5d9fca" stroke-width="3"/>`;
  case 'top_knight':return '<ellipse cx="32" cy="86" rx="10" ry="7" fill="#7d8690"/><ellipse cx="88" cy="86" rx="10" ry="7" fill="#7d8690"/><path d="M40 96 H80 M40 110 H80" stroke="#7d8690" stroke-width="2"/><path d="M60 82 V130" stroke="#c0c7cf" stroke-width="2"/>'+[[44,90],[76,90],[44,104],[76,104],[44,118],[76,118]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.3" fill="#555"/>`).join('')+'<path d="M52 98 L60 92 L68 98 L66 112 L60 118 L54 112Z" fill="#d7263d"/><path d="M60 96 V114 M55 104 H65" stroke="#ffd23f" stroke-width="2"/>';
  case 'top_astro':return '<rect x="47" y="92" width="26" height="16" rx="3" fill="#3a4456"/><circle cx="53" cy="100" r="2.4" fill="#e3242b"/><circle cx="60" cy="100" r="2.4" fill="#ffd23f"/><circle cx="67" cy="100" r="2.4" fill="#43d9ad"/><rect x="40" y="84" width="10" height="6" rx="1" fill="#2a5bd7"/><path d="M26 112 h12 M82 112 h12" stroke="#ff8a3d" stroke-width="3"/><rect x="36" y="120" width="48" height="5" fill="#cfd6de"/>';
  case 'top_xmas':return '<path d="M36 98 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l6 5 l6 -5 l6 5" stroke="#fff" stroke-width="3" fill="none"/><path d="M60 102 L52 118 H68 Z" fill="#2f7d46"/><rect x="58" y="118" width="4" height="4" fill="#7a4a25"/><circle cx="60" cy="101" r="2" fill="#ffd23f"/><circle cx="56" cy="112" r="1.4" fill="#fff"/><circle cx="64" cy="110" r="1.4" fill="#fff"/><path d="M36 124 h48" stroke="#fff" stroke-width="3"/><path d="M26 120 h12 M82 120 h12" stroke="#fff" stroke-width="3"/>';
  case 'top_clown':return '<path d="M40 80 q5 6 10 0 q5 6 10 0 q5 6 10 0 q5 6 10 0" fill="#fff" stroke="#e3e3e3" stroke-width="5"/><circle cx="60" cy="96" r="3" fill="#e3242b"/><circle cx="60" cy="108" r="3" fill="#2a5bd7"/><circle cx="60" cy="120" r="3" fill="#43d9ad"/>';
 }return '';
}
function face2(l){
 switch(l.face){
  case 'face_hearts':return '<path d="M51 58 l-8 -8 a4.6 4.6 0 0 1 8 -5 a4.6 4.6 0 0 1 8 5z M69 58 l-8 -8 a4.6 4.6 0 0 1 8 -5 a4.6 4.6 0 0 1 8 5z" fill="#ff4fa3" stroke="#c2185b" stroke-width="1.2"/><path d="M59 48 h2" stroke="#c2185b" stroke-width="1.6"/>';
  case 'face_beard':return '<path d="M36 52 Q36 80 60 82 Q84 80 84 52 Q80 66 70 66 Q66 61 60 61 Q54 61 50 66 Q40 66 36 52Z" fill="#5b3a1e"/><path d="M53 65 Q60 70 67 65" stroke="#7a2e2e" stroke-width="2" fill="#fff"/>';
  case 'face_paint':return '<path d="M40 56 h10 M41 60 h9 M70 56 h10 M70 60 h9" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><path d="M41 64 h8 M71 64 h8" stroke="#d7263d" stroke-width="2.4" stroke-linecap="round"/>';
  case 'face_cigar':return '<rect x="66" y="62" width="18" height="5" rx="2" fill="#7a4a25" transform="rotate(12 66 64)"/><rect x="81" y="65" width="4" height="5" rx="1" fill="#ff6d00" transform="rotate(12 66 64)"/><path d="M86 62 q4 -6 0 -10 q-4 -5 1 -10" stroke="#cfd8e2" stroke-width="1.6" fill="none" opacity=".8"/>';
  case 'face_rednose':return '<circle cx="60" cy="56" r="5.5" fill="#c62828"/><circle cx="58" cy="54" r="1.8" fill="#fff" opacity=".85"/>';
 }return '';
}
function hat2(l){
 switch(l.hat){
  case 'hat_beanie':return '<path d="M35 36 Q35 12 60 12 Q85 12 85 36 Z" fill="#d7263d"/><rect x="34" y="30" width="52" height="9" rx="4" fill="#b71c2c"/><path d="M40 30v9M46 30v9M52 30v9M58 30v9M64 30v9M70 30v9M76 30v9M82 30v9" stroke="#8f1522" stroke-width="1"/><circle cx="60" cy="9" r="6" fill="#fff"/>';
  case 'hat_builder':return '<path d="M34 34 Q34 10 60 10 Q86 10 86 34 Z" fill="#ffc400"/><rect x="30" y="31" width="60" height="6" rx="3" fill="#e0a800"/><path d="M60 10 V31 M50 12 V31 M70 12 V31" stroke="#e0a800" stroke-width="2.4"/>';
  case 'hat_pirate':return '<path d="M26 32 Q60 -6 94 32 Q60 22 26 32Z" fill="#1d1d24"/><path d="M26 32 Q60 22 94 32" stroke="#d9a520" stroke-width="2" fill="none"/><circle cx="60" cy="18" r="5" fill="#fff"/><circle cx="58" cy="17" r="1.2" fill="#111"/><circle cx="62" cy="17" r="1.2" fill="#111"/><path d="M53 24 l14 4 M67 24 l-14 4" stroke="#fff" stroke-width="1.6"/>';
  case 'hat_sombrero':return '<ellipse cx="60" cy="32" rx="46" ry="9" fill="#e7c06a"/><ellipse cx="60" cy="30" rx="46" ry="6" fill="none" stroke="#c99a3d" stroke-width="2"/><path d="M44 31 Q44 4 60 4 Q76 4 76 31 Z" fill="#e7c06a"/><path d="M44 26 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4" stroke="#d7263d" stroke-width="2.4" fill="none"/>';
  case 'hat_fire':return '<path d="M30 36 Q24 30 34 30 L86 30 Q96 30 90 36 Z" fill="#a51b2c"/><path d="M36 32 Q36 8 60 8 Q84 8 84 32 Z" fill="#d7263d"/><path d="M60 8 V30" stroke="#a51b2c" stroke-width="3"/><path d="M60 14 l6 4 v7 l-6 4 l-6 -4 v-7z" fill="#f2c230"/>';
  case 'hat_unicorn':return '<path d="M54 30 L60 -6 L66 30 Z" fill="#fff6c2" stroke="#f2c230" stroke-width="1.2"/><path d="M56 22 L64 18 M57 14 L63 10 M58 6 L62 3" stroke="#ff4fa3" stroke-width="2"/><path d="M40 30 q-4 -12 4 -14 q2 8 2 14z M80 30 q4 -12 -4 -14 q-2 8 -2 14z" fill="#ffc2dc"/>';
  case 'hat_santa':return '<path d="M36 30 Q40 2 70 6 Q92 10 96 30" fill="#d7263d"/><path d="M36 30 Q48 8 72 10 Q88 14 92 26" fill="#d7263d"/><circle cx="96" cy="32" r="6" fill="#fff"/><rect x="33" y="26" width="54" height="10" rx="5" fill="#fff"/>';
  case 'hat_jester':return '<path d="M38 32 Q30 10 16 14 Q30 20 44 30Z" fill="#d7263d"/><path d="M82 32 Q90 10 104 14 Q90 20 76 30Z" fill="#2f7d46"/><path d="M44 32 Q52 2 60 0 Q68 2 76 32Z" fill="#ffd23f"/><circle cx="16" cy="14" r="3.6" fill="#f2c230"/><circle cx="104" cy="14" r="3.6" fill="#f2c230"/><circle cx="60" cy="0" r="3.6" fill="#f2c230"/><rect x="36" y="28" width="48" height="7" rx="3" fill="#2a5bd7"/>';
  case 'hat_fan':return '<ellipse cx="60" cy="32" rx="30" ry="5" fill="#111"/><rect x="42" y="4" width="36" height="9" fill="#111"/><rect x="42" y="13" width="36" height="9" fill="#d7263d"/><rect x="42" y="22" width="36" height="9" fill="#ffce00"/>';
 }return '';
}
function extra2(l){
 switch(l.extra){
  case 'extra_shot':return '<g transform="translate(89 118)"><path d="M-6 -6 h12 l-2 14 h-8z" fill="#dff3ff" fill-opacity=".7" stroke="#fff" stroke-width="1.2"/><path d="M-5 -2 h10 l-1.5 9 h-7z" fill="#f7e9a8"/></g><circle cx="88" cy="130" r="6.5" fill="${SKIN}"/>';
  case 'extra_finger':return '<g transform="translate(90 112) rotate(10)"><rect x="-11" y="-6" width="22" height="26" rx="6" fill="#2a5bd7"/><rect x="-4" y="-30" width="9" height="28" rx="4.5" fill="#2a5bd7"/><text x="0" y="12" font-family="Arial Black,Arial" font-weight="900" font-size="10" fill="#fff" text-anchor="middle">#1</text></g>';
  case 'extra_pizza':return '<g transform="translate(90 120) rotate(-20)"><path d="M-12 -12 L14 -8 L0 18Z" fill="#f6c453"/><path d="M-12 -12 L14 -8 L13 -4 L-11 -8Z" fill="#c98d3d"/><circle cx="0" cy="-2" r="2.6" fill="#d7263d"/><circle cx="4" cy="6" r="2.2" fill="#d7263d"/><circle cx="-3" cy="5" r="1.4" fill="#2f7d46"/></g>';
  case 'extra_chalk':return '<g transform="translate(92 114)"><rect x="-15" y="-14" width="30" height="24" rx="2" fill="#1f3a2c" stroke="#8b5a2b" stroke-width="3"/><text x="0" y="3" font-family="Arial Black,Arial" font-weight="900" font-size="11" fill="#fff" text-anchor="middle">180</text></g><circle cx="88" cy="130" r="6.5" fill="${SKIN}"/>';
  case 'extra_flag':return '<path d="M89 136 V58" stroke="#8b5a2b" stroke-width="3"/><path d="M90 60 Q104 56 116 62 Q106 70 116 80 Q104 74 90 78Z" fill="#2f7d46"/><circle cx="101" cy="69" r="5" fill="#fff"/><circle cx="101" cy="69" r="3" fill="#d7263d"/><circle cx="101" cy="69" r="1.2" fill="#b7ed65"/><circle cx="88" cy="130" r="6.5" fill="${SKIN}"/>';
  case 'extra_ginger':return '<g transform="translate(92 118)"><path d="M0 12 l-12 -12 a7 7 0 0 1 12 -8 a7 7 0 0 1 12 8z" fill="#a0612c"/><path d="M0 9 l-9 -9 a5 5 0 0 1 9 -6 a5 5 0 0 1 9 6z" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 1.5"/><path d="M-6 -12 q6 -6 12 0" stroke="#d7263d" stroke-width="1.4" fill="none"/></g>';
  case 'extra_confetti':return '<g transform="translate(90 124) rotate(-35)"><rect x="-5" y="-22" width="10" height="26" rx="2" fill="#ff4fa3"/><rect x="-6" y="-24" width="12" height="4" rx="1" fill="#ffd23f"/></g>'+[[104,90,'#ffd23f'],[110,100,'#43d9ad'],[100,82,'#2a5bd7'],[112,86,'#d7263d'],[106,76,'#ff8a3d']].map(([x,y,c])=>`<rect x="${x}" y="${y}" width="3" height="3" fill="${c}" transform="rotate(30 ${x} ${y})"/>`).join('');
 }return '';
}
function pet(l){
 switch(l.pet){
  case 'pet_fish':return '<g transform="translate(18 178)"><ellipse cx="0" cy="0" rx="15" ry="13" fill="#bfe7ff" fill-opacity=".55" stroke="#e8f6ff" stroke-width="1.5"/><ellipse cx="0" cy="-11" rx="10" ry="2.5" fill="none" stroke="#e8f6ff" stroke-width="1.5"/><path d="M-13 2 Q0 -2 13 2 Q12 12 0 13 Q-12 12 -13 2Z" fill="#5fb8f0" fill-opacity=".55"/><ellipse cx="0" cy="2" rx="5" ry="3.5" fill="#ff8a3d"/><path d="M5 2 l5 -4 v8z" fill="#ff8a3d"/><circle cx="-2.5" cy="1" r=".9" fill="#111"/><circle cx="-6" cy="-4" r="1.2" fill="none" stroke="#fff"/></g>';
  case 'pet_cat':return '<g transform="translate(20 176)"><path d="M10 12 Q22 10 18 -4" stroke="#ff9f43" stroke-width="3.4" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="6" rx="10" ry="9" fill="#ff9f43"/><circle cx="0" cy="-8" r="8" fill="#ff9f43"/><path d="M-7 -12 l-1 -8 l6 4z M7 -12 l1 -8 l-6 4z" fill="#ff9f43"/><circle cx="-3" cy="-9" r="1.3" fill="#111"/><circle cx="3" cy="-9" r="1.3" fill="#111"/><path d="M-1 -6 h2 l-1 1.2z" fill="#ff6fa1"/><path d="M-6 -6 h-6 M6 -6 h6" stroke="#fff" stroke-width=".7"/><path d="M-4 2 q4 3 8 0" stroke="#e07b1e" stroke-width="1.4" fill="none"/></g>';
  case 'pet_dachshund':return '<g transform="translate(14 182)"><path d="M26 -6 q8 -8 8 -14" stroke="#8b4a1f" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="-8" y="-10" width="38" height="12" rx="6" fill="#a0592a"/><rect x="-6" y="0" width="4" height="8" rx="1.5" fill="#8b4a1f"/><rect x="2" y="0" width="4" height="8" rx="1.5" fill="#8b4a1f"/><rect x="20" y="0" width="4" height="8" rx="1.5" fill="#8b4a1f"/><rect x="26" y="0" width="4" height="8" rx="1.5" fill="#8b4a1f"/><ellipse cx="-8" cy="-14" rx="9" ry="7" fill="#a0592a"/><ellipse cx="-16" cy="-12" rx="5" ry="3.5" fill="#a0592a"/><circle cx="-20" cy="-12" r="1.8" fill="#111"/><ellipse cx="-4" cy="-12" rx="3" ry="6" fill="#6b3414"/><circle cx="-10" cy="-16" r="1.3" fill="#111"/><rect x="-6" y="-9" width="6" height="3" rx="1" fill="#d7263d"/></g>';
  case 'pet_parrot':return '<g transform="translate(90 74)"><path d="M4 8 L10 26 L2 24 Z" fill="#2a5bd7"/><ellipse cx="0" cy="2" rx="7" ry="10" fill="#2fb34a"/><circle cx="0" cy="-8" r="6" fill="#e3242b"/><path d="M-5 -8 q-6 1 -5 5 q3 -1 5 -2z" fill="#ffd23f"/><circle cx="-1" cy="-10" r="1.4" fill="#fff"/><circle cx="-1.2" cy="-10" r=".7" fill="#111"/><path d="M3 -2 q6 6 2 12" stroke="#ffd23f" stroke-width="3" fill="none"/></g>';
  case 'pet_reindeer':return '<g transform="translate(20 176)"><path d="M-6 -16 l-4 -8 M-8 -20 l-5 -2 M6 -16 l4 -8 M8 -20 l5 -2" stroke="#7a4a25" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="6" rx="11" ry="9" fill="#a0612c"/><circle cx="0" cy="-8" r="8" fill="#a0612c"/><circle cx="-3" cy="-9" r="1.3" fill="#111"/><circle cx="3" cy="-9" r="1.3" fill="#111"/><circle cx="0" cy="-4" r="3" fill="#e3242b"/><rect x="-6" y="12" width="4" height="6" fill="#7a4a25"/><rect x="2" y="12" width="4" height="6" fill="#7a4a25"/></g>';
 }return '';
}
function defs(id){
 return `<defs><pattern id="flower${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#ffd166"/><circle cx="3" cy="3" r="1.6" fill="#ffffff"/><circle cx="3" cy="3" r=".7" fill="#ef476f"/><circle cx="8" cy="8" r="1.6" fill="#ffffff"/><circle cx="8" cy="8" r=".7" fill="#06a77d"/></pattern><pattern id="golf${id}" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#2f7d46"/><rect width="4" height="4" fill="#d7263d"/><rect x="4" y="4" width="4" height="4" fill="#d7263d"/><path d="M0 2h8M2 0v8" stroke="#ffe14d" stroke-width=".6"/></pattern><pattern id="check${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#fff"/><rect width="3" height="6" fill="#7aa7e0" opacity=".7"/><rect width="6" height="3" fill="#7aa7e0" opacity=".7"/></pattern><pattern id="pj${id}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#4a6fb5"/><rect width="2" height="6" fill="#cfe0ff"/></pattern><pattern id="camo${id}" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#5a6b3a"/><circle cx="4" cy="4" r="4" fill="#3d4a27"/><circle cx="12" cy="10" r="5" fill="#8a7d4f"/><circle cx="3" cy="13" r="3" fill="#2c3420"/></pattern><pattern id="tartan${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#b3202f"/><rect x="3" width="3" height="10" fill="#1d2c5a" opacity=".7"/><rect y="3" width="10" height="3" fill="#1d2c5a" opacity=".7"/><path d="M0 8h10M8 0v10" stroke="#ffd23f" stroke-width=".6"/></pattern><pattern id="dots${id}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#ffd23f"/><circle cx="3" cy="3" r="2.2" fill="#d7263d"/><circle cx="8" cy="8" r="2.2" fill="#2a5bd7"/></pattern><linearGradient id="glit${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7b3fe4"/><stop offset=".5" stop-color="#d84cc5"/><stop offset="1" stop-color="#3c1a8a"/></linearGradient></defs>`;
}
// ---------- 0.53: Farbvarianten und Motive aus dem Shop-Katalog ----------
// Hauptfarben je Grundteil: [Farbe, Helligkeitsfaktor relativ zur neuen Farbe]
const PRIMARY={
 hat_beanie:[['#d7263d',0],['#b71c2c',-.15],['#8f1522',-.3]],hat_cap:[['#d7263d',0],['#a51b2c',-.2]],hat_party:[['#ff4fa3',0]],
 hat_builder:[['#ffc400',0],['#e0a800',-.15]],hat_wizard:[['#5e35b1',0],['#4b2a8a',-.2]],hat_cowboy:[['#a06a35',0],['#8b5a2b',-.15],['#4a2c16',-.45]],
 top_club:[['#2f7d46',0]],top_hoodie:[['#2e3440',0],['#252a33',-.15]],top_football:[['#d7263d',0]],top_hawaii:[['#ff8a3d',0],['#e5722f',-.15]],
 top_robe:[['#9fd3f0',0],['#7fbfe2',-.12],['#5d9fca',-.25]],pants_jeans:[['#3b5b8c',0],['#2c4670',-.2]],pants_jogger:[['#7d838e',0],['#5f646d',-.2]],
 pants_shorts:[['#c9a66b',0],['#a8874f',-.18]],
 hair_long:[['#3b2416',0]],hair_short:[['#5b3a1e',0]],hair_curly:[['#2b1b10',0]],hair_waves:[['#4a2c18',0],['#3a2212',-.25]],hair_bob:[['#4a2c18',0]],hair_ponytail:[['#4a2c18',0],['#3a2212',-.25]],hair_bun:[['#4a2c18',0],['#3a2212',-.25]],
 hair_braids:[['#4a2c18',0],['#3a2212',-.25]],hair_curls:[['#5a3520',0]],top_knit:[['#e8a0bf',0],['#c97a9e',-.18]],shoes_heels:[['#c2185b',0],['#7a0f36',-.4]],extra_handbag:[['#c2185b',0],['#9c1449',-.2],['#7a0f36',-.4]],
 top_dress:[['#c2185b',0],['#9c1449',-.2],['#7a0f36',-.4]],top_tank:[['#ff7eb6',0]],top_crop:[['#1f2937',0]],pants_skirt:[['#2b3a67',0],['#1f2b4d',-.2]],pants_mini:[['#5a80b8',0],['#46689a',-.18]],shoes_sneaker:[['#e0383e',0]],shoes_slipper:[['#ff9fc8',0],['#ffc2dc',.3]],extra_finger:[['#2a5bd7',0]],pet_cat:[['#ff9f43',0],['#e07b1e',-.15]]
};
function recolor(chunk,base,color){
 const map=PRIMARY[base];if(!map||!/^#[0-9a-f]{6}$/i.test(color||''))return chunk;
 let out=chunk;map.forEach(([hex,f],i)=>{out=out.split(hex).join('\u0000'+i+'\u0000');});
 map.forEach(([,f],i)=>{out=out.split('\u0000'+i+'\u0000').join(f?shade(color.toLowerCase(),f):color.toLowerCase());});
 return out;
}
// Motive aus dem Katalog: nur einfache Formen, keine Skripte, Links oder Bilder.
const ART_TAGS=new Set(['g','path','rect','circle','ellipse','line','polyline','polygon','text']);
const ART_ATTRS=new Set(['d','x','y','x1','y1','x2','y2','cx','cy','r','rx','ry','width','height','points','fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','opacity','fill-opacity','stroke-opacity','transform','font-size','font-weight','font-family','text-anchor']);
const artCache=new Map();
function cleanArt(src){
 if(typeof src!=='string'||!src||src.length>8000)return '';
 if(artCache.has(src))return artCache.get(src);
 let out='';
 try{
  if(typeof DOMParser==='undefined')return '';
  const doc=new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+src+'</svg>','image/svg+xml');
  if(doc.getElementsByTagName('parsererror').length)throw 0;
  const walk=node=>{let s='';for(const n of node.childNodes){
   if(n.nodeType===3){if(node.localName==='text')s+=String(n.nodeValue).replace(/[<>&"]/g,'');continue;}
   if(n.nodeType!==1||!ART_TAGS.has(n.localName))continue;
   let a='';for(const at of n.attributes){const k=at.name.toLowerCase(),v=at.value;if(!ART_ATTRS.has(k)||/url\(|javascript|[<>"]|expression/i.test(v))continue;a+=` ${k}="${v}"`;}
   s+=`<${n.localName}${a}>${walk(n)}</${n.localName}>`;}return s;};
  out=walk(doc.documentElement);
 }catch(_){out='';}
 if(artCache.size>300)artCache.clear();artCache.set(src,out);return out;
}
function svg(raw,opts={}){
 const l=look(raw),id='a'+(++uid),skin=SKIN[l.skin]||SKIN.skin_2,meta=opts.items||{};
 // Varianten zeichnen das Grundteil; Katalog-Motive werden über die Grundfigur gelegt.
 const eff={...l},art={},vari={};
 for(const slot of ['hair','hat','face','top','pants','shoes','extra','pet']){const m=meta[l[slot]];if(!m)continue;
  if(m.base&&PRIMARY[m.base]){vari[slot]=m;eff[slot]=m.base;}
  else if(m.art){art[slot]=cleanArt(m.art);eff[slot]=['top','pants','shoes'].includes(slot)?DEFAULTS[slot]:null;}}
 const v=(slot,chunk)=>vari[slot]?recolor(chunk,vari[slot].base,vari[slot].color):chunk;
 const A=slot=>art[slot]?`<g data-art="${slot}">${art[slot]}</g>`:'';
 // Figur mit Taille: Oberkörper samt Oberteil auf eine Sanduhr-Form zuschneiden (Arme bleiben).
 const waist=eff.body==='body_waist';
 const clip=waist?`<clipPath id="bw${id}"><path d="M36 84 Q36 78 44 78 H76 Q84 78 84 84 L84 91 Q76 101 75 109 Q76 121 82 133 H38 Q44 121 45 109 Q44 101 36 91 Z"/><rect x="18" y="76" width="20.5" height="64"/><rect x="81.5" y="76" width="20.5" height="64"/></clipPath>`:'';
 const upper=v('top',torso(eff,skin,id)+torso2(eff,skin))+A('top');
 let body=defs(id)+clip+v('hair',back(eff,id))+back2(eff)+v('pants',legs(eff,skin,id))+A('pants')+v('shoes',shoes(eff))+A('shoes')+v('top',dressSkirt(eff,id))
  +(waist?`<g clip-path="url(#bw${id})">${upper}</g>`:upper)
  +head(eff,skin,id)+v('face',face(eff)+face2(eff))+A('face')+v('hair',hair(eff))+v('hat',hat(eff,id)+hat2(eff))+A('hat')
  +(v('extra',extra(eff)+extra2(eff))+A('extra')).split('${SKIN}').join(skin)+v('pet',pet(eff))+A('pet');
 const cls=opts.className?` class="${opts.className}"`:'';
 const label=opts.label?`<title>${String(opts.label).replace(/[<&>"]/g,'')}</title>`:'';
 const vb=/^[-0-9. ]+$/.test(opts.view||'')?opts.view:'0 -16 120 212';
 return `<svg${cls} viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Avatar">${label}${body}</svg>`;
}
root.dartAvatar={svg,look,DEFAULTS,SLOTS,OPTIONAL,SKIN};
})(typeof window==='undefined'?globalThis:window);
