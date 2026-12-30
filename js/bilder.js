// Gezeichnetes: Tiger, Elster, Hanok und die Symbole der Bedienung.

const strich = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" class="sy"><g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</g>${extra}</svg>`;
export const SY = {
  lesen: strich('<path d="M5 6h7.500q0 6.500-6.500 11.500M16.500 3.500v17M16.500 11.500h4"/>'),
  hoeren: strich('<path d="M4 14.500v-2.500a8 8 0 0 1 16 0v2.500"/><rect x="2.800" y="13.500" width="4.600" height="7" rx="2" fill="currentColor"/><rect x="16.600" y="13.500" width="4.600" height="7" rx="2" fill="currentColor"/>'),
  zurueck: strich('<path d="M9 5.500L3.500 11 9 16.500M4 11h10.500a5.500 5.500 0 0 1 0 8H12"/>'),
  buch: strich('<path d="M12 6.500c-2.500-2-5.500-2.500-9-2.500v14.500c3.500 0 6.500.500 9 2.500 2.500-2 5.500-2.500 9-2.500V4c-3.500 0-6.500.500-9 2.500zM12 6.500V21"/>'),
  mikro: strich('<rect x="9" y="2.5" width="6" height="11.5" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7"/>'),
  drehen: strich('<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.6M20 3.6v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15.4M4 20.4v-5h5"/>'),
  tasten: strich('<rect x="2.5" y="5.5" width="19" height="13" rx="3"/><path d="M6.5 9.5h.01M10.2 9.5h.01M13.8 9.5h.01M17.5 9.5h.01M6.5 14.5h.01M17.5 14.5h.01M10 14.5h4"/>'),
  ton: strich('<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5z" fill="currentColor"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18.300 6.200a8.200 8.200 0 0 1 0 11.600"/>'),
  zu: strich('<path d="M5.500 5.500l13 13M18.500 5.500l-13 13"/>'),
  haken: strich('<path d="M4.500 12.800l5 5 10-11.300"/>'),
  karten: strich('<rect x="3" y="6.500" width="12" height="15" rx="2.500"/><path d="M8.500 3.200l9.800 1.700a2.500 2.500 0 0 1 2 2.900l-1.700 9.700"/>'),
  liste: strich('<path d="M9 6h11.500M9 12h11.500M9 18h11.500M4 6h.01M4 12h.01M4 18h.01"/>'),
  plus: strich('<path d="M12 4.500v15M4.500 12h15"/>'),
  regler: strich('<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.800"/><circle cx="9" cy="17" r="2.800"/>'),
  kamera: strich('<path d="M4.500 7.500h3l1.600-2.700h5.800l1.600 2.700h3a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V9.500a2 2 0 0 1 2-2z"/><circle cx="12" cy="13.300" r="3.700"/>'),
  galerie: strich('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M4 17l5-5.500 4 4 3-2.800 4.500 4.300"/><circle cx="15.500" cy="8.800" r="1.300"/>'),
  stift: strich('<path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 0l.5.500a2.100 2.100 0 0 1 0 3L8.500 19z"/>'),
  suche: strich('<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500l5 5"/>'),
};

const T1 = '#f79a2e', T2 = '#e07f17', DU = '#3a2a2a', WE = '#fffaf2';
/** Die Elster bringt im koreanischen Volksbild gute Nachrichten: Sie kommt, wenn das Tagesziel geschafft ist. */
export const elster = (x = 0, y = 0, g = 1) => `<g transform="translate(${x} ${y}) scale(${g})">
  <path d="M46 44c18 6 34 18 48 36l-9 3c-16-10-32-16-48-20z" fill="#22335f"/><path d="M50 50c14 5 26 14 37 27" fill="none" stroke="#3f63b8" stroke-width="3" stroke-linecap="round"/>
  <path d="M14 26C16 10 34 6 42 18c10 8 18 20 14 32-4 12-20 16-32 10C14 54 10 40 14 26z" fill="#232129"/>
  <path d="M20 40c8-4 20 0 26 14-8 10-22 8-26-2-2-4-2-8 0-12z" fill="${WE}"/>
  <path d="M34 26c12 2 24 14 28 30-10 0-22-6-26-16-2-5-3-9-2-14z" fill="#22335f"/><path d="M38 30c5 1 9 4 12 8-5 2-10-1-12-8z" fill="${WE}"/>
  <path d="M15 21L2 25l12 5z" fill="#4a4652"/><circle cx="23" cy="21" r="3.600" fill="${WE}"/><circle cx="22.500" cy="21" r="2.100" fill="#111"/>
  <path d="M28 60v9M36 61v8" stroke="#4a4652" stroke-width="3" stroke-linecap="round"/></g>`;

/** Der Tiger. Er döst, bis heute geübt wurde (`munter`). `froh`: Tagesziel geschafft, die Elster sitzt bei ihm. */
export function tiger({ munter = false, froh = false } = {}) {
  const spiegel = (d) => `<path d="${d}"/><path d="${d}" transform="matrix(-1 0 0 1 200 0)"/>`;
  const auge = (x) => (froh || !munter ? `<path d="${froh ? `M${x - 11} 84q11-16 22 0` : `M${x - 12} 79q12 13 24 0`}" fill="none" stroke="${DU}" stroke-width="6" stroke-linecap="round"/>`
    : `<ellipse cx="${x}" cy="80" rx="12.500" ry="14.500" fill="${WE}"/><ellipse cx="${x}" cy="81" rx="8.500" ry="10.500" fill="${DU}"/><circle cx="${x + 3}" cy="76.500" r="3.400" fill="#fff"/>`);
  return `<g>
  <path d="M150 182c26 4 40-10 34-28-5-14-20-14-20-28 0-8 6-13 13-14" fill="none" stroke="${T1}" stroke-width="17" stroke-linecap="round"/>
  <path d="M176 176l10 9M178 152l13-5M160 131l12-8" stroke="${DU}" stroke-width="7" stroke-linecap="round"/><circle cx="177" cy="112" r="8.500" fill="${DU}"/>
  <path d="M100 104c40 0 60 34 60 66 0 22-14 32-60 32s-60-10-60-32c0-32 20-66 60-66z" fill="${T1}"/>
  <path d="M100 130c22 0 32 18 32 38 0 22-8 34-32 34s-32-12-32-34c0-20 10-38 32-38z" fill="${WE}"/>
  <g fill="${DU}">${spiegel('M42 152c8 0 15 3 20 8-7 3-15 3-21 1zM40 170c8-1 15 1 21 5-6 4-14 5-20 3z')}</g>
  <g fill="${T1}"><ellipse cx="70" cy="192" rx="24" ry="13"/><ellipse cx="130" cy="192" rx="24" ry="13"/></g><g fill="${WE}"><ellipse cx="68" cy="195" rx="17" ry="9"/><ellipse cx="132" cy="195" rx="17" ry="9"/></g>
  <path d="M62 193v7M71 194v7M129 194v7M138 193v7" stroke="${T2}" stroke-width="3" stroke-linecap="round"/>
  <g fill="${T1}"><circle cx="44" cy="34" r="22"/><circle cx="156" cy="34" r="22"/></g><g fill="#5a3f3a"><circle cx="45" cy="36" r="12"/><circle cx="155" cy="36" r="12"/></g>
  <path d="M100 14c46 0 76 26 76 64 0 36-32 58-76 58s-76-22-76-58c0-38 30-64 76-64z" fill="${T1}"/>
  <path d="M100 136c44 0 76-22 76-58 0-6-1-12-2-17-4 36-34 57-74 57S30 97 26 61c-1 5-2 11-2 17 0 36 32 58 76 58z" fill="${T2}" opacity=".55"/>
  <g fill="${WE}"><ellipse cx="72" cy="58" rx="13" ry="8" transform="rotate(-14 72 58)"/><ellipse cx="128" cy="58" rx="13" ry="8" transform="rotate(14 128 58)"/>
  <path d="M100 92c10 0 14 4 24 4 14 0 26-6 30 2 4 10-14 32-54 32S42 108 46 98c4-8 16-2 30-2 10 0 14-4 24-4z"/></g>
  <g fill="none" stroke="${DU}" stroke-linecap="round"><path d="M88 24h24M91 35h18M87 46h26M100 22v24" stroke-width="6"/></g>
  <g fill="${DU}">${spiegel('M25 66c9-1 17 2 23 8-8 3-17 2-24-1zM25 86c8-2 15-1 21 4-6 4-14 5-20 2zM36 42c9 1 15 5 19 12-8 0-16-3-22-7zM33 106c6-3 12-4 18-2-3 6-8 9-14 10z')}</g>
  ${auge(70)}${auge(130)}
  <path d="M89 92q11-6 22 0-2 10-11 12-9-2-11-12z" fill="#e2606a"/>
  ${froh ? `<path d="M80 108q10 6 20-2 10 8 20 2-3 20-20 20t-20-20z" fill="#a52a3a" stroke="${DU}" stroke-width="4" stroke-linejoin="round"/><path d="M90 122q10-7 20 0-4 5-10 5t-10-5z" fill="#f58b95"/>` : `<path d="M82 109q10 9 18-2 8 11 18 2" fill="none" stroke="${DU}" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>`}
  <g fill="#f58b6b" opacity=".6"><circle cx="54" cy="104" r="8"/><circle cx="146" cy="104" r="8"/></g>
  <path d="M60 112l-26 4M62 119l-23 10M140 112l26 4M138 119l23 10" stroke="${DU}" stroke-width="2.200" stroke-linecap="round" opacity=".55"/></g>`;
}
export const tigerBild = (o = {}) => `<svg viewBox="-2 ${o.froh ? -52 : 0} 204 ${o.froh ? 258 : 206}" class="tiger" aria-hidden="true">${o.froh ? elster(92, -51, 1) : ''}${tiger(o)}</svg>`;

const ziegel = [...Array(19)].map((_, i) => { const t = (i - 9) / 11, x = 400 + t * 262, o = 400 + t * 196; return `M${o.toFixed(0)} 162L${x.toFixed(0)} ${(226 - Math.abs(t) ** 3 * 26).toFixed(0)}`; }).join('');
/** Hanok in den Bergen; Farben kommen aus dem Stil, damit es nachts Nacht ist. */
export const landschaft = (o) => `<svg viewBox="0 0 800 440" preserveAspectRatio="xMidYMax slice" class="szene" aria-hidden="true">
<defs><linearGradient id="hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="h1"/><stop offset="1" class="h2"/></linearGradient></defs>
<rect width="800" height="440" fill="url(#hi)"/><circle cx="566" cy="86" r="40" class="sonne"/>
<path d="M0 262c60-52 104-88 150-96 40 10 70 44 116 58 52-60 96-112 150-124 50 16 88 74 140 108 48-22 80-50 118-54 44 10 80 48 126 82v204H0z" class="b1"/>
<path d="M0 306c70-40 120-66 176-66 70 6 120 44 214 44s160-60 236-58c62 4 120 40 174 70v144H0z" class="b2"/>
<g class="nebel"><path d="M70 236h120a11 11 0 0 1 0 22H70a11 11 0 0 1 0-22zM612 246h132a10 10 0 0 1 0 20H612a10 10 0 0 1 0-20z"/></g>
<path d="M0 360c150-30 280-32 400-28s260-10 400 22v86H0z" class="w1"/>
<g transform="translate(66 57) scale(.835)"><path d="M170 334h460l14 26H156z" class="stein"/><path d="M182 226h436v108H182z" class="wand"/>
<path d="M182 222h436v14H182zM182 326h436v10H182z" class="holz"/><path d="M182 226h13v108h-13zM264 226h12v108h-12zM346 226h12v108h-12zM442 226h12v108h-12zM524 226h12v108h-12zM605 226h13v108h-13z" class="holz"/>
<path d="M203 246h53v72h-53zM284 246h54v72h-54zM462 246h54v72h-54zM544 246h53v72h-53z" class="papier"/><path d="M203 246h53v72h-53zM284 246h54v72h-54zM462 246h54v72h-54zM544 246h53v72h-53zM216 246v72M229.500 246v72M243 246v72M203 264h53M203 282h53M203 300h53M297 246v72M311 246v72M325 246v72M284 264h54M284 282h54M284 300h54M475 246v72M489 246v72M503 246v72M462 264h54M462 282h54M462 300h54M557 246v72M570.500 246v72M584 246v72M544 264h53M544 282h53M544 300h53" class="gitter2"/>
<path d="M204 150c60 14 330 14 392 0l12 14c10 22 32 38 66 44l-8 16c-20-4-30-8-42-8-70 12-376 12-448 0-12 0-22 4-42 8l-8-16c34-6 56-22 66-44z" class="dach"/><path d="${ziegel}" class="rille"/>
<path d="M196 142c70 16 338 16 408 0l6 18c-76 16-344 16-420 0z" class="first"/><path d="M134 224c20-4 30-8 42-8 72 12 378 12 448 0 12 0 22 4 42 8" class="traufe"/></g>
<path d="M0 392c110-30 210-22 320-8s250 8 480-20v76H0z" class="w2"/>
<g transform="translate(118 62) scale(.84)"><g class="stamm"><path d="M66 420c4-60-14-96 8-150 6-16 4-34 0-50l14-2c6 20 8 38 4 58-14 50 6 84 4 144z"/></g>
<g class="kiefer"><ellipse cx="60" cy="238" rx="66" ry="20"/><ellipse cx="104" cy="204" rx="54" ry="18"/><ellipse cx="50" cy="180" rx="46" ry="16"/><ellipse cx="84" cy="152" rx="34" ry="14"/></g></g>
<g class="bluete">${[[560, 398, 1.25], [592, 376, 1], [622, 402, 1.4], [662, 384, 1.1], [588, 420, 1], [240, 414, 1.1], [706, 408, 1.3], [92, 404, 1.2]].map(([x, y, g], i) => `<g transform="translate(${x} ${y}) scale(${g}) rotate(${i * 23})">${[0, 72, 144, 216, 288].map((w) => `<ellipse cx="0" cy="-9" rx="7.500" ry="9" transform="rotate(${w})"/>`).join('')}<circle r="5" class="mitte"/><circle r="2" class="stempel"/></g>`).join('')}</g>
<ellipse cx="400" cy="420" rx="112" ry="14" class="schatten"/>
<svg x="288" y="${o.froh ? 142 : 196}" width="224" height="${o.froh ? 283 : 230}" viewBox="-2 ${o.froh ? -52 : 0} 204 ${o.froh ? 258 : 206}">${o.froh ? elster(92, -51, 1) : ''}${tiger(o)}</svg>
</svg>`;
