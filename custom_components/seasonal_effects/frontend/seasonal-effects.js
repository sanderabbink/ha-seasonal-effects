// Seasonal Effects for Home Assistant – https://github.com/sanderabbink/ha-seasonal-effects
//
// Loaded on every Home Assistant page by the Seasonal Effects integration. It draws holiday themes,
// snow, rain, thunder, falling leaves and things passing by (waste truck, delivery van, robot vacuum,
// ice-cream cart, bedtime moon) on top of the dashboard. What to draw comes from the integration's
// theme sensor; this file only draws. Only one passer-by at a time, and nothing while the screen is
// hidden. Which users, dashboards and (with Browser Mod) screens get effects is set in the integration's
// options. With "reduce motion" on in the operating system, nothing moves (New Year's fireworks only
// at midnight).
//
// Try it in the browser console:
//   seasonalEffectsIntegration.theme('easter')          // or christmas, sinterklaas, kings_day, carnival, ...
//   seasonalEffectsIntegration.passBy('Afval', 'paper') // also 'Pakket', 'Post', 'Stofzuiger', 'IJsco', 'Bedtijd'
//   seasonalEffectsIntegration.weather('thunder')       // 'rain', 'leaves' or null
//   seasonalEffectsIntegration.confetti()
//
// It also defines the settings card: type: custom:seasonal-effects-integration-card
(() => {
  if (window.__seasonalEffectsIntegration) return;
  window.__seasonalEffectsIntegration = true;

  // Text from entities, calendars and the card's settings always goes through this before it becomes markup.
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const TAAL = String(document.documentElement.lang || navigator.language || 'en').toLowerCase();
  const NL = TAAL.startsWith('nl'), DE = TAAL.startsWith('de');
  const rustig = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Home Assistant's clock: the integration sends its time and time zone, so a tablet that runs a
  // little fast or in another time zone still counts down to the right midnight.
  let klokVerschil = 0, klokZone = null, klokOpmaak = null;
  const haNu = () => {
    const t = new Date(Date.now() + klokVerschil);
    if (klokZone) {
      try {
        if (!klokOpmaak || klokOpmaak.resolvedOptions().timeZone !== klokZone) {
          klokOpmaak = new Intl.DateTimeFormat('en-GB', {timeZone: klokZone, hourCycle: 'h23', year: 'numeric',
            month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'});
        }
        const p = {};
        for (const x of klokOpmaak.formatToParts(t)) p[x.type] = x.value;
        return {t, j: +p.year, m: +p.month, d: +p.day, u: +p.hour % 24, mi: +p.minute, s: +p.second};
      } catch (e) { klokZone = null; }
    }
    return {t, j: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate(), u: t.getHours(), mi: t.getMinutes(), s: t.getSeconds()};
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const laag = (id, css) => {
    const l = document.createElement('div');
    l.id = id;
    l.setAttribute('aria-hidden', 'true');
    const s = document.createElement('style');
    s.textContent = css;
    l.appendChild(s);
    return l;
  };

  /* ---------- sneeuw ---------- */
  const sneeuwAan = () => {
    if (document.getElementById('hs-sneeuw') || rustig()) return;
    const l = laag('hs-sneeuw', `
#hs-sneeuw{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9999}
#hs-sneeuw span{position:absolute;top:-30px;color:#fff;user-select:none;will-change:transform;animation:hs-val linear infinite}
@keyframes hs-val{0%{transform:translate3d(0,-30px,0) rotate(0deg)}50%{transform:translate3d(var(--x),50vh,0) rotate(180deg)}100%{transform:translate3d(0,105vh,0) rotate(360deg)}}`);
    for (let i = 0; i < 30; i++) {
      const s = document.createElement('span');
      s.textContent = '❄';
      s.style.left = rnd(0, 100) + 'vw';
      s.style.fontSize = rnd(10, 24) + 'px';
      s.style.opacity = rnd(0.35, 0.85).toFixed(2);
      s.style.setProperty('--x', rnd(-40, 40).toFixed(0) + 'px');
      s.style.animationDuration = rnd(10, 24).toFixed(1) + 's';
      s.style.animationDelay = (-rnd(0, 24)).toFixed(1) + 's';
      l.appendChild(s);
    }
    document.body.appendChild(l);
  };
  const sneeuwUit = () => { const l = document.getElementById('hs-sneeuw'); if (l) l.remove(); };

  /* ---------- voorbijkomers ---------- */
  // Kerstman met slee en twee rendieren, vliegt van rechts naar links.
  const KERSTMAN = `<svg viewBox="0 0 300 110" width="270" height="99" xmlns="http://www.w3.org/2000/svg">
  <g class="hs-ren">
    <path d="M58 46 L66 30 M58 46 L72 36" stroke="#8a5a2b" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M28 40 L22 26 M22 26 L16 22 M22 26 L26 18 M32 39 L34 25 M34 25 L30 18 M34 25 L40 20" stroke="#c9a46b" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="55" cy="55" rx="27" ry="11" fill="#9a6a3c"/>
    <path d="M36 50 Q28 44 26 40" stroke="#9a6a3c" stroke-width="8" fill="none" stroke-linecap="round"/>
    <ellipse cx="24" cy="40" rx="9" ry="7" fill="#a8774a"/>
    <circle cx="15" cy="41" r="3.6" fill="#ff3b30"/><circle cx="15" cy="41" r="7" fill="#ff3b30" opacity=".25"/>
    <circle cx="23" cy="37" r="1.4" fill="#222"/>
    <path d="M38 62 L26 74 M44 64 L36 78 M68 63 L80 74 M74 61 L88 70" stroke="#7a5230" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M82 52 L90 46" stroke="#9a6a3c" stroke-width="4" stroke-linecap="round"/>
  </g>
  <g class="hs-ren" style="animation-delay:-.2s">
    <path d="M118 40 L112 26 M112 26 L106 22 M112 26 L116 18 M122 39 L124 25 M124 25 L120 18 M124 25 L130 20" stroke="#c9a46b" stroke-width="2" fill="none" stroke-linecap="round"/>
    <ellipse cx="145" cy="55" rx="27" ry="11" fill="#8c5e33"/>
    <path d="M126 50 Q118 44 116 40" stroke="#8c5e33" stroke-width="8" fill="none" stroke-linecap="round"/>
    <ellipse cx="114" cy="40" rx="9" ry="7" fill="#9a6a3c"/>
    <circle cx="105" cy="41" r="3" fill="#3a2a1a"/>
    <circle cx="113" cy="37" r="1.4" fill="#222"/>
    <path d="M128 62 L116 74 M134 64 L126 78 M158 63 L170 74 M164 61 L178 70" stroke="#6e4a2a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M172 52 L180 46" stroke="#8c5e33" stroke-width="4" stroke-linecap="round"/>
  </g>
  <path d="M40 50 Q110 62 150 50 Q190 40 222 48" stroke="#e8c45a" stroke-width="1.6" fill="none"/>
  <path d="M182 78 Q186 90 200 90 L286 90 Q296 90 296 82" stroke="#e8c45a" stroke-width="4" fill="none" stroke-linecap="round"/>
  <path d="M186 56 L190 80 L284 80 Q292 66 286 52 L262 52 L256 62 L208 62 L204 56 Z" fill="#d42a2a"/>
  <path d="M190 80 L284 80" stroke="#f3d27a" stroke-width="3"/>
  <ellipse cx="270" cy="40" rx="15" ry="16" fill="#8b5a2b"/>
  <path d="M262 26 Q270 20 278 26" stroke="#6a4520" stroke-width="3" fill="none"/>
  <circle cx="230" cy="48" r="17" fill="#d42a2a"/>
  <rect x="214" y="54" width="32" height="5" fill="#2b2b2b"/><rect x="227" y="53" width="6" height="7" fill="#f3d27a"/>
  <circle cx="228" cy="26" r="9" fill="#f2c9a5"/>
  <path d="M219 28 Q228 46 237 28 Q233 34 228 34 Q223 34 219 28 Z" fill="#fff"/>
  <path d="M219 22 Q226 6 240 12 L236 20 Z" fill="#d42a2a"/><circle cx="241" cy="12" r="3.5" fill="#fff"/>
  <rect x="218" y="19" width="20" height="4" rx="2" fill="#fff"/>
  <circle cx="225" cy="25" r="1.2" fill="#222"/>
  <path d="M214 44 Q206 46 204 52" stroke="#d42a2a" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="203" cy="53" r="3.5" fill="#fff"/>
</svg>`;
  // Sinterklaas op zijn schimmel met twee pieten erachter, loopt van links naar rechts.
  const piet = (pak, broek, muts, veer) => `
    <g class="hs-stap">
      <path d="M-9 64 L-12 86 M9 64 L12 86" stroke="${broek}" stroke-width="7" stroke-linecap="round"/>
      <path d="M-14 86 L-6 86 M8 86 L16 86" stroke="#222" stroke-width="5" stroke-linecap="round"/>
      <path d="M-15 36 Q0 28 15 36 L13 66 L-13 66 Z" fill="${pak}"/>
      <path d="M-15 36 Q0 46 15 36" stroke="#fff" stroke-width="5" fill="none"/>
      <path d="M-14 42 L-22 60 M14 42 L22 60" stroke="${pak}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="0" cy="22" r="11" fill="#c98f63"/>
      <path d="M-6 18 Q-2 16 0 20 M4 25 Q7 23 9 26" stroke="#3a2a22" stroke-width="2" fill="none" stroke-linecap="round" opacity=".55"/>
      <circle cx="-3" cy="21" r="1.3" fill="#222"/><circle cx="4" cy="21" r="1.3" fill="#222"/>
      <path d="M-3 27 Q1 30 5 27" stroke="#7a3b2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <path d="M-13 15 Q0 2 14 12 L12 16 Q0 10 -12 18 Z" fill="${muts}"/>
      <path d="M6 7 Q18 -6 24 2" stroke="${veer}" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>`;
  // Elke piet is een los figuurtje met een eigen tempo, zodat ze niet als één blok met de Sint meelopen.
  const PIET1 = `<svg viewBox="-30 -12 70 102" width="67" height="97" xmlns="http://www.w3.org/2000/svg">${piet('#2f6fd6', '#f2c230', '#d92b6b', '#ffd34d')}
    <path d="M18 54 Q34 50 30 70 Q22 78 12 70" fill="#8b5a2b"/></svg>`;
  const PIET2 = `<svg viewBox="-30 -12 70 102" width="67" height="97" xmlns="http://www.w3.org/2000/svg">${piet('#ff8a1f', '#7a3fd1', '#1f9e5a', '#ff5e5e')}</svg>`;
  const SINT = `<svg viewBox="200 0 190 170" width="181" height="162" xmlns="http://www.w3.org/2000/svg">
  <g class="hs-paard">
    <path d="M232 128 L228 162 M252 128 L256 162 M318 126 L314 162 M336 124 L344 160" stroke="#e9e6df" stroke-width="9" stroke-linecap="round"/>
    <path d="M226 162 L234 162 M254 162 L262 162 M312 162 L320 162 M342 160 L350 160" stroke="#555" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="285" cy="112" rx="62" ry="24" fill="#f4f2ec"/>
    <path d="M330 104 Q350 80 356 66 L376 74 Q368 96 344 118 Z" fill="#f4f2ec"/>
    <ellipse cx="374" cy="74" rx="17" ry="10" fill="#f4f2ec" transform="rotate(25 374 74)"/>
    <circle cx="370" cy="68" r="1.8" fill="#222"/>
    <path d="M354 62 L358 52 L364 62" fill="#f4f2ec"/>
    <path d="M226 104 Q210 110 214 136" stroke="#ddd8cc" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M250 96 L318 96 L322 120 L246 120 Z" fill="#c8102e"/>
    <path d="M250 120 L322 120" stroke="#e8c45a" stroke-width="3"/>
  </g>
  <g class="hs-paard">
    <path d="M262 98 Q256 52 290 50 Q318 52 314 98 Z" fill="#c8102e"/>
    <path d="M276 58 Q290 50 304 58 L300 90 L280 90 Z" fill="#fff"/>
    <circle cx="290" cy="40" r="11" fill="#f2c9a5"/>
    <path d="M279 42 Q290 72 301 42 Q296 50 290 50 Q284 50 279 42 Z" fill="#fff"/>
    <path d="M280 33 L290 6 L300 33 Z" fill="#c8102e"/>
    <path d="M290 12 L290 30 M284 20 L296 20" stroke="#e8c45a" stroke-width="2.5"/>
    <rect x="279" y="31" width="22" height="4" fill="#e8c45a"/>
    <circle cx="286" cy="39" r="1.3" fill="#222"/><circle cx="294" cy="39" r="1.3" fill="#222"/>
    <path d="M322 30 L326 104" stroke="#e8c45a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M322 30 Q318 14 330 12 Q340 14 336 24 Q333 28 329 24" stroke="#e8c45a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M312 66 Q320 60 324 66" stroke="#c8102e" stroke-width="7" fill="none" stroke-linecap="round"/>
  </g>
</svg>`;
  // Tros oranje ballonnen, stijgt van onder naar boven.
  const ballon = (x, y, k, r) => `
    <path d="M${x} ${y + r * 1.25} Q${x - 6} ${y + r * 2.2} ${x + 2} ${y + r * 3.2} T${130} 250" stroke="#ddd" stroke-width="1.2" fill="none" opacity=".7"/>
    <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="${k}"/>
    <ellipse cx="${x - r * 0.35}" cy="${y - r * 0.45}" rx="${r * 0.22}" ry="${r * 0.35}" fill="#fff" opacity=".45" transform="rotate(-25 ${x - r * 0.35} ${y - r * 0.45})"/>
    <path d="M${x - 4} ${y + r * 1.2} L${x + 4} ${y + r * 1.2} L${x} ${y + r * 1.2 - 5} Z" fill="${k}"/>`;
  const BALLONNEN = `<svg viewBox="0 0 260 260" width="200" height="200" xmlns="http://www.w3.org/2000/svg">
  ${ballon(80, 70, '#ff7a00', 30)}${ballon(140, 50, '#ff9a33', 34)}${ballon(195, 85, '#ff7a00', 28)}${ballon(115, 110, '#ffb066', 26)}${ballon(170, 130, '#e86a00', 24)}
</svg>`;

  /* ---------- nieuwe figuren (december 2026) ---------- */
  const svg = (vb, w, h, inhoud) => `<svg viewBox="${vb}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${inhoud}</svg>`;
  // Nikolaus (Germany, 6 December): a bishop on foot with his crozier and a sack of presents, a donkey
  // with gift baskets behind him, and a filled boot left on the doorstep.
  const NIKOLAUS = svg('-48 -50 108 152', 104, 146, `<g class="hs-stap">
    <path d="M-38 10 Q-46 32 -35 46 Q-21 54 -10 42 Q-5 24 -15 10 Q-26 3 -38 10 Z" fill="#8b6a3e"/>
    <path d="M-36 14 Q-26 20 -16 13" stroke="#5e4526" stroke-width="2" fill="none"/>
    <circle cx="-31" cy="8" r="5" fill="#ff9a1f"/><circle cx="-22" cy="6" r="4" fill="#8a5a2b"/>
    <path d="M-17 10 L-15 -5 Q-14 -11 -8 -9" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M-17 10 L-15 -5 Q-14 -11 -8 -9" stroke="#e0483e" stroke-width="3" fill="none" stroke-dasharray="2.5 2.5" stroke-linecap="round"/>
    <path d="M-15 42 L-19 96 L19 96 L15 42 Z" fill="#f4f2ec"/>
    <path d="M-12 98 L-3 98 M4 98 L13 98" stroke="#333" stroke-width="5" stroke-linecap="round"/>
    <path d="M-14 22 Q0 16 14 22 L25 91 Q0 97 -25 91 Z" fill="#b5122b"/>
    <path d="M-6 24 L-9 93 M6 24 L9 93" stroke="#e8c45a" stroke-width="4"/>
    <path d="M-25 91 Q0 97 25 91" stroke="#e8c45a" stroke-width="3" fill="none"/>
    <path d="M-10 26 Q-18 18 -20 11" stroke="#b5122b" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="-20" cy="10" r="4" fill="#f2c9a5"/>
    <path d="M31 100 L31 -18" stroke="#e8c45a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M31 -18 Q29 -40 43 -40 Q53 -38 51 -28 Q49 -21 43 -25" stroke="#e8c45a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M10 27 Q22 36 28 42" stroke="#b5122b" stroke-width="8" fill="none" stroke-linecap="round"/>
    <circle cx="30" cy="43" r="4" fill="#f2c9a5"/>
    <circle cx="0" cy="4" r="11" fill="#f2c9a5"/>
    <path d="M-11 2 Q-13 30 0 35 Q13 30 11 2 Q7 12 0 12 Q-7 12 -11 2 Z" fill="#fff"/>
    <path d="M-6 11 Q0 7 6 11" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="-3.5" cy="2" r="1.3" fill="#222"/><circle cx="4" cy="2" r="1.3" fill="#222"/>
    <circle cx="1" cy="6" r="1.8" fill="#e8a888"/>
    <path d="M-11 -5 L-11 -22 Q-6 -37 0 -43 Q6 -37 11 -22 L11 -5 Z" fill="#f7f3e6" stroke="#e8c45a" stroke-width="1.5"/>
    <path d="M0 -36 L0 -13 M-6 -27 L6 -27" stroke="#c8102e" stroke-width="2.8"/>
    <rect x="-12" y="-8" width="24" height="5" fill="#e8c45a"/>
  </g>`);
  const ESEL = svg('0 0 126 92', 112, 82, `<g class="hs-stap">
    <path d="M28 62 L26 87 M40 62 L42 87 M80 62 L78 87 M92 60 L96 87" stroke="#8a8580" stroke-width="6" stroke-linecap="round"/>
    <path d="M23 88 L29 88 M39 88 L45 88 M75 88 L81 88 M93 88 L99 88" stroke="#3a3530" stroke-width="4" stroke-linecap="round"/>
    <path d="M23 48 Q12 52 14 68" stroke="#8a8580" stroke-width="3" fill="none" stroke-linecap="round"/>
    <ellipse cx="14" cy="70" rx="3" ry="5" fill="#4a4540"/>
    <ellipse cx="60" cy="52" rx="38" ry="16" fill="#9e9891"/>
    <ellipse cx="60" cy="61" rx="26" ry="6" fill="#c9c4bd"/>
    <path d="M88 48 Q98 32 101 23 L113 29 Q107 44 97 58 Z" fill="#9e9891"/>
    <path d="M90 44 Q99 30 102 22" stroke="#4a4540" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M100 22 L93 1 L104 17 Z" fill="#8a8580"/><path d="M106 20 L107 -1 L111 18 Z" fill="#8a8580"/>
    <ellipse cx="110" cy="30" rx="13" ry="8" fill="#9e9891" transform="rotate(30 110 30)"/>
    <ellipse cx="116" cy="36" rx="6" ry="5" fill="#c9c4bd"/>
    <circle cx="107" cy="26" r="1.6" fill="#222"/>
    <path d="M43 37 L77 37 L79 57 L41 57 Z" fill="#c8102e"/>
    <path d="M41 57 L79 57" stroke="#e8c45a" stroke-width="3"/>
    <rect x="47" y="40" width="9" height="9" fill="#3fa364"/><path d="M51.5 40 L51.5 49 M47 44.5 L56 44.5" stroke="#ffd34d" stroke-width="2"/>
    <rect x="59" y="37" width="10" height="12" fill="#5b8def"/><path d="M64 37 L64 49" stroke="#fff" stroke-width="2"/>
    <circle cx="73" cy="44" r="4.5" fill="#ff9a1f"/>
    <rect x="45" y="47" width="30" height="18" rx="3" fill="#b07b3e"/>
    <path d="M45 53 L75 53 M45 59 L75 59 M52 47 L52 65 M60 47 L60 65 M68 47 L68 65" stroke="#8b5e2b" stroke-width="1.4"/>
  </g>`);
  const STIEFEL = svg('0 0 40 46', 34, 39, `
    <circle cx="11" cy="9" r="5" fill="#ff9a1f"/><circle cx="20" cy="7" r="4.5" fill="#8a5a2b"/>
    <path d="M25 12 L26 1 Q27 -3 31 -1" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M25 12 L26 1 Q27 -3 31 -1" stroke="#e0483e" stroke-width="2.6" fill="none" stroke-dasharray="2 2" stroke-linecap="round"/>
    <path d="M7 14 L7 38 Q7 44 14 44 L34 44 Q39 44 37 37 Q35 32 26 31 L26 14 Z" fill="#c8102e"/>
    <rect x="5" y="10" width="23" height="7" rx="3.5" fill="#fff"/>`);

  const wiel = (x, y, r, cls = 'hs-wiel') => `<g class="${cls}"><circle cx="${x}" cy="${y}" r="${r}" fill="#2b2b2b"/><circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="#bdbdbd"/><path d="M${x} ${y - r * 0.8} L${x} ${y + r * 0.8} M${x - r * 0.8} ${y} L${x + r * 0.8} ${y}" stroke="#8a8a8a" stroke-width="2"/></g>`;
  const hart = (x, y, s, k) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -6 C-6 -17 -24 -10 -17 5 L0 20 L17 5 C24 -10 6 -17 0 -6 Z" fill="${k}"/>
    <path transform="translate(${x} ${y}) scale(${s})" d="M-11 -6 Q-12 -1 -8 3" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;

  // Valentijn: drie hartjes die opstijgen
  const HARTJES = svg('0 0 150 170', 130, 147, `${hart(50, 60, 1.5, '#e0483e')}${hart(105, 40, 1.15, '#ff7aa2')}${hart(88, 112, 0.95, '#c96b6b')}`);

  // Carnaval: praalwagen met een grote zotskap, getrokken door een trekker
  const PRAAL_TREKKER = (x, kleur = '#3fa364', rand = '#2f7a4a') => `
    <path d="M${x - 20} 98 L${x} 98" stroke="#555" stroke-width="4"/>
    <path d="M${x} 74 L${x + 26} 74 L${x + 34} 96 L${x} 104 Z" fill="${kleur}"/>
    <path d="M${x + 6} 60 L${x + 24} 60 L${x + 26} 76 L${x + 4} 76 Z" fill="#9cc3e6" stroke="${rand}" stroke-width="3"/>
    <circle cx="${x + 15}" cy="66" r="4" fill="#f1c27d"/>
    ${wiel(x + 12, 108, 16)}${wiel(x + 38, 116, 8)}`;
  // Carnival float, in three looks to choose from.
  const confettiRegen = (n, x0, x1) => Array.from({length: n}, (_, i) => {
    const x = x0 + Math.random() * (x1 - x0), kl = ['#e0483e', '#ffd34d', '#3fa364', '#5b8def', '#c96b9b'][i % 5];
    const d = (1.6 + Math.random() * 1.4).toFixed(1), b = (Math.random() * 2).toFixed(1);
    return `<rect x="${x.toFixed(0)}" y="40" width="4" height="7" fill="${kl}" opacity="0">
      <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.8;1" dur="${d}s" begin="${b}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;${(Math.random() * 16 - 8).toFixed(0)} -36;${(Math.random() * 30 - 15).toFixed(0)} 20" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></rect>`;
  }).join('');
  const danser = (x, huid, muts, pak, vertraging) => `<g class="hs-dans" style="animation-delay:${vertraging}s">
    <circle cx="${x}" cy="30" r="8" fill="${huid}"/><path d="M${x - 8} 26 L${x} 12 L${x + 8} 26 Z" fill="${muts}"/>
    <circle cx="${x}" cy="11" r="2.5" fill="#fff"/>
    <path d="M${x} 38 V62 M${x} 44 L${x - 14} 32 M${x} 44 L${x + 14} 32 M${x} 62 L${x - 6} 72 M${x} 62 L${x + 6} 72" stroke="${pak}" stroke-width="5" stroke-linecap="round" fill="none"/></g>`;
  const muzikant = (x, huid, muts, pak, instrument, vertraging) => `<g class="hs-stapje" style="animation-delay:${vertraging}s">
    <circle cx="${x}" cy="56" r="8" fill="${huid}"/><path d="M${x - 8} 52 L${x} 38 L${x + 8} 52 Z" fill="${muts}"/>
    <path d="M${x} 64 V90 M${x} 90 L${x - 6} 112 M${x} 90 L${x + 6} 112" stroke="${pak}" stroke-width="5" stroke-linecap="round"/>
    ${instrument}</g>`;
  const noten = (x, n) => Array.from({length: n}, (_, i) => `<text x="${x + i * 26}" y="30" font-family="sans-serif" font-size="14" fill="#ffd34d" opacity="0">${i % 2 ? '♫' : '♪'}
    <animate attributeName="opacity" values="0;1;0" dur="2.4s" begin="${(i * 0.8).toFixed(1)}s" repeatCount="indefinite"/>
    <animateTransform attributeName="transform" type="translate" values="0 0;10 -22" dur="2.4s" begin="${(i * 0.8).toFixed(1)}s" repeatCount="indefinite"/></text>`).join('');
  const PRAALWAGENS = {
    head: () => svg('0 -10 300 140', 280, 131, `
      <g class="hs-knik">
        <path d="M86 50 Q70 10 52 30 M154 50 Q170 10 188 30" stroke="#ffd34d" stroke-width="9" fill="none" stroke-linecap="round"/>
        <circle cx="52" cy="30" r="8" fill="#3fa364"/><circle cx="188" cy="30" r="8" fill="#5b8def"/>
        <circle cx="120" cy="58" r="34" fill="#f1c27d"/>
        <path d="M86 50 Q90 6 120 4 Q150 6 154 50 Z" fill="#e0483e"/><circle cx="120" cy="2" r="7" fill="#ffd34d"/>
        <circle cx="108" cy="56" r="4" fill="#333"/><circle cx="132" cy="56" r="4" fill="#333"/>
        <circle cx="96" cy="68" r="5" fill="#ff9ab8" opacity=".7"/><circle cx="144" cy="68" r="5" fill="#ff9ab8" opacity=".7"/>
        <circle cx="120" cy="66" r="6" fill="#e0483e"/><path d="M104 76 Q120 92 136 76" stroke="#333" stroke-width="3" fill="none"/>
      </g>
      <path d="M40 92 H210 L206 106 H44 Z" fill="#5b8def"/>
      <path d="M40 92 H210" stroke="#ffd34d" stroke-width="5"/>
      <g fill="#e0483e"><circle cx="64" cy="100" r="3.5"/><circle cx="104" cy="100" r="3.5"/><circle cx="144" cy="100" r="3.5"/><circle cx="184" cy="100" r="3.5"/></g>
      ${wiel(80, 110, 12)}${wiel(176, 110, 12)}${PRAAL_TREKKER(230)}`),
    dancers: () => svg('0 -10 300 140', 280, 131, `
      ${confettiRegen(14, 40, 210)}
      <path d="M34 50 Q80 64 126 50 Q172 64 218 50" stroke="#ffd34d" stroke-width="2.5" fill="none"/>
      <g fill="#e0483e"><path d="M56 56 l4 8 l4 -8 Z"/><path d="M100 58 l4 8 l4 -8 Z"/><path d="M148 58 l4 8 l4 -8 Z"/><path d="M192 56 l4 8 l4 -8 Z"/></g>
      <g transform="translate(0,20)">
        ${danser(76, '#f1c27d', '#e0483e', '#3fa364', 0)}${danser(126, '#c58a5a', '#ffd34d', '#5b8def', -0.25)}${danser(176, '#f1c27d', '#3fa364', '#e0483e', -0.5)}
      </g>
      <path d="M30 92 H222 L218 106 H34 Z" fill="#fff"/>
      <path d="M34 106 L48 92 L62 106 L76 92 L90 106 L104 92 L118 106 L132 92 L146 106 L160 92 L174 106 L188 92 L202 106 L216 92" fill="none" stroke="#e0483e" stroke-width="4"/>
      <path d="M30 92 H222" stroke="#ffd34d" stroke-width="5"/>
      ${wiel(70, 110, 12)}${wiel(184, 110, 12)}${PRAAL_TREKKER(242, '#ffd34d', '#b58a00')}`),
    band: () => svg('0 -4 300 134', 280, 125, `
      ${noten(30, 4)}
      ${muzikant(22, '#f1c27d', '#e0483e', '#5b8def', `<path d="M24 70 L40 64 L46 56 L48 72 Z" fill="#ffd34d"/>`, 0)}
      ${muzikant(66, '#c58a5a', '#ffd34d', '#3fa364', `<circle cx="66" cy="80" r="12" fill="#e0483e"/><circle cx="66" cy="80" r="8" fill="#ffd34d"/>`, -0.2)}
      ${muzikant(110, '#f1c27d', '#3fa364', '#e0483e', `<path d="M114 68 L138 62 M132 60 L140 70" stroke="#d9a35a" stroke-width="4" stroke-linecap="round"/>`, -0.4)}
      <path d="M140 80 H236 L232 106 H144 Z" fill="#3fa364"/>
      <path d="M140 80 H236" stroke="#ffd34d" stroke-width="4"/>
      <g class="hs-wapper"><path d="M170 80 V36" stroke="#8a5a2b" stroke-width="3"/><path d="M170 38 L206 48 L170 58 Z" fill="#e0483e"/><path d="M170 46 L190 51" stroke="#ffd34d" stroke-width="3"/></g>
      <g fill="#ffd34d"><circle cx="160" cy="94" r="3"/><circle cx="200" cy="94" r="3"/><circle cx="220" cy="94" r="3"/></g>
      ${wiel(160, 110, 10)}${wiel(216, 110, 10)}${PRAAL_TREKKER(256, '#e0483e', '#9b2a20')}`),
  };
  const PRAAL_STIJLEN = Object.keys(PRAALWAGENS);

  // Pasen: huppelende paashaas
  const HAAS = svg('0 0 110 100', 100, 91, `
    <g class="hs-hop">
      <ellipse cx="44" cy="62" rx="28" ry="21" fill="#b9936c"/>
      <circle cx="17" cy="58" r="8" fill="#fff"/>
      <ellipse cx="40" cy="80" rx="15" ry="7" fill="#a5825e"/>
      <ellipse cx="66" cy="78" rx="6" ry="9" fill="#a5825e"/>
      <ellipse cx="66" cy="17" rx="5.5" ry="18" fill="#b9936c" transform="rotate(-14 66 17)"/>
      <ellipse cx="66" cy="18" rx="2.5" ry="13" fill="#f2a7b5" transform="rotate(-14 66 18)"/>
      <ellipse cx="80" cy="18" rx="5.5" ry="18" fill="#b9936c" transform="rotate(12 80 18)"/>
      <ellipse cx="80" cy="19" rx="2.5" ry="13" fill="#f2a7b5" transform="rotate(12 80 19)"/>
      <circle cx="76" cy="44" r="15" fill="#c4a07a"/>
      <circle cx="80" cy="40" r="1.8" fill="#222"/>
      <circle cx="90" cy="47" r="2.6" fill="#f28da0"/>
      <path d="M88 52 L100 50 M88 54 L100 56" stroke="#7a5a3c" stroke-width="1"/>
    </g>`);
  const EI_KLEUREN = [['#ff9a33', '#ffd34d'], ['#7fb38f', '#ffffff'], ['#5b8def', '#ff7aa2'], ['#e0483e', '#ffd34d'], ['#9b7ede', '#7fb38f']];
  const ei = () => {
    const [k, k2] = EI_KLEUREN[Math.floor(Math.random() * EI_KLEUREN.length)];
    return svg('0 0 30 38', 24, 30, `<ellipse cx="15" cy="20" rx="12" ry="16" fill="${k}"/>
      <path d="M4 18 L9 14 L14 18 L19 14 L24 18 L27 15" stroke="${k2}" stroke-width="2.5" fill="none"/>
      <path d="M5 26 L25 26" stroke="${k2}" stroke-width="2" stroke-dasharray="2 3"/>`);
  };

  // Moederdag en Vaderdag: iemand loopt langs met bloemen of een cadeautje
  const persoon = (o) => svg('-40 -14 90 112', 80, 100, `<g class="hs-stap">
      ${o.achter || ''}
      <path d="M-7 62 L-9 92 M7 62 L9 92" stroke="${o.been}" stroke-width="7" stroke-linecap="round"/>
      <path d="M-12 92 L-4 92 M5 92 L13 92" stroke="#333" stroke-width="5" stroke-linecap="round"/>
      ${o.romp}
      <circle cx="0" cy="14" r="11" fill="#f2c9a5"/>
      ${o.haar}
      <circle cx="-3.5" cy="14" r="1.3" fill="#222"/><circle cx="4" cy="14" r="1.3" fill="#222"/>
      <path d="M-3 19 Q0.5 22 4 19" stroke="#7a3b2b" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      ${o.ding}</g>`);
  const MOEDER = persoon({
    achter: `<path d="M-12 14 Q-14 -2 0 -1 Q14 -2 12 14 L14 32 L-14 32 Z" fill="#6b4226"/>`,
    been: '#f2c9a5',
    romp: `<path d="M-11 28 Q0 24 11 28 L19 66 L-19 66 Z" fill="#c96b9b"/><path d="M-11 28 L-16 52" stroke="#c96b9b" stroke-width="6" stroke-linecap="round"/>`,
    haar: `<path d="M-11 10 Q-8 0 2 1 Q10 2 11 10 Q4 5 -11 10 Z" fill="#6b4226"/>`,
    ding: `<path d="M10 32 Q20 40 26 34" stroke="#c96b9b" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M26 36 L30 14 M26 36 L22 16 M26 36 L36 18" stroke="#4f8a3a" stroke-width="2"/>
      <circle cx="30" cy="12" r="5" fill="#e0483e"/><circle cx="21" cy="14" r="4.5" fill="#ffd34d"/><circle cx="37" cy="16" r="4.5" fill="#ff7aa2"/>
      <circle cx="30" cy="12" r="1.8" fill="#ffd34d"/><path d="M20 30 L32 30 L28 42 L24 42 Z" fill="#fff7e0"/>`
  });
  const VADER = persoon({
    been: '#3b4a6b',
    romp: `<path d="M-12 28 Q0 24 12 28 L12 64 L-12 64 Z" fill="#5b8def"/><path d="M-12 30 L-16 54" stroke="#5b8def" stroke-width="6" stroke-linecap="round"/>`,
    haar: `<path d="M-11 11 Q-10 -1 0 0 Q11 -1 11 11 Q6 5 0 6 Q-6 5 -11 11 Z" fill="#4a3520"/>`,
    ding: `<path d="M10 32 Q18 40 20 38" stroke="#5b8def" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="16" y="30" width="22" height="18" rx="2" fill="#c96b6b"/>
      <path d="M27 30 L27 48 M16 38 L38 38" stroke="#ffd34d" stroke-width="3"/>
      <path d="M27 30 Q19 21 23 23 Q26 25 27 30 Q28 25 31 23 Q35 21 27 30" stroke="#ffd34d" stroke-width="2.5" fill="none"/>`
  });

  // Halloween: vleermuizen en een pompoen met kaarslicht
  const VLEERMUIS = svg('-42 -24 84 48', 84, 48, `
    <g class="hs-vleugel" stroke="#c7b6e6" stroke-width="1.4" stroke-linejoin="round" fill="#3d2f4f">
      <path d="M-4 0 Q-16 -18 -38 -6 Q-30 -2 -28 6 Q-22 0 -17 7 Q-11 1 -4 5 Z"/>
      <path d="M4 0 Q16 -18 38 -6 Q30 -2 28 6 Q22 0 17 7 Q11 1 4 5 Z"/></g>
    <g stroke="#c7b6e6" stroke-width="1.2" fill="#3d2f4f"><ellipse cx="0" cy="2" rx="6" ry="9"/><path d="M-5 -5 L-4 -13 L-1 -7 Z M5 -5 L4 -13 L1 -7 Z"/></g>
    <circle cx="-2.4" cy="-1.5" r="1.5" fill="#ffd34d"/><circle cx="2.4" cy="-1.5" r="1.5" fill="#ffd34d"/>`);
  const POMPOEN = svg('0 0 120 100', 110, 92, `
    <ellipse cx="60" cy="92" rx="46" ry="6" fill="#ffb020" opacity=".18" class="hs-flakker"/>
    <path d="M58 22 Q56 10 64 4" stroke="#4f7a2a" stroke-width="6" fill="none" stroke-linecap="round"/>
    <ellipse cx="36" cy="58" rx="26" ry="32" fill="#d9731f"/><ellipse cx="84" cy="58" rx="26" ry="32" fill="#d9731f"/>
    <ellipse cx="60" cy="58" rx="28" ry="34" fill="#ee8a2a"/>
    <path d="M44 28 Q36 58 44 88 M76 28 Q84 58 76 88" stroke="#c9661a" stroke-width="2" fill="none"/>
    <g class="hs-flakker" fill="#ffd34d">
      <path d="M38 48 L50 48 L44 38 Z"/><path d="M70 48 L82 48 L76 38 Z"/><path d="M57 58 L63 58 L60 52 Z"/>
      <path d="M36 66 Q60 84 84 66 L78 70 L72 66 L66 72 L60 67 L54 72 L48 66 L42 70 Z"/>
    </g>`);

  // Sint-Maarten: kinderen met een brandende lampion
  const KIND = (jas, muts, lampion) => svg('-30 -44 80 128', 54, 86, `
    <defs><radialGradient id="hs-gl"><stop offset="0" stop-color="#ffe9a6" stop-opacity=".9"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient></defs>
    <g class="hs-stap">
      <path d="M-5 52 L-6 76 M5 52 L6 76" stroke="#3b4a6b" stroke-width="6" stroke-linecap="round"/>
      <path d="M-9 76 L-3 76 M4 76 L10 76" stroke="#333" stroke-width="5" stroke-linecap="round"/>
      <path d="M-10 26 Q0 22 10 26 L12 54 L-12 54 Z" fill="${jas}"/>
      <circle cx="0" cy="14" r="9" fill="#f2c9a5"/>
      <path d="M-10 12 Q0 -4 10 12 Z" fill="${muts}"/><circle cx="0" cy="2" r="3" fill="#fff"/>
      <circle cx="-3" cy="14" r="1.1" fill="#222"/><circle cx="3" cy="14" r="1.1" fill="#222"/>
      <path d="M-2 18 Q0 20 2 18" stroke="#7a3b2b" stroke-width="1.2" fill="none"/>
      <path d="M8 30 Q14 26 16 20" stroke="${jas}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M15 22 L22 -26" stroke="#6b4a2a" stroke-width="2"/>
      <g class="hs-lampion">
        <circle cx="22" cy="-12" r="22" fill="url(#hs-gl)" class="hs-flakker"/>
        <path d="M22 -26 L22 -22" stroke="#333" stroke-width="1"/>
        <ellipse cx="22" cy="-12" rx="10" ry="11" fill="${lampion}"/>
        <path d="M14 -17 Q22 -20 30 -17 M14 -7 Q22 -4 30 -7" stroke="#fff" stroke-opacity=".55" fill="none"/>
        <rect x="17" y="-24" width="10" height="3" fill="#555"/><rect x="17" y="-2" width="10" height="3" fill="#555"/>
      </g>
    </g>`);

  // Afvaldag: vuilniswagen in de kleur van het afval
  // Known waste types get their own colour; anything else is grey with its own name on the side.
  const AFVAL = {
    gft: ['#7fb38f', 'GFT'], pmd: ['#d98e4a', 'PMD'], papier: ['#5b8def', 'PAPIER'],
    restafval: ['#8fa9b8', 'REST'], textiel: ['#9b7ede', 'TEXTIEL'], kerstbomen: ['#3fa364', 'KERSTBOOM'],
    organic: ['#7fb38f', 'ORGANIC'], green: ['#7fb38f', 'GREEN'], garden: ['#7fb38f', 'GARDEN'], compost: ['#7fb38f', 'COMPOST'],
    paper: ['#5b8def', 'PAPER'], plastic: ['#d98e4a', 'PLASTIC'], packaging: ['#d98e4a', 'PACKAGING'],
    recycling: ['#d98e4a', 'RECYCLING'], residual: ['#8fa9b8', 'GENERAL'], general: ['#8fa9b8', 'GENERAL'],
    rest: ['#8fa9b8', 'REST'], textile: ['#9b7ede', 'TEXTILE'], glass: ['#3fa364', 'GLASS'],
    // German bins
    bio: ['#8b6a3e', 'BIO'], 'biomüll': ['#8b6a3e', 'BIO'], biotonne: ['#8b6a3e', 'BIO'], altpapier: ['#5b8def', 'PAPIER'],
    gelb: ['#e8b923', 'GELB'], 'gelbe tonne': ['#e8b923', 'GELB'], 'gelber sack': ['#e8b923', 'GELB'], wertstoff: ['#e8b923', 'WERTSTOFF'],
    'restmüll': ['#5f6b73', 'RESTMÜLL'], glas: ['#3fa364', 'GLAS']
  };
  // A darker shade of a colour, for text and the bin.
  const donker = (hex, f = 0.62) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f)
    .toString(16).padStart(2, '0')).join('');
  // A small icon per kind of waste (24 × 24), drawn in the waste colour on the name plate.
  const AFVAL_ICOON = {
    gft: 'M5 19 C5 9 11 4 20 4 C20 13 15 19 6 19 Z M6 19 L14 11',
    papier: 'M6 3 H15 L19 7 V21 H6 Z M15 3 V7 H19 M9 11 H16 M9 14 H16 M9 17 H13',
    pmd: 'M10 2 H14 V5 L16 8 V21 Q16 22 15 22 H9 Q8 22 8 21 V8 L10 5 Z M8 12 H16',
    restafval: 'M6 8 H18 L17 21 H7 Z M5 8 H19 M10 8 V5 H14 V8 M10 12 V18 M14 12 V18',
    textiel: 'M8 3 L4 6 L6 10 L8 9 V21 H16 V9 L18 10 L20 6 L16 3 Q12 6 8 3 Z',
    glas: 'M10 2 H14 V7 Q17 9 17 13 V21 H7 V13 Q7 9 10 7 Z',
    kerstbomen: 'M12 2 L18 11 H15 L19 17 H5 L9 11 H6 Z M11 17 H13 V21 H11 Z',
    recycle: 'M12 3 L16 9 H13 M12 3 L8 9 M5 13 L3 18 H9 M3 18 L6 21 M19 13 L21 18 H15 M21 18 L18 21',
  };
  const ICOON_VAN = {organic: 'gft', green: 'gft', garden: 'gft', compost: 'gft', paper: 'papier', plastic: 'pmd',
    packaging: 'pmd', recycling: 'recycle', residual: 'restafval', general: 'restafval', rest: 'restafval',
    textile: 'textiel', glass: 'glas', bio: 'gft', 'biomüll': 'gft', biotonne: 'gft', altpapier: 'papier',
    gelb: 'pmd', 'gelbe tonne': 'pmd', 'gelber sack': 'pmd', wertstoff: 'pmd', 'restmüll': 'restafval'};
  // Rear loader in the colour of the waste. Halfway it stops, lifts the bin into the back and drives on.
  // For tomorrow's waste it carries a sign on the roof that says so.
  const VUILNISWAGEN = (soort, duur, morgen) => {
    const [k, tekst] = AFVAL[soort] || ['#9e9e9e', String(soort || '').toUpperCase().slice(0, 9)];
    const d = donker(k);
    const icoon = AFVAL_ICOON[soort] || AFVAL_ICOON[ICOON_VAN[soort]] || AFVAL_ICOON.recycle;
    // The bin and the dust are animated inside the drawing (SMIL), with the pivot fixed in the
    // drawing's own coordinates, so every browser turns the bin around the same point.
    const tijd = `dur="${duur.toFixed(1)}s" fill="freeze"`;
    const pas = tekst.length > 7 ? ` textLength="${Math.min(58, tekst.length * 8)}" lengthAdjust="spacingAndGlyphs"` : '';
    const bord = !morgen ? '' : `
      <path d="M74 16 V6 M138 16 V6" stroke="#3b3f46" stroke-width="4"/>
      <rect x="58" y="-16" width="96" height="24" rx="5" fill="#ffd34d" stroke="#3b3f46" stroke-width="2"/>
      <text x="106" y="1" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="14" fill="#2f3237">${NL || DE ? 'MORGEN' : 'TOMORROW'}</text>`;
    return svg('-14 -56 264 178', 240, 162, `${bord}
      <g fill="#cfd6dd" opacity="0"><circle cx="30" cy="10" r="6"/><circle cx="40" cy="4" r="4.5"/><circle cx="22" cy="2" r="3.5"/>
        <animate attributeName="opacity" values="0;0;.9;0;0" keyTimes="0;.48;.51;.59;1" ${tijd}/>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -16;0 -16" keyTimes="0;.48;.59;1" ${tijd}/></g>
      <path d="M34 30 Q34 16 48 16 L168 16 L168 90 L34 90 Z" fill="${k}"/>
      <rect x="34" y="16" width="134" height="6" fill="#000" fill-opacity=".12"/>
      <path d="M56 24 V86 M78 24 V86 M100 24 V86 M122 24 V86 M144 24 V86" stroke="#fff" stroke-opacity=".2" stroke-width="3"/>
      <rect x="58" y="38" width="96" height="30" rx="6" fill="#fff"/>
      <g transform="translate(64 41)"><path d="${icoon}" fill="none" stroke="${d}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>
      <text x="122" y="58" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="13" fill="${d}"${pas}>${esc(tekst)}</text>
      <path d="M8 38 L34 28 L34 92 L12 92 Q8 92 8 88 Z" fill="#4a4f57"/>
      <path d="M8 80 L34 80" stroke="#ffd34d" stroke-width="4" stroke-dasharray="5 4"/>
      <g>
        <animateTransform attributeName="transform" type="rotate" values="0 32 36;0 32 36;128 32 36;128 32 36;0 32 36;0 32 36"
          keyTimes="0;.41;.49;.55;.61;1" ${tijd}/>
        <path d="M14 58 L27 36 L32 38 L19 60 Z" fill="#6b7078"/>
        <rect x="-4" y="56" width="24" height="5" rx="2" fill="${donker(k, 0.45)}"/>
        <path d="M-2 60 H18 L16 86 H0 Z" fill="${d}"/>
        <circle cx="3" cy="87" r="3" fill="#222"/>
      </g>
      <path d="M168 32 L214 32 Q230 32 238 50 L244 66 L244 92 L168 92 Z" fill="#f4f4f4"/>
      <path d="M180 38 L210 38 Q222 38 227 50 L230 58 L180 58 Z" fill="#9cc3e6"/>
      <circle cx="198" cy="49" r="5" fill="#f1c27d"/><path d="M191 58 Q198 51 205 58 Z" fill="#ff9100"/>
      <path d="M190 62 V88" stroke="#d6d6d6" stroke-width="2"/>
      <rect x="182" y="24" width="16" height="8" rx="3" fill="#ff9100" class="hs-zwaai"/>
      <rect x="240" y="72" width="7" height="6" rx="1" fill="#ffd34d"/>
      <rect x="20" y="90" width="228" height="5" fill="#3b3f46"/>
      <path d="M44 95 A20 20 0 0 1 84 95 L82 95 A16 16 0 0 0 46 95 Z M82 95 A20 20 0 0 1 118 95 L116 95 A16 16 0 0 0 84 95 Z M192 95 A20 20 0 0 1 232 95 L230 95 A16 16 0 0 0 194 95 Z" fill="#2f3237"/>
      ${wiel(64, 98, 15, 'hs-wiel2')}${wiel(100, 98, 15, 'hs-wiel2')}${wiel(212, 98, 15, 'hs-wiel2')}`);
  };

  // Package: a delivery van that stops halfway, slides its door open and puts a parcel on the
  // pavement. The parcel itself is a separate figure (DOOS) that stays a while after the van left.
  const BUSJE = (duur) => {
    const tijd = `dur="${duur.toFixed(1)}s" fill="freeze"`;
    return svg('0 -6 250 122', 240, 117, `
      <path d="M8 30 Q8 16 22 16 L150 16 L150 96 L8 96 Z" fill="#f2f0ea"/>
      <path d="M150 28 L190 28 Q206 30 216 54 L226 76 L226 96 L150 96 Z" fill="#e8e4da"/>
      <path d="M160 36 L190 36 Q202 38 208 54 L211 62 L160 62 Z" fill="#9cc3e6"/>
      <circle cx="180" cy="50" r="6" fill="#f1c27d"/><path d="M172 60 Q180 52 188 60 Z" fill="#d98e4a"/>
      <path d="M8 80 L226 80" stroke="#d98e4a" stroke-width="6"/>
      <rect x="96" y="24" width="48" height="62" fill="#3a3f47"/>
      <g opacity="0"><rect x="104" y="58" width="26" height="22" rx="2" fill="#c89a62"/>
        <path d="M104 67 H130 M117 58 V67" stroke="#8a6438" stroke-width="2.5"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.42;.43;.47;.475;1" ${tijd}/></g>
      <rect x="96" y="24" width="48" height="62" fill="#ebe8df" stroke="#d6d2c8">
        <animate attributeName="x" values="96;96;52;52;96;96" keyTimes="0;.39;.42;.55;.58;1" ${tijd}/></rect>
      <path d="M30 44 L44 32 L58 44 Z M34 44 H54 V60 H34 Z" fill="#d98e4a"/>
      <path d="M38 50 h12 M38 55 h8" stroke="#fff" stroke-width="2"/>
      <rect x="222" y="70" width="8" height="7" rx="1" fill="#ffd34d"/>
      <rect x="6" y="94" width="224" height="5" rx="2" fill="#c9c2b8"/>
      ${wiel(46, 100, 14, 'hs-wiel2')}${wiel(192, 100, 14, 'hs-wiel2')}`);
  };
  const DOOS = svg('0 -14 40 44', 40, 44, `
    <path d="M12 -2 q4 -8 8 0 q4 -8 8 0" stroke="#e0483e" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <rect x="4" y="0" width="32" height="26" rx="2" fill="#c89a62"/>
    <path d="M4 10 H36 M20 0 V26" stroke="#e0483e" stroke-width="3"/>`);

  // Mail: a postman on a bike with panniers. On the way an envelope drops out (ENVELOP, a separate
  // figure) and flutters down to the ground.
  const POSTBODE = svg('0 -26 200 148', 135, 100, `
    <path d="M40 96 L74 60 L118 60 L150 96 M74 60 L62 34 M118 60 L112 36 L124 34 M40 96 L82 96 L118 60" stroke="#555" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="52" y="28" width="20" height="6" rx="3" fill="#333"/>
    <path d="M30 56 L70 56" stroke="#555" stroke-width="3"/>
    <rect x="34" y="40" width="10" height="18" rx="1" fill="#fff" transform="rotate(-10 39 49)"/>
    <rect x="22" y="56" width="40" height="30" rx="6" fill="#e8501e"/>
    <path d="M22 66 H62" stroke="#c23f12" stroke-width="2"/><rect x="36" y="70" width="12" height="8" rx="1" fill="#ffd34d"/>
    <g class="hs-trap"><path d="M82 96 L74 96 M82 96 L90 96" stroke="#333" stroke-width="3" stroke-linecap="round"/></g>
    <g class="hs-been hs-been2"><path d="M64 30 L86 56 L84 94" stroke="#2c3a56" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
    <path d="M62 30 L74 -4" stroke="#e8501e" stroke-width="13" stroke-linecap="round"/>
    <path d="M72 2 L112 32" stroke="#e8501e" stroke-width="6" stroke-linecap="round"/>
    <circle cx="78" cy="-16" r="10" fill="#f1c27d"/><path d="M67 -18 Q78 -32 89 -18 L95 -16 L67 -16 Z" fill="#2c3a56"/>
    <g class="hs-been"><path d="M64 30 L80 60 L78 96" stroke="#3a4a6b" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
    <circle cx="116" cy="32" r="3.5" fill="#ffd34d"/>
    <g class="hs-bel" fill="none" stroke="#ffd34d" stroke-width="2" stroke-linecap="round"><path d="M122 24 l6 -6 M120 20 l2 -8 M126 30 l8 -2"/></g>
    <g fill="none" stroke="#2b2b2b" stroke-width="5"><circle cx="40" cy="96" r="22"/><circle cx="150" cy="96" r="22"/></g>
    <g stroke="#9a9a9a" stroke-width="1.2"><path d="M40 76 V116 M20 96 H60 M150 76 V116 M130 96 H170"/></g>`);
  const ENVELOP = svg('0 0 34 24', 24, 17, `
    <rect x="1" y="1" width="32" height="22" rx="2" fill="#fff" stroke="#cfd6dd"/>
    <path d="M1 2 L17 14 L33 2" stroke="#cfd6dd" stroke-width="2" fill="none"/>
    <rect x="25" y="4" width="5" height="6" fill="#e8501e"/>`);

  // Robot vacuum: drives by with its name on top
  // Robot vacuum, in three looks to choose from. The name of the vacuum rides along on a tag.
  const naamlabel = (x, y, naam) => `<rect x="${x - 26}" y="${y}" width="52" height="15" rx="7.5" fill="#5b8def"/>
    <text x="${x}" y="${y + 11}" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="10" fill="#fff">${esc(naam)}</text>`;
  const ROBOTS = {
    // Round dark disc with a spinning side brush, pushing a little dust ahead of it.
    disc: (naam) => svg('0 -4 140 70', 128, 64, `
      ${naamlabel(60, -2, naam)}
      <g fill="#a8977a"><circle cx="128" cy="58" r="2"/><circle cx="134" cy="55" r="1.4"/><circle cx="122" cy="60" r="1.3"/></g>
      <ellipse cx="60" cy="60" rx="50" ry="5" fill="#000" opacity=".25"/>
      <g class="hs-dobber">
        <path d="M12 56 Q12 26 60 26 Q108 26 108 56 Z" fill="#2f3338"/>
        <path d="M12 56 H108" stroke="#5b8def" stroke-width="5"/>
        <ellipse cx="60" cy="27" rx="15" ry="4" fill="#4a4f56"/>
        <circle cx="60" cy="26" r="3" fill="#40c4ff" class="hs-zwaai"/>
      </g>
      <g class="hs-wiel"><path d="M104 58 l12 -3 M110 50 l1 10 M104 52 l11 6" stroke="#bdbdbd" stroke-width="2" stroke-linecap="round"/></g>`),
    // White robot with glowing eyes and an antenna.
    face: (naam) => svg('0 -4 130 76', 120, 70, `
      ${naamlabel(88, -2, naam)}
      <g class="hs-dobber">
        <path d="M14 64 Q14 32 62 32 Q110 32 110 64 Z" fill="#f4f5f6"/>
        <path d="M14 64 H110" stroke="#c9ced3" stroke-width="5"/>
        <rect x="38" y="40" width="48" height="15" rx="7.5" fill="#2b2f36"/>
        <circle cx="52" cy="47.5" r="3.2" fill="#40c4ff" class="hs-knipoog"/><circle cx="72" cy="47.5" r="3.2" fill="#40c4ff" class="hs-knipoog"/>
        <path d="M57 52 q5 3 10 0" stroke="#40c4ff" stroke-width="1.6" fill="none"/>
        <path d="M62 32 V18" stroke="#999" stroke-width="2"/><circle cx="62" cy="16" r="3.5" fill="#e0483e" class="hs-zwaai"/>
      </g>
      <circle cx="30" cy="66" r="4" fill="#222"/><circle cx="94" cy="66" r="4" fill="#222"/>`),
    // A cat riding along on the robot, swishing its tail.
    cat: (naam) => svg('0 -2 130 96', 120, 89, `
      <g class="hs-dobber">
        <g class="hs-staart"><path d="M84 52 Q104 46 102 26" stroke="#e89a4a" stroke-width="6" fill="none" stroke-linecap="round"/></g>
        <path d="M56 58 Q46 36 58 26 L56 12 L66 22 L78 22 L86 12 L86 28 Q98 38 90 58 Z" fill="#e89a4a"/>
        <path d="M60 40 Q72 36 84 40 M60 48 Q72 44 86 48" stroke="#c97a32" stroke-width="3" fill="none"/>
        <path d="M64 31 q3 -2 6 0 M76 31 q3 -2 6 0" stroke="#5a3a1a" stroke-width="1.6" fill="none"/>
        <path d="M71 35 l2 2 l2 -2" stroke="#5a3a1a" stroke-width="1.2" fill="none"/>
        <path d="M10 84 Q10 56 64 56 Q118 56 118 84 Z" fill="#d9dcdf"/>
        <path d="M10 84 H118" stroke="#5b8def" stroke-width="5"/>
        <circle cx="106" cy="74" r="2.4" fill="#40c4ff" class="hs-zwaai"/>
      </g>
      ${naamlabel(32, 62, naam)}`),
  };
  const ROBOT_STIJLEN = Object.keys(ROBOTS);
  const stijl = (soort, lijst, standaard) => {
    const gekozen = laatst && laatst.styles && laatst.styles[soort];
    if (gekozen === 'mixed') return lijst[Math.floor(Math.random() * lijst.length)];
    return lijst.includes(gekozen) ? gekozen : standaard;
  };

  // Warm weather: a retro ice-cream van with a big cone on the roof. Halfway it stops, opens its
  // hatch and holds out a cone; little music notes float up while it drives (no sound).
  const IJS_TEKST = NL ? 'IJS' : DE ? 'EIS' : 'ICE CREAM';
  const IJSCO = (duur) => {
    const tijd = `dur="${duur.toFixed(1)}s" fill="freeze"`;
    const noot = (x, vertraging) => `<text x="${x}" y="0" font-family="sans-serif" font-size="15" fill="#e06a9a" opacity="0">♪
      <animate attributeName="opacity" values="0;1;0" dur="2.6s" begin="${vertraging}s" repeatCount="indefinite"/>
      <animateTransform attributeName="transform" type="translate" values="0 0;12 -26" dur="2.6s" begin="${vertraging}s" repeatCount="indefinite"/></text>`;
    return svg('0 -44 256 168', 232, 152, `
      ${noot(96, 0)}${noot(108, 1.3)}
      <path d="M62 31 L72 -6 L82 31 Z" fill="#d9a35a"/>
      <path d="M66 18 L78 18 M68 8 L76 8 M70 -1 L74 -1" stroke="#b9853f" stroke-width="1.5"/>
      <circle cx="72" cy="-11" r="11" fill="#ff9ab8"/><circle cx="64" cy="-18" r="8" fill="#fff4c2"/>
      <circle cx="80" cy="-19" r="7.5" fill="#8a5a3c"/><circle cx="73" cy="-28" r="3.5" fill="#e0483e"/>
      <path d="M10 48 Q10 30 30 30 L196 30 Q224 30 236 60 L244 84 L244 104 L10 104 Z" fill="#fdf3e7"/>
      <path d="M10 78 L244 78 L244 94 L10 94 Z" fill="#ff7aa2"/>
      <path d="M10 94 Q20 100 30 94 Q40 100 50 94 Q60 100 70 94 Q80 100 90 94 Q100 100 110 94 Q120 100 130 94 Q140 100 150 94 Q160 100 170 94 Q180 100 190 94 Q200 100 210 94 Q220 100 230 94 Q238 99 244 94" fill="#fdf3e7"/>
      <text x="100" y="90" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="11" letter-spacing="1" fill="#fff">${IJS_TEKST}</text>
      <rect x="34" y="42" width="90" height="30" rx="4" fill="#5b3a29"/>
      <circle cx="50" cy="66" r="5.5" fill="#fff4c2"/><circle cx="66" cy="66" r="5.5" fill="#ff9ab8"/>
      <circle cx="82" cy="66" r="5.5" fill="#8a5a3c"/><circle cx="98" cy="66" r="5.5" fill="#a8e0c8"/>
      <g opacity="0">
        <path d="M110 70 L114 54 L118 70 Z" fill="#d9a35a"/><circle cx="114" cy="51" r="6" fill="#ff9ab8"/>
        <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.44;.46;.56;.58;1" ${tijd}/>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -6;0 -6;0 0;0 0" keyTimes="0;.44;.47;.56;.58;1" ${tijd}/>
      </g>
      <rect x="34" y="42" width="90" height="30" rx="4" fill="#ffb3c9">
        <animate attributeName="height" values="30;30;3;3;30;30" keyTimes="0;.40;.44;.58;.62;1" ${tijd}/>
      </rect>
      <path d="M28 42 L130 42 L136 33 L22 33 Z" fill="#ff7aa2"/>
      <path d="M22 33 L136 33" stroke="#fff" stroke-width="1.5" stroke-dasharray="6 6"/>
      <path d="M178 40 L206 40 Q218 42 224 58 L226 66 L178 66 Z" fill="#9cc3e6"/>
      <circle cx="196" cy="53" r="5" fill="#f1c27d"/><path d="M190 60 Q196 54 202 60 Z" fill="#fff"/>
      <rect x="240" y="86" width="7" height="6" rx="1" fill="#ffd34d"/>
      <rect x="8" y="102" width="240" height="5" rx="2" fill="#c9c2b8"/>
      ${wiel(56, 108, 14, 'hs-wiel2')}${wiel(200, 108, 14, 'hs-wiel2')}`);
  };

  // Bedtijd: een maantje met sterretjes dat langzaam zakt
  const MAAN = svg('0 0 170 150', 170, 150, `
    <defs><mask id="hs-maanmasker"><rect width="170" height="150" fill="#fff"/><circle cx="104" cy="56" r="42" fill="#000"/></mask></defs>
    <circle cx="80" cy="74" r="50" fill="#f6e7a8" mask="url(#hs-maanmasker)"/>
    <circle cx="60" cy="98" r="4" fill="#e8d48a"/><circle cx="46" cy="70" r="3" fill="#e8d48a"/><circle cx="70" cy="114" r="2.5" fill="#e8d48a"/>
    <g fill="#fff6c8"><path class="hs-twinkel" d="M138 30 L141 38 L149 41 L141 44 L138 52 L135 44 L127 41 L135 38 Z"/>
    <path class="hs-twinkel" style="animation-delay:-.7s" d="M24 30 L26 35 L31 37 L26 39 L24 44 L22 39 L17 37 L22 35 Z"/>
    <path class="hs-twinkel" style="animation-delay:-1.3s" d="M150 110 L152 115 L157 117 L152 119 L150 124 L148 119 L143 117 L148 115 Z"/></g>
    <text x="122" y="84" font-family="sans-serif" font-weight="700" font-size="16" fill="#cfd8ff" opacity=".8">z</text>
    <text x="134" y="70" font-family="sans-serif" font-weight="700" font-size="12" fill="#cfd8ff" opacity=".6">z</text>`);

  // Bevrijdingsdag: wapperende vlag in de hoek
  const VLAG = svg('0 0 130 130', 120, 120, `
    <path d="M14 10 L14 126" stroke="#9e9e9e" stroke-width="4" stroke-linecap="round"/><circle cx="14" cy="8" r="4" fill="#d8b45a"/>
    <g class="hs-wapper"><rect x="16" y="14" width="96" height="22" fill="#ae1c28"/><rect x="16" y="36" width="96" height="22" fill="#ffffff"/><rect x="16" y="58" width="96" height="22" fill="#21468b"/></g>`);
  // Flemish lion flag (11 July): a black lion rampant with red tongue and claws on yellow.
  const LEEUWENVLAG = svg('0 0 130 130', 120, 120, `
    <path d="M14 10 L14 126" stroke="#9e9e9e" stroke-width="4" stroke-linecap="round"/><circle cx="14" cy="8" r="4" fill="#d8b45a"/>
    <g class="hs-wapper">
      <rect x="16" y="14" width="96" height="66" fill="#ffe936"/>
      <g stroke="#e0182d" stroke-width="1.8" stroke-linecap="round">
        <path d="M41 33 l-3 -2 M41 33 l-3 1 M41 33 l-2 3"/><path d="M45 45 l-3 -2 M45 45 l-3 1 M45 45 l-2 3"/>
        <path d="M51 76 l-3 0 M51 76 l-2 2 M51 76 l0 3"/><path d="M80 73 l3 0 M80 73 l2 2"/>
      </g>
      <path d="M45 24 Q41 26 40 29 Q38 31 41 31" stroke="#e0182d" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <g fill="#111" stroke="#111" stroke-linecap="round" stroke-linejoin="round">
        <path d="M58 30 Q72 34 74 50 Q76 62 70 66 Q62 68 58 58 Q54 46 58 30 Z"/>
        <path d="M46 21 Q48 14 56 14 Q63 15 64 22 Q65 30 58 33 Q51 34 48 29 L43 27 Q44 24 46 21 Z"/>
        <path d="M56 14 L59 9 L61 15 L66 12 L65 18 L70 18 L66 23 L71 26 L65 28 L68 33 L61 31 Z"/>
        <path d="M58 34 Q50 34 42 33" stroke-width="5" fill="none"/>
        <path d="M60 40 Q53 43 46 45" stroke-width="5" fill="none"/>
        <path d="M64 62 Q60 70 52 76" stroke-width="6" fill="none"/>
        <path d="M70 60 Q76 66 80 73" stroke-width="6" fill="none"/>
        <path d="M73 56 Q86 54 86 42 Q86 32 94 28" stroke-width="3" fill="none"/>
        <path d="M92 26 Q99 22 97 31 Q95 28 92 26 Z"/>
      </g>
      <circle cx="52" cy="20" r="1.3" fill="#ffe936"/>
    </g>`);

  /* ---------- voorbijkomers ---------- */
  const VOORBIJ_CSS = `
#hs-voorbij{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9997}
#hs-voorbij .stijg{position:absolute;bottom:-220px;will-change:transform;animation:hs-stijg var(--duur) linear forwards}
#hs-voorbij .stijg svg{animation:hs-wieg 3s ease-in-out infinite alternate}
#hs-voorbij .vlieg{position:absolute;right:-300px;will-change:transform;animation:hs-vlieg var(--duur) linear forwards}
#hs-voorbij .vlieg svg{animation:hs-dobber 1.6s ease-in-out infinite alternate}
#hs-voorbij .loop{position:absolute;left:calc(var(--breed,200px) * -1);bottom:var(--onder,0px);will-change:transform;animation:hs-loop var(--duur) linear both}
#hs-voorbij .afval,#hs-voorbij .stopt{position:absolute;left:calc(var(--breed,240px) * -1);bottom:0;will-change:transform;animation:hs-afval var(--duur) both}
/* The bin swings out a little past the drawing while it is lifted. */
#hs-voorbij .afval svg{overflow:visible}
#hs-voorbij .afval .hs-wiel2,#hs-voorbij .stopt .hs-wiel2{transform-box:fill-box;transform-origin:center;animation:hs-wiel2 var(--duur) both}
#hs-voorbij .zak{position:absolute;top:-170px;will-change:transform,opacity;animation:hs-zak var(--duur) ease-out forwards}
#hs-voorbij .envelop{position:absolute;bottom:0;animation:hs-dwarrel var(--duur) ease-out forwards}
#hs-voorbij .hs-knik{transform-box:fill-box;transform-origin:50% 100%;animation:hs-knik 1.2s ease-in-out infinite alternate}
#hs-voorbij .hs-dans{animation:hs-dans .5s ease-in-out infinite alternate}
#hs-voorbij .hs-wapper{transform-box:fill-box;transform-origin:0 100%;animation:hs-wiebel .7s ease-in-out infinite alternate}
#hs-voorbij .hs-staart{transform-box:fill-box;transform-origin:0 100%;animation:hs-staart .9s ease-in-out infinite alternate}
#hs-voorbij .hs-knipoog{transform-box:fill-box;transform-origin:center;animation:hs-knipoog 4s infinite}
#hs-voorbij .doos{position:absolute;bottom:0;animation:hs-ei var(--duur) ease-in-out forwards}
#hs-voorbij .hs-wiebel{transform-box:fill-box;transform-origin:50% 100%;animation:hs-wiebel .55s ease-in-out infinite alternate}
#hs-voorbij .hs-been{transform-box:fill-box;transform-origin:0 0;animation:hs-trapbeen .55s ease-in-out infinite alternate}
#hs-voorbij .hs-been2{animation-direction:alternate-reverse}
#hs-voorbij .hs-trap{transform-box:fill-box;transform-origin:center;animation:hs-rol .55s linear infinite}
#hs-voorbij .hs-bel{opacity:0;animation:hs-bel 4s steps(1) infinite}
#hs-voorbij .ei{position:absolute;bottom:2px;animation:hs-ei var(--duur,60s) ease-in-out forwards}
#hs-voorbij .hs-ren{animation:hs-galop .5s ease-in-out infinite alternate}
#hs-voorbij .hs-stap{animation:hs-stapje var(--stap,.45s) ease-in-out infinite alternate}
#hs-voorbij .hs-paard,#hs-voorbij .hs-stapje{animation:hs-stapje .6s ease-in-out infinite alternate}
#hs-voorbij .hs-hop{animation:hs-hop .6s ease-in-out infinite}
#hs-voorbij .hs-wiel{transform-box:fill-box;transform-origin:center;animation:hs-rol .7s linear infinite}
#hs-voorbij .hs-zwaai{animation:hs-knipper .8s steps(2) infinite}
#hs-voorbij .hs-dobber{animation:hs-galop .35s ease-in-out infinite alternate}
#hs-voorbij .hs-vleugel{transform-box:fill-box;transform-origin:center;animation:hs-flap .22s ease-in-out infinite alternate}
#hs-voorbij .hs-lampion{transform-box:fill-box;transform-origin:50% 0;animation:hs-zwiep 1.4s ease-in-out infinite alternate}
#hs-voorbij .hs-flakker{animation:hs-flakker 1.7s ease-in-out infinite alternate}
#hs-voorbij .hs-twinkel{transform-box:fill-box;transform-origin:center;animation:hs-twinkel 1.8s ease-in-out infinite}
@keyframes hs-stijg{from{transform:translateY(0)}to{transform:translateY(calc(-100vh - 240px))}}
@keyframes hs-wieg{from{transform:translateX(-14px) rotate(-3deg)}to{transform:translateX(14px) rotate(3deg)}}
@keyframes hs-vlieg{from{transform:translateX(0)}to{transform:translateX(calc(-100vw - 340px))}}
@keyframes hs-loop{from{transform:translateX(0)}to{transform:translateX(calc(100vw + var(--breed,200px) + 20px))}}
@keyframes hs-afval{0%{transform:translateX(0);animation-timing-function:cubic-bezier(.3,.5,.4,1)}38%{transform:translateX(calc(50vw + var(--breed,240px) / 2))}62%{transform:translateX(calc(50vw + var(--breed,240px) / 2));animation-timing-function:cubic-bezier(.6,0,.7,.5)}100%{transform:translateX(calc(100vw + var(--breed,240px) + 20px))}}
@keyframes hs-wiel2{0%{transform:rotate(0);animation-timing-function:cubic-bezier(.3,.5,.4,1)}38%{transform:rotate(1800deg)}62%{transform:rotate(1800deg);animation-timing-function:cubic-bezier(.6,0,.7,.5)}100%{transform:rotate(3600deg)}}
@keyframes hs-zak{0%{transform:translateY(0);opacity:0}15%{opacity:1}80%{opacity:1}100%{transform:translateY(58vh);opacity:0}}
@keyframes hs-wiebel{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}
@keyframes hs-trapbeen{from{transform:rotate(-8deg)}to{transform:rotate(10deg)}}
@keyframes hs-bel{0%,70%{opacity:0}72%,78%{opacity:1}80%,84%{opacity:0}86%,92%{opacity:1}94%,100%{opacity:0}}
@keyframes hs-dwarrel{0%{opacity:1;transform:translate(0,-80px) rotate(-10deg)}6%{transform:translate(-14px,-58px) rotate(22deg)}12%{transform:translate(4px,-34px) rotate(-18deg)}18%{transform:translate(-8px,-14px) rotate(14deg)}24%{transform:translate(-2px,0) rotate(4deg)}88%{opacity:1;transform:translate(-2px,0) rotate(4deg)}100%{opacity:0;transform:translate(-2px,0) rotate(4deg)}}
@keyframes hs-knik{from{transform:rotate(-5deg)}to{transform:rotate(5deg) translateY(3px)}}
@keyframes hs-dans{from{transform:translateY(0)}to{transform:translateY(-6px)}}
@keyframes hs-staart{from{transform:rotate(-14deg)}to{transform:rotate(12deg)}}
@keyframes hs-knipoog{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes hs-ei{0%{opacity:0;transform:translateY(-30px)}4%{opacity:1;transform:translateY(0)}90%{opacity:1}100%{opacity:0}}
@keyframes hs-dobber{from{transform:translateY(-6px) rotate(-1.5deg)}to{transform:translateY(6px) rotate(1.5deg)}}
@keyframes hs-galop{from{transform:translateY(-2px)}to{transform:translateY(2px)}}
@keyframes hs-stapje{from{transform:translateY(0)}to{transform:translateY(-3px)}}
@keyframes hs-hop{0%,100%{transform:translateY(0)}50%{transform:translateY(-26px)}}
@keyframes hs-rol{to{transform:rotate(360deg)}}
@keyframes hs-knipper{50%{opacity:.25}}
@keyframes hs-flap{from{transform:scaleY(1)}to{transform:scaleY(-.35)}}
@keyframes hs-zwiep{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
@keyframes hs-flakker{0%{opacity:.75}30%{opacity:1}55%{opacity:.6}80%{opacity:.95}100%{opacity:.7}}
@keyframes hs-twinkel{0%,100%{opacity:.4;transform:scale(.7)}50%{opacity:1;transform:scale(1.1)}}`;
  const voorbijLaag = () => {
    let l = document.getElementById('hs-voorbij');
    if (!l) { l = laag('hs-voorbij', VOORBIJ_CSS); document.body.appendChild(l); }
    return l;
  };
  // Elk figuurtje krijgt een uiterste eindtijd (__tot). Zolang er een loopt, komt er geen nieuwe bij.
  // Losse dingen die blijven liggen (paaseieren) tellen niet mee als "bezig".
  const bezig = (l) => {
    const nu = Date.now();
    let loopt = false;
    for (const e of [...l.children]) {
      if (e.tagName === 'STYLE') continue;
      if (e.__tot && e.__tot < nu) e.remove(); else if (!e.__los) loopt = true;
    }
    return loopt;
  };
  // Eén figuurtje toevoegen. o: {cls, svg, duur, wacht, breed, onder, stap, top, left, los}
  const zet = (l, o) => {
    const e = document.createElement('div');
    e.className = o.cls;
    e.style.setProperty('--duur', o.duur.toFixed(1) + 's');
    if (o.wacht) e.style.animationDelay = o.wacht.toFixed(1) + 's';
    if (o.breed) e.style.setProperty('--breed', o.breed + 'px');
    if (o.onder) e.style.setProperty('--onder', o.onder + 'px');
    if (o.stap) e.style.setProperty('--stap', o.stap);
    if (o.top) e.style.top = o.top;
    if (o.left) e.style.left = o.left;
    e.innerHTML = o.svg;
    e.__tot = Date.now() + (o.duur + (o.wacht || 0) + 10) * 1000;
    e.__los = !!o.los;
    l.appendChild(e);
    e.addEventListener('animationend', (ev) => { if (ev.target === e) e.remove(); });
    return e;
  };
  // Wat er voorbijkomt per naam. Elke functie geeft een lijst figuurtjes terug.
  const FIGUREN = {
    'christmas': () => [{cls: 'vlieg', svg: KERSTMAN, duur: rnd(13, 18), top: rnd(30, 55) + 'vh'}],
    'nikolaus': () => {
      const duur = rnd(28, 34);
      return [
        {cls: 'loop', svg: NIKOLAUS, duur, breed: 104, stap: '.5s', stiefel: true},
        {cls: 'loop', svg: ESEL, duur: duur * rnd(0.95, 1.05), wacht: rnd(2.6, 3.6), breed: 112, stap: '.42s'}];
    },
    'sinterklaas': () => {
      // In Germany St. Nicholas comes on foot, as Nikolaus.
      if (config && config.country === 'de') return FIGUREN.nikolaus();
      // Sint voorop, de twee pieten elk met een eigen tempo en een eigen start erachter.
      const duur = rnd(26, 32);
      return [
        {cls: 'loop', svg: SINT, duur},
        {cls: 'loop', svg: PIET2, duur: duur * rnd(0.9, 1.05), wacht: rnd(1.6, 2.6), stap: rnd(0.38, 0.5).toFixed(2) + 's'},
        {cls: 'loop', svg: PIET1, duur: duur * rnd(0.92, 1.1), wacht: rnd(3.4, 5), stap: rnd(0.4, 0.55).toFixed(2) + 's'}];
    },
    'kings_day': () => [{cls: 'stijg', svg: BALLONNEN, duur: rnd(14, 20), left: rnd(8, 80) + 'vw'}],
    'valentine': () => [{cls: 'stijg', svg: HARTJES, duur: rnd(15, 21), left: rnd(10, 80) + 'vw'}],
    'carnival': () => [{cls: 'loop', svg: PRAALWAGENS[stijl('carnival', PRAAL_STIJLEN, 'dancers')](), duur: rnd(30, 38), breed: 300}],
    'easter': () => [{cls: 'loop', svg: HAAS, duur: rnd(17, 23), breed: 120, eieren: true}],
    'mothers_day': () => [{cls: 'loop', svg: MOEDER, duur: rnd(28, 34), breed: 100, stap: '.45s'}],
    'fathers_day': () => [{cls: 'loop', svg: VADER, duur: rnd(28, 34), breed: 100, stap: '.48s'}],
    'halloween': () => {
      const n = 2 + Math.floor(Math.random() * 3), top = rnd(12, 45);
      return Array.from({length: n}, (_, i) => ({cls: 'vlieg', svg: VLEERMUIS, duur: rnd(9, 13), wacht: i * rnd(0.4, 1.4), top: (top + rnd(-8, 10)) + 'vh'}));
    },
    'st_martin': () => {
      const kleuren = [['#5b8def', '#e0483e', '#ff9a33'], ['#3fa364', '#ffd34d', '#e0483e'], ['#c96b9b', '#5b8def', '#ffd34d'], ['#d98e4a', '#3fa364', '#9b7ede']];
      const n = 3 + Math.floor(Math.random() * 2), duur = rnd(34, 40);
      return Array.from({length: n}, (_, i) => {
        const [jas, muts, lamp] = kleuren[i % kleuren.length];
        return {cls: 'loop', svg: KIND(jas, muts, lamp), duur: duur * rnd(0.94, 1.06), wacht: i * rnd(1.8, 2.8), breed: 70, stap: rnd(0.36, 0.48).toFixed(2) + 's'};
      });
    },
    'Afval': (soort) => {
      const duur = rnd(26, 32);
      return [{cls: 'afval', svg: VUILNISWAGEN(soort, duur), duur, breed: 240}];
    },
    'Afval morgen': (soort) => {
      const duur = rnd(26, 32);
      return [{cls: 'afval', svg: VUILNISWAGEN(soort, duur, true), duur, breed: 240}];
    },
    'Pakket': () => {
      const duur = rnd(22, 26);
      return [{cls: 'stopt', svg: BUSJE(duur), duur, breed: 240, doos: true}];
    },
    'Post': () => [{cls: 'loop', svg: POSTBODE, duur: rnd(20, 26), breed: 135, envelop: true}],
    'Stofzuiger': (naam) => [{cls: 'loop', svg: ROBOTS[stijl('vacuum', ROBOT_STIJLEN, 'disc')](String(naam || 'Robot').slice(0, 9)), duur: rnd(32, 42), breed: 130}],
    'IJsco': () => {
      const duur = rnd(30, 38);
      return [{cls: 'stopt', svg: IJSCO(duur), duur, breed: 240}];
    },
    'Bedtijd': () => [{cls: 'zak', svg: MAAN, duur: 20, left: rnd(55, 75) + 'vw'}]
  };
  // Geeft false terug als er nu niets kon (scherm uit, of er loopt al iets): de planner probeert het dan zo weer.
  const voorbij = (naam, forceer, extra) => {
    if (rustig() || !FIGUREN[naam]) return true;
    if (document.hidden && !forceer) return false;
    const l = voorbijLaag();
    if (bezig(l) && !forceer) return false;
    for (const o of FIGUREN[naam](extra)) {
      const e = zet(l, o);
      if (o.doos) {
        // Once the door is open, a parcel lands on the pavement and stays there a while.
        setTimeout(() => {
          if (!e.isConnected) return;
          const r = e.getBoundingClientRect();
          zet(l, {cls: 'doos', svg: DOOS, duur: o.duur * 0.53 + 12, left: (r.left + r.width * 0.43) + 'px', los: true});
        }, o.duur * 0.475 * 1000);
      }
      if (o.envelop) {
        // Somewhere on screen an envelope slips out of the pannier and flutters down.
        setTimeout(() => {
          if (!e.isConnected) return;
          const x = e.getBoundingClientRect().left + 20;
          if (x < 0 || x > window.innerWidth - 40) return;
          zet(l, {cls: 'envelop', svg: ENVELOP, duur: 14, left: x + 'px', los: true});
        }, rnd(0.35, 0.6) * o.duur * 1000);
      }
      if (o.stiefel) {
        // Nikolaus fills a boot on the way, and it stays on the doorstep for a while.
        setTimeout(() => {
          if (!e.isConnected) return;
          const x = e.getBoundingClientRect().left + 10;
          if (x < 0 || x > window.innerWidth - 40) return;
          zet(l, {cls: 'ei', svg: STIEFEL, duur: 60, left: x + 'px', los: true});
        }, rnd(0.35, 0.6) * o.duur * 1000);
      }
      if (o.eieren) {
        // De paashaas legt onderweg één of twee eieren die een minuut blijven liggen.
        for (let i = 0; i < 1 + Math.floor(Math.random() * 2); i++) {
          const t = rnd(0.25, 0.8);
          setTimeout(() => {
            if (!e.isConnected) return;
            const x = e.getBoundingClientRect().left + 20;
            if (x < 0 || x > window.innerWidth - 30) return;
            zet(l, {cls: 'ei', svg: ei(), duur: 60, left: x + 'px', los: true});
          }, t * o.duur * 1000);
        }
      }
    }
    return true;
  };
  window.__hsVoorbij = (naam, extra) => voorbij(naam, true, extra);
  // Scherm uit (pagina verborgen): figuurtjes die nog lopen of wachten weghalen.
  const voorbijLeeg = () => {
    const l = document.getElementById('hs-voorbij');
    if (l) for (const e of [...l.children]) if (e.tagName !== 'STYLE') e.remove();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) voorbijLeeg(); });

  // Planners: per sleutel een eigen klok. Lukt het niet (scherm uit of druk), dan over 30-60 s opnieuw.
  const planners = {};
  const planStart = (sleutel, fn, minMin, maxMin, eerste, teken) => {
    // Running already; start over only when its times or frequency were changed.
    if (planners[sleutel] && planners[sleutel].teken === teken) return;
    planStop(sleutel);
    const p = {klok: null, teken};
    const stap = () => {
      const ok = fn();
      if (planners[sleutel] !== p) return;
      p.klok = setTimeout(stap, ok === false ? rnd(30, 60) * 1000 : rnd(minMin, maxMin) * 60000);
    };
    p.klok = setTimeout(stap, (eerste ? rnd(eerste[0], eerste[1]) : rnd(20, 60)) * 1000);
    planners[sleutel] = p;
  };
  const planStop = (sleutel) => {
    const p = planners[sleutel];
    if (p) { clearTimeout(p.klok); delete planners[sleutel]; }
  };
  // Eén keer iets laten zien (bijv. de maan bij bedtijd); probeert het een paar minuten lang.
  const eenmalig = (naam, extra) => {
    let pogingen = 0;
    const probeer = () => { if (!voorbij(naam, false, extra) && ++pogingen < 12) setTimeout(probeer, 15000); };
    probeer();
  };
  const uur = () => { const h = haNu(); return h.u + h.mi / 60; };

  // When the passers-by come, unless the settings say otherwise (the same as DEFAULT_SCHEDULE in const.py).
  const TIJDEN = {
    waste: {from: '06:30', to: '12:00', per_hour: 2}, waste_tomorrow: {from: '17:00', to: '22:00', per_hour: 2},
    package: {from: '08:00', to: '21:00', per_hour: 1},
    mail: {from: '08:00', to: '18:00', per_hour: 1}, vacuum: {from: '00:00', to: '00:00', per_hour: 25},
    ice_cream: {from: '11:00', to: '20:00', per_hour: 2},
  };
  const alsUur = (tijd) => { const [u, m] = String(tijd).split(':').map(Number); return u + (m || 0) / 60; };
  // Twice the same time: all day. An end before the start: past midnight.
  const binnenTijd = (t, nu) => {
    const van = alsUur(t.from), tot = alsUur(t.to);
    if (van === tot) return true;
    return van < tot ? nu >= van && nu < tot : nu >= van || nu < tot;
  };
  // Lets something pass by between its times, about per_hour times an hour. Outside them it looks
  // again every 30-60 seconds, so the first one comes right after the start time.
  const planVoorbij = (sleutel, soort, rooster, eerste, fn) => {
    const t = {...TIJDEN[soort], ...((rooster || {})[soort] || {})};
    const gemiddeld = 60 / Math.max(1, t.per_hour);
    planStart(sleutel, () => binnenTijd(t, uur()) && fn(), gemiddeld * 2 / 3, gemiddeld * 4 / 3, eerste, JSON.stringify(t));
  };

  /* ---------- weer: regen, onweer, herfstblaadjes ---------- */
  let weerNu = null, flitsKlok = null;
  const BLAD = (k) => `<svg viewBox="0 0 30 30" width="22" height="22" xmlns="http://www.w3.org/2000/svg"><path d="M15 2 Q27 8 24 20 Q20 28 15 28 Q10 28 6 20 Q3 8 15 2 Z" fill="${k}"/><path d="M15 4 L15 28 M15 12 L21 9 M15 17 L9 13 M15 22 L20 19" stroke="#000" stroke-opacity=".18" stroke-width="1.2" fill="none"/></svg>`;
  const weerUit = () => {
    clearTimeout(flitsKlok); flitsKlok = null;
    const l = document.getElementById('hs-weer'); if (l) l.remove();
    weerNu = null;
  };
  const flits = () => {
    const l = document.getElementById('hs-weer');
    if (!l || document.hidden) return;
    const f = document.createElement('i');
    f.className = 'flits';
    l.appendChild(f);
    setTimeout(() => f.remove(), 1200);
  };
  const zetWeer = (soort) => {
    if (soort === weerNu && (!soort || document.getElementById('hs-weer'))) return;
    weerUit();
    if (!soort || rustig()) return;
    weerNu = soort;
    const l = laag('hs-weer', `
#hs-weer{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9996}
#hs-weer .drup{position:absolute;top:-30px;width:3px;height:14px;border-radius:2px;background:linear-gradient(to bottom,rgba(200,220,255,0),rgba(200,220,255,.55));will-change:transform;animation:hs-drup linear infinite}
#hs-weer .blad{position:absolute;top:-40px;will-change:transform;animation:hs-blad linear infinite}
#hs-weer .flits{position:absolute;inset:0;background:#eef3ff;opacity:0;animation:hs-flits 1.1s ease-out forwards}
@keyframes hs-drup{0%{transform:translate3d(0,-30px,0)}100%{transform:translate3d(-18px,105vh,0)}}
@keyframes hs-blad{0%{transform:translate3d(0,-40px,0) rotate(0)}25%{transform:translate3d(var(--x),25vh,0) rotate(100deg)}50%{transform:translate3d(calc(var(--x) * -1),50vh,0) rotate(200deg)}75%{transform:translate3d(var(--x),75vh,0) rotate(290deg)}100%{transform:translate3d(0,105vh,0) rotate(400deg)}}
@keyframes hs-flits{0%{opacity:0}6%{opacity:.32}12%{opacity:0}20%{opacity:.2}28%{opacity:0}100%{opacity:0}}`);
    if (soort === 'regen' || soort === 'onweer') {
      for (let i = 0; i < 26; i++) {
        const d = document.createElement('span');
        d.className = 'drup';
        d.style.left = rnd(0, 102) + 'vw';
        d.style.opacity = rnd(0.35, 0.8).toFixed(2);
        d.style.animationDuration = rnd(1.4, 2.4).toFixed(2) + 's';
        d.style.animationDelay = (-rnd(0, 2.4)).toFixed(2) + 's';
        l.appendChild(d);
      }
    }
    if (soort === 'blad') {
      const kleuren = ['#d98e4a', '#c96b6b', '#d8b45a', '#a0522d', '#b8860b'];
      for (let i = 0; i < 12; i++) {
        const b = document.createElement('span');
        b.className = 'blad';
        b.innerHTML = BLAD(kleuren[i % kleuren.length]);
        b.style.left = rnd(0, 100) + 'vw';
        b.style.opacity = rnd(0.7, 0.95).toFixed(2);
        b.style.setProperty('--x', rnd(30, 90).toFixed(0) + 'px');
        b.style.animationDuration = rnd(9, 16).toFixed(1) + 's';
        b.style.animationDelay = (-rnd(0, 16)).toFixed(1) + 's';
        l.appendChild(b);
      }
    }
    document.body.appendChild(l);
    if (soort === 'onweer') {
      const plan = () => { flits(); flitsKlok = setTimeout(plan, rnd(40, 120) * 1000); };
      flitsKlok = setTimeout(plan, rnd(5, 20) * 1000);
    }
  };
  window.__hsWeerTest = (soort) => zetWeer(soort || null);

  /* ---------- thema's ---------- */
  let opruimen = null;
  const themaUit = () => {
    if (opruimen) { try { opruimen(); } catch (e) {} opruimen = null; }
    const l = document.getElementById('hs-thema');
    if (l) l.remove();
  };
  let themaPlan = null;
  const themaStop = () => {
    themaPlan = null;
    planStop('thema');
    const l = document.getElementById('hs-voorbij'); if (l) l.remove();
  };
  // Een thema met alleen voorbijkomers. De (lege) laag blijft nodig: zetThema herkent daaraan dat het thema loopt.
  const alleenVoorbij = (naam, minMin, maxMin, css, vul) => () => {
    const l = laag('hs-thema', css || `#hs-thema{display:none}`);
    if (vul) vul(l);
    document.body.appendChild(l);
    // The first one comes within a few seconds, so a new theme is visible at once.
    // How often is up to the theme, unless the settings give a number per hour.
    themaPlan = () => {
      const n = (((laatst && laatst.schedule) || {}).holiday || {}).per_hour || 0;
      planStart('thema', () => voorbij(naam), n ? 40 / n : minMin, n ? 80 / n : maxMin, [2, 6], n);
    };
    themaPlan();
    opruimen = themaStop;
  };
  // Vallende confetti (Koningsdag, Carnaval, en eenmalig op je verjaardag).
  const CONFETTI_CSS = `
#hs-thema b{position:absolute;top:-20px;display:block;border-radius:1px;will-change:transform;animation:hs-confetti linear infinite}
@keyframes hs-confetti{0%{transform:translate3d(0,-20px,0) rotateX(0) rotateZ(0)}100%{transform:translate3d(var(--x),105vh,0) rotateX(1080deg) rotateZ(540deg)}}`;
  const confetti = (l, kleuren, n, eenmaal) => {
    for (let i = 0; i < n; i++) {
      const c = document.createElement('b');
      const w = rnd(5, 9);
      c.style.width = w + 'px';
      c.style.height = (w * rnd(1.4, 2.2)) + 'px';
      c.style.background = kleuren[i % kleuren.length];
      c.style.left = rnd(0, 100) + 'vw';
      c.style.opacity = rnd(0.6, 0.95).toFixed(2);
      c.style.setProperty('--x', rnd(-60, 60).toFixed(0) + 'px');
      c.style.animationDuration = rnd(8, 15).toFixed(1) + 's';
      if (eenmaal) {
        c.style.animationIterationCount = '1';
        c.style.animationDelay = rnd(0, 2.5).toFixed(1) + 's';
        c.addEventListener('animationend', () => c.remove());
      } else c.style.animationDelay = (-rnd(0, 15)).toFixed(1) + 's';
      l.appendChild(c);
    }
  };
  const VOL = `#hs-thema{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9998}`;
  const HOEK = `#hs-thema{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:9998}
#hs-thema .hoek{position:absolute;right:22px;bottom:14px;opacity:.95}
#hs-thema .hs-flakker{animation:hs-flakker 1.7s ease-in-out infinite alternate}
#hs-thema .hs-wapper{transform-box:fill-box;transform-origin:0 50%;animation:hs-wapper 2.6s ease-in-out infinite alternate}
@keyframes hs-flakker{0%{opacity:.75}30%{opacity:1}55%{opacity:.6}80%{opacity:.95}100%{opacity:.7}}
@keyframes hs-wapper{from{transform:skewY(-5deg) scaleX(1)}to{transform:skewY(4deg) scaleX(.93)}}`;
  const hoek = (svgTekst) => (l) => { const d = document.createElement('div'); d.className = 'hoek'; d.innerHTML = svgTekst; l.appendChild(d); };

  // Christmas tree: lights and star burn while the configured tree light is on.
  const KERSTBOOM = svg('0 0 120 190', 104, 165, `
    <ellipse cx="60" cy="182" rx="40" ry="5" fill="#000" opacity=".18"/>
    <rect x="53" y="158" width="14" height="14" fill="#7a4a2a"/>
    <path d="M42 168 L78 168 L74 184 L46 184 Z" fill="#a33b32"/><rect x="40" y="165" width="40" height="5" rx="1.5" fill="#c24a3f"/>
    <path d="M60 22 L86 66 L72 66 L96 100 L80 100 L106 136 L84 136 L110 162 L10 162 L36 136 L14 136 L40 100 L24 100 L48 66 L34 66 Z" fill="#2f7d4a"/>
    <path d="M60 22 L86 66 L72 66 L96 100 L80 100 L106 136 L84 136 L110 162 L60 162 Z" fill="#256b3d"/>
    <path d="M38 62 Q60 78 82 60" stroke="#d9c27a" stroke-width="1.2" fill="none" opacity=".7"/><path d="M30 94 Q60 112 90 92" stroke="#d9c27a" stroke-width="1.2" fill="none" opacity=".7"/><path d="M22 126 Q60 144 98 124" stroke="#d9c27a" stroke-width="1.2" fill="none" opacity=".7"/><circle cx="48" cy="80" r="4.2" fill="#c94a4a"/><circle cx="46.7" cy="78.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="74" cy="84" r="4.2" fill="#d8b45a"/><circle cx="72.7" cy="82.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="40" cy="114" r="4.2" fill="#5b8def"/><circle cx="38.7" cy="112.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="66" cy="118" r="4.2" fill="#c94a4a"/><circle cx="64.7" cy="116.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="84" cy="112" r="4.2" fill="#d8b45a"/><circle cx="82.7" cy="110.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="32" cy="146" r="4.2" fill="#d8b45a"/><circle cx="30.7" cy="144.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="56" cy="150" r="4.2" fill="#5b8def"/><circle cx="54.7" cy="148.6" r="1.2" fill="#fff" opacity=".55"/><circle cx="88" cy="146" r="4.2" fill="#c94a4a"/><circle cx="86.7" cy="144.6" r="1.2" fill="#fff" opacity=".55"/><circle class="hs-lampje" cx="41.1" cy="66.6" r="2.6" style="--k:#ff5a4e;animation-delay:-0.8s;--d:2.2s"/><circle class="hs-lampje" cx="47.4" cy="69.8" r="2.6" style="--k:#ffd34d;animation-delay:-0.4s;--d:2.4s"/><circle class="hs-lampje" cx="53.7" cy="71.6" r="2.6" style="--k:#5b8def;animation-delay:-1.6s;--d:3.1s"/><circle class="hs-lampje" cx="60.0" cy="72.0" r="2.6" style="--k:#7fe08f;animation-delay:-0.2s;--d:2.2s"/><circle class="hs-lampje" cx="66.3" cy="71.0" r="2.6" style="--k:#ff9a33;animation-delay:-1.3s;--d:2.3s"/><circle class="hs-lampje" cx="72.6" cy="68.7" r="2.6" style="--k:#ff7aa2;animation-delay:-0.9s;--d:2.5s"/><circle class="hs-lampje" cx="78.9" cy="64.9" r="2.6" style="--k:#ff5a4e;animation-delay:-0.1s;--d:1.7s"/><circle class="hs-lampje" cx="34.3" cy="98.9" r="2.6" style="--k:#ffd34d;animation-delay:-1.2s;--d:2.3s"/><circle class="hs-lampje" cx="42.9" cy="102.5" r="2.6" style="--k:#5b8def;animation-delay:-0.1s;--d:2.5s"/><circle class="hs-lampje" cx="51.4" cy="104.5" r="2.6" style="--k:#7fe08f;animation-delay:-1.0s;--d:2.8s"/><circle class="hs-lampje" cx="60.0" cy="105.0" r="2.6" style="--k:#ff9a33;animation-delay:-0.2s;--d:1.6s"/><circle class="hs-lampje" cx="68.6" cy="103.9" r="2.6" style="--k:#ff7aa2;animation-delay:-0.2s;--d:1.9s"/><circle class="hs-lampje" cx="77.1" cy="101.3" r="2.6" style="--k:#ff5a4e;animation-delay:-1.0s;--d:1.6s"/><circle class="hs-lampje" cx="85.7" cy="97.2" r="2.6" style="--k:#ffd34d;animation-delay:-2.0s;--d:2.9s"/><circle class="hs-lampje" cx="27.4" cy="130.9" r="2.6" style="--k:#5b8def;animation-delay:-0.3s;--d:2.6s"/><circle class="hs-lampje" cx="38.3" cy="134.5" r="2.6" style="--k:#7fe08f;animation-delay:-0.5s;--d:1.5s"/><circle class="hs-lampje" cx="49.1" cy="136.5" r="2.6" style="--k:#ff9a33;animation-delay:-1.5s;--d:3.2s"/><circle class="hs-lampje" cx="60.0" cy="137.0" r="2.6" style="--k:#ff7aa2;animation-delay:-2.3s;--d:3.1s"/><circle class="hs-lampje" cx="70.9" cy="135.9" r="2.6" style="--k:#ff5a4e;animation-delay:-1.4s;--d:2.6s"/><circle class="hs-lampje" cx="81.7" cy="133.3" r="2.6" style="--k:#ffd34d;animation-delay:-1.0s;--d:2.5s"/><circle class="hs-lampje" cx="92.6" cy="129.2" r="2.6" style="--k:#5b8def;animation-delay:-2.3s;--d:1.7s"/>
    <g class="hs-ster"><path d="M60 6 L64.2 16.2 L75 16.8 L66.6 23.6 L69.4 34 L60 28 L50.6 34 L53.4 23.6 L45 16.8 L55.8 16.2 Z"/></g>`);
  const KERSTBOOM_CSS = HOEK + `
#hs-thema .hs-lampje{fill:#3a3f3a;transition:fill .6s}
#hs-thema .hs-ster path{fill:#9c8a4e;transition:fill .6s}
#hs-thema.aan .hs-lampje{fill:var(--k);filter:drop-shadow(0 0 3px var(--k));animation:hs-lampjes var(--d,2.4s) ease-in-out infinite}
#hs-thema.aan .hs-ster path{fill:#ffd34d;filter:drop-shadow(0 0 5px #ffd34d)}
@keyframes hs-lampjes{0%,100%{opacity:1}35%{opacity:.9}50%{opacity:.2}62%{opacity:1}}`;
  const kerstLampjes = (aan) => {
    const l = document.getElementById('hs-thema');
    if (!l || huidig !== 'christmas') return;
    l.classList.toggle('aan', !!aan);
  };
  // Kerst: de overvliegende kerstman en een versierde kerstboom in de hoek (geen sterretjes, 28-11 op verzoek: de sneeuw valt dan al).
  const kerst = alleenVoorbij('christmas', 2, 5, KERSTBOOM_CSS, (l) => { hoek(KERSTBOOM)(l); kerstLampjes(laatst && laatst.tree_lights); });
  // Sinterklaas: alleen de optocht van Sint en pieten (geen vallende pepernoten, 28-11 op verzoek).
  const sinterklaas = alleenVoorbij('sinterklaas', 3, 6);
  // Koningsdag: vallende confetti in oranje en rood-wit-blauw, af en toe opstijgende oranje ballonnen
  const koningsdag = alleenVoorbij('kings_day', 2, 4, VOL + CONFETTI_CSS,
    (l) => confetti(l, ['#ff7a00', '#ff7a00', '#ff9a33', '#ae1c28', '#ffffff', '#21468b'], 28));
  const valentijn = alleenVoorbij('valentine', 3, 6);
  const carnaval = alleenVoorbij('carnival', 4, 7, VOL + CONFETTI_CSS,
    (l) => confetti(l, ['#e0483e', '#ffd34d', '#3fa364', '#5b8def', '#ff7aa2', '#ff9a33'], 16));
  const pasen = alleenVoorbij('easter', 3, 6);
  const moederdag = alleenVoorbij('mothers_day', 5, 10);
  const vaderdag = alleenVoorbij('fathers_day', 5, 10);
  const halloween = alleenVoorbij('halloween', 3, 6, HOEK, hoek(POMPOEN));
  const sintMaarten = alleenVoorbij('st_martin', 2, 4);
  // Bevrijdingsdag: alleen een wapperende vlag in de hoek
  const vlaamseFeestdag = () => {
    const l = laag('hs-thema', HOEK);
    hoek(LEEUWENVLAG)(l);
    document.body.appendChild(l);
  };
  const bevrijdingsdag = () => {
    const l = laag('hs-thema', HOEK);
    hoek(VLAG)(l);
    document.body.appendChild(l);
  };
  // Verjaardag: slingers bovenaan en 's ochtends één keer confetti (zie controleer)
  const verjaardag = () => {
    const w = Math.max(window.innerWidth, 800), kleuren = ['#e0483e', '#ffd34d', '#5b8def', '#7fb38f', '#ff7aa2', '#9b7ede'];
    const boog = (x0, x1) => { const xm = (x0 + x1) / 2; return {x0, x1, xm, y0: 4, ym: 40}; };
    const bogen = [boog(0, w / 2), boog(w / 2, w)];
    let lijn = '', vlag = '', i = 0;
    for (const b of bogen) {
      lijn += `M${b.x0} ${b.y0} Q${b.xm} ${b.ym} ${b.x1} ${b.y0} `;
      for (let t = 0.07; t < 0.95; t += 0.09) {
        const x = (1 - t) * (1 - t) * b.x0 + 2 * (1 - t) * t * b.xm + t * t * b.x1;
        const y = (1 - t) * (1 - t) * b.y0 + 2 * (1 - t) * t * b.ym + t * t * b.y0;
        vlag += `<path d="M${(x - 11).toFixed(0)} ${(y - 1).toFixed(0)} L${(x + 11).toFixed(0)} ${(y - 1).toFixed(0)} L${x.toFixed(0)} ${(y + 22).toFixed(0)} Z" fill="${kleuren[i++ % kleuren.length]}"/>`;
      }
    }
    const l = laag('hs-thema', VOL + CONFETTI_CSS + `#hs-thema .slinger{position:absolute;left:0;top:0;opacity:.9}
#hs-thema .jarig{position:absolute;right:14px;bottom:10px;width:min(190px,34vw);filter:drop-shadow(0 3px 6px rgba(0,0,0,.3))}
#hs-thema .jarig svg{width:100%;height:auto;overflow:visible}
#hs-thema .hs-tros{transform-box:view-box;transform-origin:112px 240px;animation:hs-tros 6s ease-in-out infinite alternate}
#hs-thema .hs-ballon{animation:hs-dobber 3.2s ease-in-out infinite alternate}
@keyframes hs-tros{from{transform:rotate(-2.5deg)}to{transform:rotate(2.5deg)}}
@keyframes hs-dobber{from{transform:translateY(0)}to{transform:translateY(-5px)}}`);
    const s = document.createElement('div');
    s.className = 'slinger';
    s.innerHTML = `<svg width="${w}" height="50" viewBox="0 0 ${w} 50" xmlns="http://www.w3.org/2000/svg"><path d="${lijn}" stroke="#bbb" stroke-width="1.5" fill="none"/>${vlag}</svg>`;
    l.appendChild(s);
    document.body.appendChild(l);
  };
  // A bunch of balloons in the bottom-right corner, one per birthday person with the name on it,
  // and a card on the strings: "Jan wordt 40!" or "Gefeliciteerd!".
  const BALLON_KLEUREN = ['#e0483e', '#5b8def', '#ffb020', '#3fa364', '#c96b9b', '#9b7ede'];
  const BALLON_PLEK = {1: [[112, 118]], 2: [[78, 112], [146, 104]], 3: [[56, 108], [112, 70], [168, 108]],
    4: [[52, 100], [112, 58], [172, 100], [112, 140]]};
  const kaartTekst = (lijst) => {
    const een = lijst.length === 1 && lijst[0].age ? lijst[0] : null;
    const voornaam = (n) => String(n).split(' ')[0];
    if (NL) return een ? `${voornaam(een.name)} wordt ${een.age}!` : 'Gefeliciteerd!';
    if (DE) return een ? `${voornaam(een.name)} wird ${een.age}!` : 'Alles Gute!';
    return een ? `${voornaam(een.name)} turns ${een.age}!` : 'Happy birthday!';
  };
  const BALLONNEN_JARIG = (lijst) => {
    const meer = lijst.length > 4 ? lijst.length - 3 : 0;
    const namen = lijst.slice(0, meer ? 3 : 4).map((p) => String(p.name).split(' ')[0]);
    if (meer) namen.push('+' + meer);
    const plek = BALLON_PLEK[namen.length], knoop = [112, 214];
    const pas = (t, max) => t.length * 8.4 > max ? ` textLength="${max}" lengthAdjust="spacingAndGlyphs"` : '';
    const ballonnen = namen.map((naam, i) => {
      const [x, y] = plek[i], k = BALLON_KLEUREN[i % BALLON_KLEUREN.length], d = donker(k, 0.55);
      return `<path d="M${x} ${y + 42} Q${(x + knoop[0]) / 2 + (i % 2 ? 8 : -8)} ${(y + knoop[1]) / 2 + 20} ${knoop[0]} ${knoop[1]}" stroke="#ddd" stroke-width="1.3" fill="none" opacity=".8"/>
        <g class="hs-ballon" style="animation-delay:${(-i * 0.9).toFixed(1)}s">
          <ellipse cx="${x}" cy="${y}" rx="35" ry="42" fill="${k}"/>
          <ellipse cx="${x - 12}" cy="${y - 16}" rx="7" ry="12" fill="#fff" opacity=".35" transform="rotate(-25 ${x - 12} ${y - 16})"/>
          <path d="M${x - 5} ${y + 46} L${x + 5} ${y + 46} L${x} ${y + 40} Z" fill="${k}"/>
          <text x="${x}" y="${y + 5}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="15"
            fill="#fff" stroke="${d}" stroke-width="3" paint-order="stroke"${pas(naam, 58)}>${esc(naam)}</text>
        </g>`;
    }).join('');
    const kaart = kaartTekst(lijst);
    return svg('0 0 224 270', 190, 229, `<g class="hs-tros">${ballonnen}
      <path d="M${knoop[0]} ${knoop[1]} L${knoop[0]} 226" stroke="#ddd" stroke-width="1.3"/>
      <g transform="rotate(-4 112 244)"><rect x="40" y="226" width="144" height="36" rx="6" fill="#fff7e0" stroke="#e8c45a" stroke-width="2"/>
        <text x="112" y="250" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="16" fill="#8a3b2b"${pas(kaart, 128)}>${esc(kaart)}</text></g></g>`);
  };
  const verjaardagNamen = (lijst) => {
    const l = document.getElementById('hs-thema');
    if (!l || huidig !== 'birthday') return;
    const mensen = (lijst || []).filter((p) => p && p.name);
    const sleutel = JSON.stringify(mensen);
    let n = l.querySelector('.jarig');
    if (!mensen.length) { if (n) n.remove(); return; }
    if (n && n.dataset.sleutel === sleutel) return;
    if (!n) { n = document.createElement('div'); n.className = 'jarig'; l.appendChild(n); }
    n.dataset.sleutel = sleutel;
    n.innerHTML = BALLONNEN_JARIG(mensen);
  };
  let feestDag = null;
  const verjaardagConfetti = () => {
    const l = document.getElementById('hs-thema');
    if (!l || rustig()) return;
    confetti(l, ['#e0483e', '#ffd34d', '#5b8def', '#7fb38f', '#ff7aa2', '#9b7ede'], 60, true);
  };
  window.__hsConfetti = verjaardagConfetti;

  // Vuurwerk op een eigen canvas: pijlen die omhoog gaan en in vonken uiteenspatten.
  const vuurwerk = (id, z = 9998) => {
    const l = laag(id, `#${id}{position:fixed;inset:0;pointer-events:none;z-index:${z}}#${id} canvas{width:100%;height:100%}`);
    const c = document.createElement('canvas');
    l.appendChild(c);
    document.body.appendChild(l);
    const ctx = c.getContext('2d');
    const maat = () => { c.width = window.innerWidth; c.height = window.innerHeight; };
    maat();
    window.addEventListener('resize', maat);
    const deeltjes = [], pijlen = [];
    let anim = null, gestopt = false;
    const kleuren = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ffffff', '#ff9100'];
    const knal = (x, y) => {
      const k = kleuren[Math.floor(Math.random() * kleuren.length)], k2 = kleuren[Math.floor(Math.random() * kleuren.length)], n = 120 + Math.floor(Math.random() * 60);
      for (let i = 0; i < n; i++) {
        const h = Math.random() * Math.PI * 2, v = rnd(2.5, 8);
        deeltjes.push({x, y, vx: Math.cos(h) * v, vy: Math.sin(h) * v, leven: rnd(70, 110), k: i % 4 === 0 ? k2 : k});
      }
    };
    const lus = () => {
      if (anim || gestopt) return;
      const stap = () => {
        // Elk beeld schoon tekenen (geen grijze waas van oude knallen); vonken krijgen een kort staartje.
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = pijlen.length - 1; i >= 0; i--) {
          const p = pijlen[i];
          p.y += p.vy; p.vy += 0.12;
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#ffd9a0';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - p.vy * 3); ctx.stroke();
          if (p.y <= p.doel || p.vy >= 0) { knal(p.x, p.y); pijlen.splice(i, 1); }
        }
        for (let i = deeltjes.length - 1; i >= 0; i--) {
          const d = deeltjes[i];
          d.x += d.vx; d.y += d.vy; d.vy += 0.05; d.vx *= 0.982; d.vy *= 0.982; d.leven--;
          const a = Math.max(0, d.leven / 110);
          ctx.strokeStyle = d.k;
          ctx.globalAlpha = a * 0.25;
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(d.x - d.vx * 4, d.y - d.vy * 4); ctx.lineTo(d.x, d.y); ctx.stroke();
          ctx.globalAlpha = a;
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(d.x - d.vx * 4, d.y - d.vy * 4); ctx.lineTo(d.x, d.y); ctx.stroke();
          if (d.leven <= 0) deeltjes.splice(i, 1);
        }
        ctx.globalAlpha = 1;
        if (pijlen.length || deeltjes.length) anim = requestAnimationFrame(stap);
        else { anim = null; ctx.clearRect(0, 0, c.width, c.height); }
      };
      anim = requestAnimationFrame(stap);
    };
    const lanceer = () => {
      if (gestopt || document.hidden) return;
      pijlen.push({x: rnd(0.15, 0.85) * c.width, y: c.height, vy: -rnd(9, 12), doel: rnd(0.15, 0.4) * c.height});
      lus();
    };
    // Scherm uit: lopende pijlen en vonken weggooien, anders knallen ze bij aanzetten allemaal tegelijk.
    const verborgen = () => {
      if (!document.hidden) return;
      pijlen.length = 0; deeltjes.length = 0;
      if (anim) { cancelAnimationFrame(anim); anim = null; }
      ctx.clearRect(0, 0, c.width, c.height);
    };
    document.addEventListener('visibilitychange', verborgen);
    const stop = () => {
      gestopt = true;
      if (anim) cancelAnimationFrame(anim);
      window.removeEventListener('resize', maat);
      document.removeEventListener('visibilitychange', verborgen);
      l.remove();
    };
    return {lanceer, stop};
  };

  // Grote getallen midden in beeld: het aftellen, en daarna de nieuwjaarswens.
  const AFTEL_CSS = `
#hs-aftel{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:10000}
#hs-aftel div{font:700 min(42vw,52vh)/1 system-ui,sans-serif;color:#fff;text-align:center;padding:0 4vw;
  text-shadow:0 0 28px rgba(255,196,80,.85),0 4px 24px rgba(0,0,0,.55)}
#hs-aftel div.groet{font-size:min(9vw,13vh);line-height:1.15}
#hs-aftel div.pop{animation:hs-pop .95s ease-out both}
#hs-aftel div.groet.pop{animation:hs-groet 6s ease-out both}
@keyframes hs-pop{0%{transform:scale(1.7);opacity:0}22%{transform:scale(1);opacity:1}80%{opacity:1}100%{transform:scale(.92);opacity:.2}}
@keyframes hs-groet{0%{transform:scale(.6);opacity:0}10%{transform:scale(1.04);opacity:1}16%{transform:scale(1)}85%{opacity:1}100%{opacity:0}}`;
  const toonGroot = (tekst, groet) => {
    let l = document.getElementById('hs-aftel');
    if (!l) { l = laag('hs-aftel', AFTEL_CSS); document.body.appendChild(l); }
    const oud = l.querySelector('div');
    if (oud && oud.textContent === tekst) return;
    if (oud) oud.remove();
    const d = document.createElement('div');
    d.textContent = tekst;
    if (groet) d.classList.add('groet');
    if (!rustig()) d.classList.add('pop');
    l.appendChild(d);
  };
  const grootWeg = () => { const l = document.getElementById('hs-aftel'); if (l) l.remove(); };
  const nieuwjaarsgroet = (jaar) => (NL ? `Gelukkig nieuwjaar ${jaar}!` : DE ? `Frohes neues Jahr ${jaar}!` : `Happy New Year ${jaar}!`);
  const aftellenAan = () => !config || config.countdown !== false;

  // Oud en Nieuw: af en toe een vuurwerkpijl. De laatste tien seconden tellen af (op de klok van
  // Home Assistant), en om precies 00:00 begint de show met een nieuwjaarswens.
  const oudNieuw = () => {
    const vw = vuurwerk('hs-thema');
    let klok = null, gestopt = false, volgendePijl = 0, gegroet = false;
    const plan = () => {
      if (gestopt) return;
      const h = haNu(), m = h.u * 60 + h.mi, nu = Date.now();
      const oudjaar = h.m === 12 && h.d === 31, nieuwjaar = h.m === 1 && h.d === 1;
      const tellen = aftellenAan();
      if (tellen && oudjaar && m === 1439 && h.s >= 50) toonGroot(String(60 - h.s));
      else if (tellen && nieuwjaar && m === 0 && h.s < 6) {
        if (!gegroet) { gegroet = true; toonGroot(nieuwjaarsgroet(h.j), true); setTimeout(grootWeg, 6500); }
      } else if (!gegroet) grootWeg();
      const show = (oudjaar && m >= 1439 && !tellen) || (nieuwjaar && m < 10);
      if (nu >= volgendePijl && !(tellen && oudjaar && m === 1439 && h.s >= 50)) {
        if (show) { vw.lanceer(); if (Math.random() < 0.6) setTimeout(vw.lanceer, 250); volgendePijl = nu + rnd(500, 1300); }
        else { if (!rustig()) vw.lanceer(); volgendePijl = nu + rnd(12000, 30000); }
      }
      // Near midnight every second, on the second; otherwise a quiet check now and then.
      const dichtbij = (oudjaar && m >= 1438) || (nieuwjaar && m === 0 && h.s < 15);
      const ms = h.t.getMilliseconds();
      klok = setTimeout(plan, dichtbij ? 1000 - ms + 30 : show ? 400 : 5000);
    };
    plan();
    opruimen = () => { gestopt = true; clearTimeout(klok); vw.stop(); grootWeg(); };
  };

  /* ---------- the play action: one effect, started by an automation ---------- */
  let sneeuwTot = 0;
  const feestVuurwerk = (n) => {
    const vw = vuurwerk('hs-feest-' + Math.random().toString(36).slice(2, 7), 9999);
    for (let i = 0; i < n; i++) setTimeout(vw.lanceer, i * rnd(250, 650));
    setTimeout(vw.stop, n * 650 + 4000);
  };
  const feestConfetti = () => {
    if (document.getElementById('hs-feest')) return;
    const css = (VOL + CONFETTI_CSS).replace(/#hs-thema/g, '#hs-feest');
    const l = laag('hs-feest', css);
    document.body.appendChild(l);
    confetti(l, ['#e0483e', '#ffd34d', '#5b8def', '#7fb38f', '#ff7aa2', '#9b7ede'], 80, true);
    setTimeout(() => l.remove(), 20000);
  };
  const aftelShow = () => {
    for (let i = 10; i >= 1; i--) setTimeout(() => toonGroot(String(i)), (10 - i) * 1000);
    setTimeout(() => { grootWeg(); if (!rustig()) feestVuurwerk(12); }, 10000);
  };
  const SPEEL_VOORBIJ = {
    waste: () => ['Afval', (laatst && laatst.waste) || (NL ? 'gft' : 'paper')],
    waste_tomorrow: () => ['Afval morgen', (laatst && laatst.waste_tomorrow) || (NL ? 'gft' : 'paper')],
    package: () => ['Pakket'],
    mail: () => ['Post'],
    vacuum: () => ['Stofzuiger', (laatst && laatst.vacuums && laatst.vacuums[0]) || 'Robot'],
    ice_cream: () => ['IJsco'],
    bedtime: () => ['Bedtijd'],
    carnival: () => ['carnival'],
  };
  const speel = (b, hier = false) => {
    // The same checks as everything else: effects on, this dashboard and screen, screen awake.
    // Trying it from the card on this screen (hier) skips the effects-on check.
    if (!b || (!laatst && !hier) || document.hidden) return;
    if (b.browsers && b.browsers.length && !b.browsers.includes(browserId())) return;
    if (rustig() && b.effect !== 'countdown') return;
    if (b.effect === 'fireworks') feestVuurwerk(10);
    else if (b.effect === 'confetti') feestConfetti();
    else if (b.effect === 'santa') voorbij('christmas', true);
    else if (b.effect === 'snow_burst') { sneeuwTot = Date.now() + 45000; sneeuwAan(); }
    else if (b.effect === 'countdown') aftelShow();
    else if (b.effect === 'pass_by' && SPEEL_VOORBIJ[b.passer_by]) { const [naam, extra] = SPEEL_VOORBIJ[b.passer_by](); voorbij(naam, true, extra); }
  };
  let geabonneerd = false;
  const abonneer = (hass) => {
    if (geabonneerd) return;
    geabonneerd = true;
    try {
      hass.connection.subscribeMessage(speel, {type: 'seasonal_effects/subscribe'}).catch(() => { geabonneerd = false; });
    } catch (e) { /* no live connection, e.g. on the test page */ }
  };

  const THEMAS = {
    'christmas': kerst, 'kings_day': koningsdag, 'sinterklaas': sinterklaas, 'new_year': oudNieuw,
    'valentine': valentijn, 'carnival': carnaval, 'easter': pasen, 'liberation_day': bevrijdingsdag, 'flemish_day': vlaamseFeestdag,
    'mothers_day': moederdag, 'fathers_day': vaderdag, 'halloween': halloween, 'st_martin': sintMaarten,
    'birthday': verjaardag
  };
  let huidig = 'none';
  const zetThema = (naam) => {
    if (naam === huidig && (naam === 'none' || document.getElementById('hs-thema'))) return;
    themaUit();
    huidig = naam;
    if (THEMAS[naam] && !(rustig() && naam !== 'new_year')) THEMAS[naam]();
  };
  window.__hsThemaTest = (naam) => zetThema(naam || 'none');

  /* ---------- in and around the house ---------- */
  const WEER = {rain: 'regen', thunder: 'onweer', leaves: 'blad'};
  let vorigeBedtijd = null;
  let laatst = null;
  const huis = (a) => {
    const r = a.schedule;
    if (themaPlan) themaPlan();
    // Waste day: the truck passes by a few times, in the colour of the waste type.
    if (a.waste) planVoorbij('afval', 'waste', r, [10, 40], () => voorbij('Afval', false, laatst && laatst.waste));
    else planStop('afval');
    // Waste tomorrow: in the evening, as a reminder to put the bin out.
    if (a.waste_tomorrow) planVoorbij('afvalmorgen', 'waste_tomorrow', r, [10, 40], () => voorbij('Afval morgen', false, laatst && laatst.waste_tomorrow));
    else planStop('afvalmorgen');

    // Package today: now and then the delivery van drives by.
    if (a.package) planVoorbij('pakket', 'package', r, [15, 60], () => voorbij('Pakket')); else planStop('pakket');

    // Mail today: now and then the cargo bike brings the post.
    if (a.mail) planVoorbij('post', 'mail', r, [20, 70], () => voorbij('Post')); else planStop('post');

    // Robot vacuums: while one is cleaning, a little robot drives around.
    if (a.vacuums && a.vacuums.length) planVoorbij('stofzuiger', 'vacuum', r, [5, 15], () => {
      const nu = (laatst && laatst.vacuums) || [];
      if (!nu.length) return true;
      return voorbij('Stofzuiger', false, nu[Math.floor(Math.random() * nu.length)]);
    }); else planStop('stofzuiger');

    // Warm: in the afternoon the ice-cream cart comes by.
    if (a.ice_cream) planVoorbij('ijsco', 'ice_cream', r, [20, 90], () => voorbij('IJsco')); else planStop('ijsco');

    // Bedtime turns on: the moon goes down once.
    const b = a.bedtime ? 'on' : 'off';
    if (vorigeBedtijd === 'off' && b === 'on') eenmalig('Bedtijd');
    vorigeBedtijd = b;

    zetWeer(WEER[a.weather] || null);
  };

  const allesUit = () => {
    sneeuwUit();
    zetThema('none');
    zetWeer(null);
    for (const k of Object.keys(planners)) planStop(k);
    voorbijLeeg();
    vorigeBedtijd = null;
    laatst = null;
  };

  /* ---------- connection with Home Assistant ---------- */
  // The integration says whether this user gets effects, and which sensor to follow.
  let config = null, configTijd = 0, configBezig = false;
  const haalConfig = async (hass) => {
    if (configBezig) return;
    configBezig = true;
    try {
      const voor = Date.now();
      config = await hass.callWS({type: 'seasonal_effects/config'});
      const na = Date.now();
      if (config && config.now) {
        const server = Date.parse(config.now);
        if (!isNaN(server)) klokVerschil = server - (voor + na) / 2;
      }
      klokZone = (config && config.time_zone) || null;
    } catch (e) {
      config = {active: false};
    } finally {
      configTijd = Date.now();
      configBezig = false;
    }
  };

  // Where to show: only on the chosen dashboards, and with Browser Mod only on the chosen screens.
  const browserId = () => {
    try {
      return (window.browser_mod && window.browser_mod.browserID) || localStorage.getItem('browser_mod-browser-id');
    } catch (e) {
      return null;
    }
  };
  const hier = () => {
    const dashboards = config.dashboards || [];
    if (dashboards.length && !dashboards.includes(location.pathname.split('/')[1] || 'lovelace')) return false;
    const browsers = config.browsers || [];
    if (browsers.length && !browsers.includes(browserId())) return false;
    return true;
  };

  // Trying a theme or weather from the card: shown on this screen only, for half a minute,
  // whatever today's theme is, and also where the effects are otherwise off.
  let voorbeeld = null;
  const VOORBEELD_JARIG = () => [{name: NL ? 'Jan' : DE ? 'Jan' : 'John', age: 40}];
  const voorbeeldAan = (deel) => {
    voorbeeld = {...(voorbeeld || {}), ...deel, tot: Date.now() + 30000};
    controleer();
  };
  const voorbeeldUit = () => {
    if (!voorbeeld) return;
    voorbeeld = null;
    zetThema('none');
    zetWeer(null);
    controleer();
  };

  const controleer = () => {
    const ha = document.querySelector('home-assistant');
    const hass = ha && ha.hass;
    if (!hass || !hass.user || !hass.connection) return;
    if (!config || Date.now() - configTijd > 5 * 60000) haalConfig(hass);
    if (voorbeeld && Date.now() > voorbeeld.tot) { voorbeeldUit(); return; }
    if (voorbeeld) {
      if ('thema' in voorbeeld) {
        zetThema(voorbeeld.thema);
        verjaardagNamen(voorbeeld.thema === 'birthday' ? VOORBEELD_JARIG() : []);
      }
      if ('weer' in voorbeeld) zetWeer(WEER[voorbeeld.weer] || null);
      return;
    }
    if (!config) return;
    const s = config.active && config.entity_id ? hass.states[config.entity_id] : null;
    if (!s || !s.attributes || !s.attributes.enabled || !hier()) {
      if (laatst) allesUit();
      return;
    }
    const a = s.attributes;
    laatst = a;
    if (a.snow || Date.now() < sneeuwTot) sneeuwAan(); else sneeuwUit();
    abonneer(hass);
    zetThema(s.state);
    kerstLampjes(a.tree_lights);
    verjaardagNamen(a.birthdays);
    // Birthday: once a day from 07:00, a burst of confetti as soon as the screen is on.
    const vandaag = new Date().toDateString();
    if (huidig === 'birthday' && feestDag !== vandaag && uur() >= 7 && !document.hidden) {
      feestDag = vandaag;
      verjaardagConfetti();
    }
    huis(a);
  };

  window.seasonalEffectsIntegration = {
    theme: (naam) => zetThema(naam || 'none'),
    passBy: (naam, extra) => voorbij(naam, true, extra),
    weather: (soort) => zetWeer(WEER[soort] || soort || null),
    confetti: () => verjaardagConfetti(),
    play: (effect, passerBy) => speel({effect, passer_by: passerBy, browsers: []}, true),
    // Half a minute of a theme or weather on this screen; stopPreview ends it.
    preview: (thema) => voorbeeldAan({thema: thema || 'none'}),
    previewWeather: (soort) => voorbeeldAan({weer: soort || null}),
    stopPreview: () => voorbeeldUit(),
  };

  // Switching to another dashboard or page: check at once.
  window.addEventListener('location-changed', () => setTimeout(controleer, 0));
  window.addEventListener('popstate', () => setTimeout(controleer, 0));

  // Check every second until Home Assistant is there, then every 2 seconds.
  let snel = 0;
  const opstart = setInterval(() => {
    controleer();
    if (laatst || ++snel > 60) clearInterval(opstart);
  }, 1000);
  // Only reads the states the browser already has (no network), so it can run often.
  setInterval(controleer, 2000);

  /* ---------- settings card: type: custom:seasonal-effects-integration-card ---------- */
  const TEKSTEN = {
    nl: {
      title: 'Seizoenseffecten', effects: 'Effecten', today: 'Vandaag', theme: 'Thema',
      automatic: 'Automatisch', holidaysSection: 'Feestdagen', weatherSection: 'Weer', passSection: 'Voorbijkomers',
      holidays: 'Feestdagthema', snow: 'Sneeuw', rain: 'Regen en onweer', leaves: 'Herfstblaadjes',
      waste: 'Vuilniswagen', waste_tomorrow: 'Vuilniswagen (morgen)', package: 'Bezorgbusje', mail: 'Postbode', vacuum: 'Robotstofzuiger', ice_cream: 'IJscokar', bedtime: 'Bedtijdmaan',
      edTitle: 'Titel', edStatus: 'Statusregel tonen', edTheme: 'Themakeuze tonen', edTry: 'Knoppen om voorbijkomers te proberen', edGroups: 'Groepen',
      snowModes: {automatic: 'Automatisch (weer)', on: 'Altijd aan', off: 'Uit'},
      tryIt: 'Laat nu op dit scherm zien', notFound: 'Seizoenseffecten is niet ingesteld.', off: 'uit',
      snowing: 'het sneeuwt', raining: 'regen', thunder: 'onweer', windy: 'blaadjes',
      seasons: {spring: 'lente', summer: 'zomer', autumn: 'herfst', winter: 'winter'},
      themes: {none: 'Geen', new_year: 'Oud en Nieuw', birthday: 'Verjaardag', sinterklaas: 'Sinterklaas', christmas: 'Kerst',
        kings_day: 'Koningsdag', easter: 'Pasen', carnival: 'Carnaval', valentine: 'Valentijnsdag', liberation_day: 'Bevrijdingsdag', flemish_day: 'Vlaamse feestdag',
        mothers_day: 'Moederdag', fathers_day: 'Vaderdag', halloween: 'Halloween', st_martin: 'Sint-Maarten'},
    },
    en: {
      title: 'Seasonal Effects', effects: 'Effects', today: 'Today', theme: 'Theme',
      automatic: 'Automatic', holidaysSection: 'Holidays', weatherSection: 'Weather', passSection: 'Passing by',
      holidays: 'Holiday theme', snow: 'Snow', rain: 'Rain and thunder', leaves: 'Autumn leaves',
      waste: 'Waste truck', waste_tomorrow: 'Waste truck (tomorrow)', package: 'Delivery van', mail: 'Mail bike', vacuum: 'Robot vacuum', ice_cream: 'Ice-cream cart', bedtime: 'Bedtime moon',
      edTitle: 'Title', edStatus: 'Show the status line', edTheme: 'Show the theme choice', edTry: 'Buttons to try passers-by', edGroups: 'Groups',
      snowModes: {automatic: 'Automatic (weather)', on: 'Always on', off: 'Off'},
      tryIt: 'Show it on this screen now', notFound: 'Seasonal Effects is not set up.', off: 'off',
      snowing: 'snowing', raining: 'rain', thunder: 'thunder', windy: 'leaves',
      seasons: {spring: 'spring', summer: 'summer', autumn: 'autumn', winter: 'winter'},
      themes: {none: 'None', new_year: "New Year's Eve", birthday: 'Birthday', sinterklaas: 'Sinterklaas', christmas: 'Christmas',
        kings_day: "King's Day", easter: 'Easter', carnival: 'Carnival', valentine: "Valentine's Day", liberation_day: 'Liberation Day', flemish_day: 'Flemish Community Day',
        mothers_day: "Mother's Day", fathers_day: "Father's Day", halloween: 'Halloween', st_martin: "St. Martin's Day"},
    },
  };
  TEKSTEN.de = {
    title: 'Saisonale Effekte', effects: 'Effekte', today: 'Heute', theme: 'Thema',
    automatic: 'Automatisch', holidaysSection: 'Feiertage', weatherSection: 'Wetter', passSection: 'Vorbeikommer',
    holidays: 'Feiertagsthema', snow: 'Schnee', rain: 'Regen und Gewitter', leaves: 'Herbstblätter',
    waste: 'Müllwagen', waste_tomorrow: 'Müllwagen (morgen)', package: 'Lieferwagen', mail: 'Briefträger', vacuum: 'Saugroboter', ice_cream: 'Eiswagen', bedtime: 'Schlafenszeit-Mond',
    edTitle: 'Titel', edStatus: 'Statuszeile anzeigen', edTheme: 'Themenwahl anzeigen', edTry: 'Knöpfe zum Ausprobieren', edGroups: 'Gruppen',
    snowModes: {automatic: 'Automatisch (Wetter)', on: 'Immer an', off: 'Aus'},
    tryIt: 'Jetzt auf diesem Bildschirm zeigen', notFound: 'Saisonale Effekte ist nicht eingerichtet.', off: 'aus',
    snowing: 'es schneit', raining: 'Regen', thunder: 'Gewitter', windy: 'Blätter',
    seasons: {spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter'},
    themes: {none: 'Keins', new_year: 'Silvester', birthday: 'Geburtstag', sinterklaas: 'Nikolaus', christmas: 'Weihnachten',
      kings_day: 'Königstag', easter: 'Ostern', carnival: 'Karneval', valentine: 'Valentinstag', liberation_day: 'Befreiungstag', flemish_day: 'Flämischer Feiertag',
      mothers_day: 'Muttertag', fathers_day: 'Vatertag', halloween: 'Halloween', st_martin: 'Sankt Martin'},
  };
  // Texts for the settings that can be changed in the card.
  const INSTELLING_TEKSTEN = {
    nl: {calendar: 'Feestdagenkalender', countries: {nl: 'Nederland', be: 'België', de: 'Duitsland', generic: 'Ander land'},
      countdown: 'Aftellen met Oud en Nieuw', themesLabel: "Thema's", carnivalLook: 'Carnavalswagen', vacuumLook: 'Uiterlijk robot', perHour: (n) => `${n}× per uur`, from: 'Van', to: 'Tot', often: 'Aantal per uur', figures: 'Feestfiguren', timesNote: 'Twee keer dezelfde tijd: de hele dag.',
      vacuumStyles: {disc: 'Rond met stofspoor', face: 'Met gezichtje', cat: 'Met kat erop', mixed: 'Wisselend'},
      carnivalStyles: {head: 'Groot knikkend hoofd', dancers: 'Dansers en confetti', band: 'Met fanfare', mixed: 'Wisselend'},
      birthdaysSection: 'Verjaardagen', addCalendar: 'Agenda toevoegen…', noCalendar: 'Nog geen verjaardagsagenda gekozen.',
      noBirthdays: 'Geen verjaardagen met een naam gevonden.', todayWord: 'vandaag', tomorrow: 'morgen',
      inDays: (n) => `over ${n} dagen`, turns: (n) => `wordt ${n}`, adminOnly: 'Alleen een beheerder kan dit wijzigen.', remove: 'Verwijderen',
      trySection: 'Uitproberen', tryNote: 'Alleen op dit scherm. Een thema of het weer blijft een halve minuut.', tryEffects: 'Effecten',
      tryThemes: "Thema's", tryWeather: 'Weer', stop: 'Stop',
      effectNames: {fireworks: 'Vuurwerk', confetti: 'Confetti', countdown: 'Aftellen', snow_burst: 'Sneeuwbui', santa: 'Kerstman'},
      weatherNames: {rain: 'Regen', thunder: 'Onweer', leaves: 'Blaadjes'}},
    en: {calendar: 'Holiday calendar', countries: {nl: 'Netherlands', be: 'Belgium', de: 'Germany', generic: 'Other country'},
      countdown: "New Year's countdown", themesLabel: 'Themes', carnivalLook: 'Carnival float', vacuumLook: 'Robot look', perHour: (n) => `${n}× per hour`, from: 'From', to: 'To', often: 'Times per hour', figures: 'Holiday figures', timesNote: 'The same time twice: all day.',
      vacuumStyles: {disc: 'Round with dust trail', face: 'With a face', cat: 'With a cat', mixed: 'Changing'},
      carnivalStyles: {head: 'Big nodding head', dancers: 'Dancers and confetti', band: 'With brass band', mixed: 'Changing'},
      birthdaysSection: 'Birthdays', addCalendar: 'Add a calendar…', noCalendar: 'No birthday calendar chosen yet.',
      noBirthdays: 'No birthdays with a name found.', todayWord: 'today', tomorrow: 'tomorrow',
      inDays: (n) => `in ${n} days`, turns: (n) => `turns ${n}`, adminOnly: 'Only an administrator can change this.', remove: 'Remove',
      trySection: 'Try it out', tryNote: 'On this screen only. A theme or the weather stays for half a minute.', tryEffects: 'Effects',
      tryThemes: 'Themes', tryWeather: 'Weather', stop: 'Stop',
      effectNames: {fireworks: 'Fireworks', confetti: 'Confetti', countdown: 'Countdown', snow_burst: 'Snow shower', santa: 'Santa'},
      weatherNames: {rain: 'Rain', thunder: 'Thunder', leaves: 'Leaves'}},
    de: {calendar: 'Feiertagskalender', countries: {nl: 'Niederlande', be: 'Belgien', de: 'Deutschland', generic: 'Anderes Land'},
      countdown: 'Silvester-Countdown', themesLabel: 'Themen', carnivalLook: 'Karnevalswagen', vacuumLook: 'Aussehen Roboter', perHour: (n) => `${n}× pro Stunde`, from: 'Von', to: 'Bis', often: 'Anzahl pro Stunde', figures: 'Feiertagsfiguren', timesNote: 'Zweimal dieselbe Zeit: den ganzen Tag.',
      vacuumStyles: {disc: 'Rund mit Staubspur', face: 'Mit Gesicht', cat: 'Mit Katze', mixed: 'Wechselnd'},
      carnivalStyles: {head: 'Großer nickender Kopf', dancers: 'Tänzer und Konfetti', band: 'Mit Blaskapelle', mixed: 'Wechselnd'},
      birthdaysSection: 'Geburtstage', addCalendar: 'Kalender hinzufügen…', noCalendar: 'Noch kein Geburtstagskalender gewählt.',
      noBirthdays: 'Keine Geburtstage mit Namen gefunden.', todayWord: 'heute', tomorrow: 'morgen',
      inDays: (n) => `in ${n} Tagen`, turns: (n) => `wird ${n}`, adminOnly: 'Nur ein Administrator kann das ändern.', remove: 'Entfernen',
      trySection: 'Ausprobieren', tryNote: 'Nur auf diesem Bildschirm. Ein Thema oder das Wetter bleibt eine halbe Minute.', tryEffects: 'Effekte',
      tryThemes: 'Themen', tryWeather: 'Wetter', stop: 'Stopp',
      effectNames: {fireworks: 'Feuerwerk', confetti: 'Konfetti', countdown: 'Countdown', snow_burst: 'Schneeschauer', santa: 'Weihnachtsmann'},
      weatherNames: {rain: 'Regen', thunder: 'Gewitter', leaves: 'Blätter'}},
  };
  for (const [taal, extra] of Object.entries(INSTELLING_TEKSTEN)) Object.assign(TEKSTEN[taal], extra);
  const ICONEN = {
    effects: 'mdi:creation', holidays: 'mdi:party-popper', snow: 'mdi:snowflake', rain: 'mdi:weather-lightning-rainy',
    leaves: 'mdi:leaf', waste: 'mdi:trash-can', waste_tomorrow: 'mdi:trash-can-clock', package: 'mdi:truck-delivery', mail: 'mdi:email-fast', vacuum: 'mdi:robot-vacuum',
    ice_cream: 'mdi:ice-cream', bedtime: 'mdi:weather-night',
  };
  // What the try button shows on this screen.
  const PROBEER = {
    waste: (a) => ['Afval', (a && a.waste) || (NL ? 'gft' : 'paper')],
    waste_tomorrow: (a) => ['Afval morgen', (a && a.waste_tomorrow) || (NL ? 'gft' : 'paper')],
    package: () => ['Pakket'],
    mail: () => ['Post'],
    vacuum: (a) => ['Stofzuiger', (a && a.vacuums && a.vacuums[0]) || 'Robot'],
    ice_cream: () => ['IJsco'],
    bedtime: () => ['Bedtijd'],
  };
  const GROEPEN = [
    ['holidaysSection', ['holidays']],
    ['weatherSection', ['snow', 'rain', 'leaves']],
    ['passSection', ['waste', 'waste_tomorrow', 'package', 'mail', 'vacuum', 'ice_cream', 'bedtime']],
  ];
  const GROEP_ID = {holidaysSection: 'holidays', weatherSection: 'weather', passSection: 'passers_by'};
  const ALLE_GROEPEN = ['holidays', 'birthdays', 'weather', 'passers_by', 'try'];
  const KAART_CSS = `
:host{display:block}
ha-card{display:block;padding:16px}
.kop{display:flex;align-items:center;gap:12px}
.kop .titel{font-size:20px;font-weight:500;flex:1}
.status{color:var(--secondary-text-color);margin:4px 0 12px}
.rij{display:flex;align-items:center;gap:12px;min-height:44px}
.rij .naam{flex:1}
.rij ha-icon{color:var(--state-icon-color,var(--paper-item-icon-color,#44739e))}
.rij.uit ha-icon{color:var(--disabled-text-color,#999)}
.groep{margin-top:8px;padding-top:8px;border-top:1px solid var(--divider-color,rgba(127,127,127,.25))}
.groep h3{margin:4px 0;font-size:13px;font-weight:500;text-transform:uppercase;letter-spacing:.06em;color:var(--secondary-text-color)}
.uitgeschakeld .groep{opacity:.45}
select{font:inherit;color:var(--primary-text-color);background:var(--card-background-color,#fff);border:1px solid var(--divider-color,#ccc);border-radius:6px;padding:6px 8px;max-width:60%}
button.probeer{border:none;background:none;cursor:pointer;color:var(--primary-color);padding:6px;border-radius:50%;line-height:0}
button.probeer:hover{background:var(--secondary-background-color,rgba(127,127,127,.15))}
.melding{color:var(--secondary-text-color)}
.chips{display:flex;flex-wrap:wrap;gap:6px;padding:2px 0 10px 36px}
.chip{border:1px solid var(--divider-color,#ccc);border-radius:16px;padding:4px 10px;background:none;color:var(--primary-text-color);font:inherit;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;gap:4px}
.chip.aan{background:var(--primary-color);color:var(--text-primary-color,#fff);border-color:var(--primary-color)}
.chip[disabled]{cursor:default}
.chip .weg{border:none;background:none;color:inherit;cursor:pointer;padding:0 0 0 2px;font-size:15px;line-height:1}
.jarigen{padding:0 0 6px 36px;font-size:14px}
.jarigen div{display:flex;justify-content:space-between;gap:8px;padding:3px 0}
.jarigen .wanneer,.uitleg{color:var(--secondary-text-color)}
.uitleg{font-size:12px;padding:0 0 6px 36px}
.tijden{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:0 0 8px 36px;font-size:13px;color:var(--secondary-text-color)}
.tijden select{max-width:none;padding:4px 6px}`;

  class SeasonalEffectsCard extends HTMLElement {
    static getStubConfig() { return {}; }
    static getConfigElement() { return document.createElement('seasonal-effects-integration-card-editor'); }
    setConfig(config) {
      this._config = config || {};
      this._gebouwd = false;
      this._toon();
    }
    getCardSize() { return 7; }
    getGridOptions() { return {columns: 6, min_columns: 4}; }

    set hass(hass) {
      this._hass = hass;
      if (!this._info && !this._laden) this._haalInfo();
      this._toon();
    }

    async _haalInfo() {
      this._laden = true;
      try {
        this._info = await this._hass.callWS({type: 'seasonal_effects/config'});
      } catch (e) {
        this._info = {entities: null};
      }
      this._laden = false;
      this._gebouwd = false;
      this._toon();
    }

    _t() {
      const taal = String((this._hass && (this._hass.locale && this._hass.locale.language || this._hass.language)) || 'en');
      return TEKSTEN[taal.startsWith('nl') ? 'nl' : taal.startsWith('de') ? 'de' : 'en'];
    }

    _schakelaar(sleutel) {
      const ha = !!customElements.get('ha-switch');
      const s = document.createElement(ha ? 'ha-switch' : 'input');
      if (!ha) s.type = 'checkbox';
      if (sleutel.startsWith('__')) return s;
      s.dataset.sleutel = sleutel;
      s.addEventListener('change', () => {
        const id = this._info.entities[sleutel];
        if (id) this._hass.callService('switch', s.checked ? 'turn_on' : 'turn_off', {entity_id: id});
      });
      return s;
    }

    // A drop-down for a select entity, e.g. snow: automatic, on or off.
    _keuze(entityId, label) {
      const sel = document.createElement('select');
      sel.dataset.keuze = entityId;
      const st = this._hass.states[entityId];
      for (const o of (st && st.attributes.options) || []) {
        const opt = document.createElement('option');
        opt.value = o;
        opt.textContent = label(o);
        sel.appendChild(opt);
      }
      sel.addEventListener('change', () => {
        this._hass.callService('select', 'select_option', {entity_id: entityId, option: sel.value});
      });
      return sel;
    }

    // Change options (admins only); the integration reloads, then the card reads them again.
    _wijzig(changes) {
      if (!this._info.admin) return;
      this._hass.callWS({type: 'seasonal_effects/set_options', ...changes})
        .catch((err) => console.warn('Seasonal Effects:', err))
        .finally(() => setTimeout(() => this._haalInfo(), 700));
    }

    _rij(icoon, naam, rechts) {
      const r = document.createElement('div');
      r.className = 'rij';
      r.innerHTML = `<ha-icon icon="${icoon}"></ha-icon><div class="naam">${naam}</div>`;
      if (rechts) r.appendChild(rechts);
      return r;
    }

    _lijst(waarde, opties, label, opWijzig) {
      const sel = document.createElement('select');
      for (const o of opties) {
        const opt = document.createElement('option');
        opt.value = o;
        opt.textContent = label(o);
        sel.appendChild(opt);
      }
      sel.value = waarde;
      sel.disabled = !this._info.admin;
      sel.addEventListener('change', () => opWijzig(sel.value));
      return sel;
    }

    // Under a passer-by: between which times it comes, and how often per hour.
    _tijdenRij(k, t, nu) {
      const r = document.createElement('div');
      r.className = 'tijden';
      const kies = (veld, opties, label, naam) => {
        const sel = this._lijst(String(nu[veld]), opties, label,
          (v) => this._wijzig({schedule: {[k]: {[veld]: veld === 'per_hour' ? Number(v) : v}}}));
        sel.setAttribute('aria-label', t[k] ? `${t[k]}: ${naam}` : naam);
        sel.title = naam;
        return sel;
      };
      // Every half hour, plus the chosen value when it was set to something else under Configure.
      const metKeuze = (lijst, v) => (lijst.includes(v) ? lijst : [...lijst, v].sort((a, b) => parseFloat(a.replace(':', '.')) - parseFloat(b.replace(':', '.'))));
      const halfUren = Array.from({length: 48}, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
      const aantallen = ['1', '2', '3', '4', '5', '6', '8', '10', '12', '15', '20', '25', '30'];
      if (k === 'holiday') {
        r.append(kies('per_hour', metKeuze(['0', ...aantallen], String(nu.per_hour)), (o) => (o === '0' ? t.automatic : t.perHour(o)), t.figures));
        return r.firstChild;
      }
      r.append(
        kies('from', metKeuze(halfUren, nu.from), (o) => o, t.from), '–',
        kies('to', metKeuze(halfUren, nu.to), (o) => o, t.to),
        kies('per_hour', metKeuze(aantallen, String(nu.per_hour)), t.perHour, t.often));
      return r;
    }

    _feestdagRijen(g, t, inst) {
      g.appendChild(this._rij('mdi:earth', t.calendar,
        this._lijst(inst.country, inst.countries, (o) => t.countries[o] || o, (v) => this._wijzig({country: v}))));
      const sw = this._schakelaar('__countdown');
      sw.checked = !!inst.countdown;
      sw.disabled = !this._info.admin;
      sw.addEventListener('change', () => this._wijzig({countdown: sw.checked}));
      g.appendChild(this._rij('mdi:timer-sand', t.countdown, sw));
      g.appendChild(this._rij('mdi:format-list-checks', t.themesLabel));
      const chips = document.createElement('div');
      chips.className = 'chips';
      for (const thema of inst.available_themes) {
        const c = document.createElement('button');
        c.className = 'chip' + (inst.themes.includes(thema) ? ' aan' : '');
        c.textContent = t.themes[thema] || thema;
        c.disabled = !this._info.admin;
        c.setAttribute('aria-pressed', String(inst.themes.includes(thema)));
        c.addEventListener('click', () => {
          const nieuw = inst.themes.includes(thema) ? inst.themes.filter((x) => x !== thema) : [...inst.themes, thema];
          this._wijzig({themes: inst.available_themes.filter((x) => nieuw.includes(x))});
        });
        chips.appendChild(c);
      }
      g.appendChild(chips);
      if (inst.schedule && inst.schedule.holiday) g.appendChild(this._rij('mdi:repeat', t.figures, this._tijdenRij('holiday', t, inst.schedule.holiday)));
      if (inst.available_themes.includes('carnival')) g.appendChild(this._rij('mdi:drama-masks', t.carnivalLook,
        this._lijst(inst.carnival_style, inst.carnival_styles, (o) => t.carnivalStyles[o] || o, (v) => this._wijzig({carnival_style: v}))));
    }

    _verjaardagGroep(t) {
      const inst = this._info.settings;
      const g = document.createElement('div');
      g.className = 'groep';
      g.innerHTML = `<h3>${t.birthdaysSection}</h3>`;
      const gekozen = inst.birthday_calendars || [];
      const naamVan = (id) => {
        const st = this._hass.states[id];
        return (st && st.attributes.friendly_name) || id;
      };
      const chips = document.createElement('div');
      chips.className = 'chips';
      chips.style.paddingLeft = '0';
      for (const id of gekozen) {
        const c = document.createElement('span');
        c.className = 'chip aan';
        c.innerHTML = '<ha-icon icon="mdi:calendar-heart" style="--mdc-icon-size:16px"></ha-icon>';
        c.appendChild(document.createTextNode(naamVan(id)));
        if (this._info.admin) {
          const weg = document.createElement('button');
          weg.className = 'weg';
          weg.textContent = '×';
          weg.title = t.remove;
          weg.setAttribute('aria-label', `${t.remove}: ${naamVan(id)}`);
          weg.addEventListener('click', () => this._wijzig({birthday_calendars: gekozen.filter((x) => x !== id)}));
          c.appendChild(weg);
        }
        chips.appendChild(c);
      }
      if (this._info.admin) {
        const vrij = Object.keys(this._hass.states).filter((id) => id.startsWith('calendar.') && !gekozen.includes(id)).sort();
        if (vrij.length) {
          const sel = document.createElement('select');
          sel.innerHTML = `<option value="">${t.addCalendar}</option>`;
          for (const id of vrij) {
            const o = document.createElement('option');
            o.value = id;
            o.textContent = naamVan(id);
            sel.appendChild(o);
          }
          sel.addEventListener('change', () => { if (sel.value) this._wijzig({birthday_calendars: [...gekozen, sel.value]}); });
          chips.appendChild(sel);
        }
      }
      g.appendChild(chips);
      if (!gekozen.length) {
        const u = document.createElement('div');
        u.className = 'uitleg';
        u.style.paddingLeft = '0';
        u.textContent = t.noCalendar;
        g.appendChild(u);
      }
      // The coming birthdays, filled in by _toon from the next-birthday sensor.
      this._jarigen = document.createElement('div');
      this._jarigen.className = 'jarigen';
      this._jarigen.style.paddingLeft = '0';
      this._jarigenSleutel = null;
      if (gekozen.length) g.appendChild(this._jarigen);
      return g;
    }

    // Try things on this screen: effects once, a theme or the weather for half a minute.
    _probeerGroep(t) {
      const g = document.createElement('div');
      g.className = 'groep';
      g.innerHTML = `<h3>${t.trySection}</h3>`;
      const uitleg = document.createElement('div');
      uitleg.className = 'uitleg';
      uitleg.style.paddingLeft = '0';
      uitleg.textContent = t.tryNote;
      g.appendChild(uitleg);
      const se = () => window.seasonalEffectsIntegration;
      const rij = (icoon, naam, knoppen) => {
        g.appendChild(this._rij(icoon, naam));
        const chips = document.createElement('div');
        chips.className = 'chips';
        for (const [label, actie, groep] of knoppen) {
          const c = document.createElement('button');
          c.className = 'chip';
          c.textContent = label;
          if (groep) c.dataset.voorbeeld = groep;
          c.addEventListener('click', () => {
            actie();
            // Mark the theme or weather that is being shown, until the half minute is over.
            if (!groep) return;
            for (const x of this.shadowRoot.querySelectorAll(`[data-voorbeeld="${groep}"]`)) x.classList.remove('aan');
            if (label !== t.stop) c.classList.add('aan');
            clearTimeout(this['_klok' + groep]);
            this['_klok' + groep] = setTimeout(() => c.classList.remove('aan'), 30000);
          });
          chips.appendChild(c);
        }
        g.appendChild(chips);
      };
      rij('mdi:creation', t.tryEffects, ['fireworks', 'confetti', 'countdown', 'snow_burst', 'santa']
        .map((k) => [t.effectNames[k], () => se().play(k)]));
      const inst = this._info.settings;
      const mode = this._info.entities.theme_mode && this._hass.states[this._info.entities.theme_mode];
      const themas = (inst && inst.available_themes) ||
        ((mode && mode.attributes.options) || []).filter((o) => o !== 'automatic' && o !== 'none');
      rij('mdi:calendar-star', t.tryThemes, [
        ...themas.map((k) => [t.themes[k] || k, () => se().preview(k), 'thema']),
        [t.stop, () => se().stopPreview(), 'thema']]);
      rij('mdi:weather-pouring', t.tryWeather, [
        ...['rain', 'thunder', 'leaves'].map((k) => [t.weatherNames[k], () => se().previewWeather(k), 'weer']),
        [t.stop, () => se().stopPreview(), 'weer']]);
      return g;
    }

    _toonJarigen(t) {
      const e = this._info.entities;
      if (!this._jarigen || !e.next_birthday) return;
      const st = this._hass.states[e.next_birthday];
      const lijst = ((st && st.attributes.upcoming) || []).slice(0, 6);
      const sleutel = JSON.stringify(lijst);
      if (sleutel === this._jarigenSleutel) return;
      this._jarigenSleutel = sleutel;
      this._jarigen.innerHTML = '';
      if (!lijst.length) { this._jarigen.textContent = t.noBirthdays; return; }
      const taal = (this._hass.locale && this._hass.locale.language) || this._hass.language || 'en';
      for (const b of lijst) {
        const [j, m, d] = String(b.date).split('-').map(Number);
        const datum = new Date(j, m - 1, d).toLocaleDateString(taal, {day: 'numeric', month: 'short'});
        const wanneer = b.days === 0 ? t.todayWord : b.days === 1 ? t.tomorrow : t.inDays(b.days);
        const r = document.createElement('div');
        const naam = document.createElement('span');
        naam.textContent = b.name + (b.age ? ` · ${t.turns(b.age)}` : '');
        const w = document.createElement('span');
        w.className = 'wanneer';
        w.textContent = `${datum} · ${wanneer}`;
        r.append(naam, w);
        this._jarigen.appendChild(r);
      }
    }

    _bouw() {
      const t = this._t();
      if (!this.shadowRoot) this.attachShadow({mode: 'open'});
      const root = this.shadowRoot;
      root.innerHTML = '';
      const style = document.createElement('style');
      style.textContent = KAART_CSS;
      const kaart = document.createElement('ha-card');
      root.append(style, kaart);
      const e = this._info && this._info.entities;
      if (!e || !e.theme) {
        kaart.innerHTML = `<div class="melding">${t.notFound}</div>`;
        this._gebouwd = true;
        return;
      }
      const conf = this._info.configured || {};

      const kop = document.createElement('div');
      kop.className = 'kop';
      kop.innerHTML = `<ha-icon icon="${ICONEN.effects}"></ha-icon><div class="titel">${esc(this._config.title || t.title)}</div>`;
      kop.appendChild(this._schakelaar('effects'));
      const status = document.createElement('div');
      status.className = 'status';
      if (this._config.show_status === false) status.hidden = true;
      const inhoud = document.createElement('div');
      inhoud.className = 'inhoud';
      kaart.append(kop, status, inhoud);

      // Theme: automatic, or a fixed one.
      const rij = document.createElement('div');
      rij.className = 'rij';
      rij.innerHTML = `<ha-icon icon="mdi:calendar-star"></ha-icon><div class="naam">${t.theme}</div>`;
      if (this._config.show_theme === false) rij.hidden = true;
      if (e.theme_mode) rij.appendChild(this._keuze(e.theme_mode, (o) => o === 'automatic' ? t.automatic : (t.themes[o] || o)));
      inhoud.appendChild(rij);

      const groepen = Array.isArray(this._config.groups) ? this._config.groups : null;
      const inst = this._info.settings;
      for (const [kopje, sleutels] of GROEPEN) {
        // Birthdays come right before the weather, also when the weather group is hidden.
        if (kopje === 'weatherSection' && inst && (!groepen || groepen.includes('birthdays'))) inhoud.appendChild(this._verjaardagGroep(t));
        if (groepen && !groepen.includes(GROEP_ID[kopje])) continue;
        // Snow is a choice (automatic / on / off) rather than a switch.
        const ent = (k) => (k === 'snow' ? e.snow_mode : e[k]);
        const zichtbaar = sleutels.filter((k) => conf[k] !== false && ent(k));
        if (!zichtbaar.length) continue;
        const g = document.createElement('div');
        g.className = 'groep';
        g.innerHTML = `<h3>${t[kopje]}</h3>`;
        for (const k of zichtbaar) {
          const r = document.createElement('div');
          r.className = 'rij';
          r.innerHTML = `<ha-icon icon="${ICONEN[k]}"></ha-icon><div class="naam">${t[k]}</div>`;
          if (PROBEER[k] && this._config.show_try !== false) {
            const b = document.createElement('button');
            b.className = 'probeer';
            b.title = t.tryIt;
            b.setAttribute('aria-label', `${t.tryIt}: ${t[k]}`);
            b.innerHTML = '<ha-icon icon="mdi:play-circle-outline"></ha-icon>';
            b.addEventListener('click', () => {
              const s = this._hass.states[e.theme];
              window.seasonalEffectsIntegration.passBy(...PROBEER[k](s && s.attributes));
            });
            r.appendChild(b);
          }
          if (k === 'snow') {
            r.dataset.keuzeRij = e.snow_mode;
            r.appendChild(this._keuze(e.snow_mode, (o) => t.snowModes[o] || o));
          } else {
            r.dataset.sleutel = k;
            r.appendChild(this._schakelaar(k));
          }
          g.appendChild(r);
          if (inst && inst.schedule && inst.schedule[k]) g.appendChild(this._tijdenRij(k, t, inst.schedule[k]));
          if (k === 'vacuum' && inst) g.appendChild(this._rij('mdi:palette-outline', t.vacuumLook,
            this._lijst(inst.vacuum_style, inst.vacuum_styles, (o) => t.vacuumStyles[o] || o, (v) => this._wijzig({vacuum_style: v}))));
        }
        if (g.querySelector('.tijden')) {
          const u = document.createElement('div');
          u.className = 'uitleg';
          u.style.paddingLeft = '0';
          u.textContent = t.timesNote;
          g.appendChild(u);
        }
        if (kopje === 'holidaysSection' && inst) this._feestdagRijen(g, t, inst);
        inhoud.appendChild(g);
      }
      if (!groepen || groepen.includes('try')) inhoud.appendChild(this._probeerGroep(t));
      if (inst && !this._info.admin) {
        const u = document.createElement('div');
        u.className = 'uitleg';
        u.style.paddingLeft = '0';
        u.textContent = t.adminOnly;
        inhoud.appendChild(u);
      }
      this._status = status;
      this._gebouwd = true;
    }

    _toon() {
      if (!this._hass || !this._info) return;
      if (!this._gebouwd) this._bouw();
      const e = this._info.entities;
      if (!e || !e.theme) return;
      const t = this._t();
      const root = this.shadowRoot;
      const aan = (id) => !!id && !!this._hass.states[id] && this._hass.states[id].state === 'on';
      for (const s of root.querySelectorAll('[data-sleutel]')) {
        if (s.tagName === 'DIV') { s.classList.toggle('uit', !aan(e[s.dataset.sleutel])); continue; }
        const v = aan(e[s.dataset.sleutel]);
        if (s.checked !== v) s.checked = v;
      }
      root.querySelector('ha-card').classList.toggle('uitgeschakeld', !aan(e.effects));
      for (const sel of root.querySelectorAll('select[data-keuze]')) {
        const st = this._hass.states[sel.dataset.keuze];
        if (st && sel.value !== st.state && root.activeElement !== sel) sel.value = st.state;
      }
      // The snow row is greyed out when it is set to off.
      for (const r of root.querySelectorAll('[data-keuze-rij]')) {
        const st = this._hass.states[r.dataset.keuzeRij];
        r.classList.toggle('uit', !!st && st.state === 'off');
      }

      this._toonJarigen(t);
      // Status line: today's theme, the season and the weather effect.
      const s = this._hass.states[e.theme];
      if (!s) return;
      const a = s.attributes || {};
      const delen = [`${t.today}: ${t.themes[a.automatic_theme] || t.themes[s.state] || s.state}`];
      if (a.season) delen.push(t.seasons[a.season] || a.season);
      if (a.snow) delen.push(t.snowing);
      if (a.weather === 'rain') delen.push(t.raining);
      if (a.weather === 'thunder') delen.push(t.thunder);
      if (a.weather === 'leaves') delen.push(t.windy);
      if (!aan(e.effects)) delen.push(`${t.effects} ${t.off}`);
      this._status.textContent = delen.join(' · ');
    }
  }
  /* Visual editor for the card. */
  class SeasonalEffectsCardEditor extends HTMLElement {
    setConfig(config) {
      this._config = {...(config || {})};
      this._toon();
    }

    set hass(hass) {
      this._hass = hass;
      this._toon();
    }

    _t() {
      const taal = String((this._hass && (this._hass.locale && this._hass.locale.language || this._hass.language)) || 'en');
      return TEKSTEN[taal.startsWith('nl') ? 'nl' : taal.startsWith('de') ? 'de' : 'en'];
    }

    _schema() {
      const t = this._t();
      return [
        {name: 'title', selector: {text: {}}},
        {name: 'show_status', default: true, selector: {boolean: {}}},
        {name: 'show_theme', default: true, selector: {boolean: {}}},
        {name: 'show_try', default: true, selector: {boolean: {}}},
        {name: 'groups', selector: {select: {multiple: true, mode: 'list', options: [
          {value: 'holidays', label: t.holidaysSection},
          {value: 'birthdays', label: t.birthdaysSection},
          {value: 'weather', label: t.weatherSection},
          {value: 'passers_by', label: t.passSection},
          {value: 'try', label: t.trySection},
        ]}}},
      ];
    }

    _toon() {
      if (!this._hass || !this._config) return;
      const t = this._t();
      if (!this._form) {
        this._form = document.createElement('ha-form');
        this._form.computeLabel = (s) => ({title: t.edTitle, show_status: t.edStatus, show_theme: t.edTheme,
          show_try: t.edTry, groups: t.edGroups})[s.name] || s.name;
        this._form.addEventListener('value-changed', (ev) => {
          const config = {...ev.detail.value};
          // Leave defaults out, so the YAML stays short.
          for (const k of ['show_status', 'show_theme', 'show_try']) if (config[k] !== false) delete config[k];
          if (!config.title) delete config.title;
          if (Array.isArray(config.groups) && config.groups.length === ALLE_GROEPEN.length) delete config.groups;
          this._config = config;
          this.dispatchEvent(new CustomEvent('config-changed', {detail: {config}, bubbles: true, composed: true}));
        });
        this.appendChild(this._form);
      }
      this._form.hass = this._hass;
      this._form.schema = this._schema();
      this._form.data = {groups: [...ALLE_GROEPEN], ...this._config};
    }
  }

  if (!customElements.get('seasonal-effects-integration-card')) {
    customElements.define('seasonal-effects-integration-card', SeasonalEffectsCard);
    customElements.define('seasonal-effects-integration-card-editor', SeasonalEffectsCardEditor);
    window.customCards = window.customCards || [];
    window.customCards.push({
      type: 'seasonal-effects-integration-card',
      name: NL ? 'Seizoenseffecten' : DE ? 'Saisonale Effekte' : 'Seasonal Effects',
      description: NL ? 'Zet de seizoenseffecten aan en uit.' : DE ? 'Schalte die saisonalen Effekte ein und aus.' : 'Turn the seasonal effects on and off.',
      preview: true,
    });
  }
})();
