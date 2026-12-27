import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

// Original miniature for the campus header. A paper boat, the Dalian coastline
// and a distant crossing. Both themes use the same drawing and paper folds.
const out = 'apps/mobile/assets';
mkdirSync(out, { recursive: true });
for (const night of [false, true]) {
  const shade = (day, dark) => (night ? dark : day);
  const hills = shade('#CADFF2', '#263D57');
  const cape = shade('#9AC4E7', '#345878');
  const sky = shade('#DDEFFF', '#152E4C');
  const sea = shade('#8DC9EC', '#37668F');
  const haze = shade('#E4F3FC', '#182E47');
  const surf = shade('#FFFFFF', '#77B1DE');
  const bridge = shade('#82A8CE', '#6991B3');
  const bird = shade('#4477A7', '#8ABBE3');
  const reflection = shade('#308CCE', '#69A8E0');
  const svg = `<svg width="760" height="424" viewBox="0 0 380 212" xmlns="http://www.w3.org/2000/svg">
   <defs>
    <linearGradient id="open" x2="0" y2="1"><stop stop-color="${sky}" stop-opacity="0"/><stop offset=".68" stop-color="${sky}"/><stop offset="1" stop-color="${haze}"/></linearGradient>
    <linearGradient id="water" x1=".55" y1="0" x2=".48" y2="1"><stop stop-color="${sea}"/><stop offset=".72" stop-color="${haze}"/><stop offset="1" stop-color="${haze}" stop-opacity="0"/></linearGradient>
    <linearGradient id="edge"><stop stop-color="white" stop-opacity="0"/><stop offset=".22" stop-color="white"/><stop offset=".87" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    <linearGradient id="hull" x2=".9" y2=".25"><stop stop-color="#0964C7"/><stop offset="1" stop-color="#34A0ED"/></linearGradient>
    <linearGradient id="fold" x2="0" y2="1"><stop stop-color="#FDFFFF"/><stop offset="1" stop-color="#B4DCFF"/></linearGradient>
    <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#FFBD61"/><stop offset="1" stop-color="#FFDE97"/></linearGradient>
    <mask id="clip"><rect width="380" height="212" fill="url(#edge)"/></mask>
   </defs>
   <g mask="url(#clip)">
    <path fill="url(#open)" d="M16 143Q41 35 174 10C300-2 357 55 380 123V149H16Z"/>
    <circle cx="248" cy="67" r="32" fill="url(#sun)"/>
    <g fill="${shade('#FFFFFF', '#B0C5DA')}" opacity=".79">
     <path d="M58 77Q61 72 75 71Q84 51 104 63Q117 62 120 72H138Q149 73 150 77Z"/>
     <path d="M244 81h23q14-17 30-4q13-2 17 5z"/>
    </g>
    <path d="M0 126Q54 91 100 108T188 105Q215 91 252 105L283 115Q312 80 358 95L390 104V153H0Z" fill="${hills}"/>
    <path d="M0 107Q32 100 58 114Q79 112 101 121L139 130Q167 124 194 132L267 126Q305 101 337 108Q350 95 388 101V146H0Z" fill="${cape}"/>
    <g stroke="${bridge}" fill="none" stroke-linecap="round">
     <path d="M20 131Q143 117 362 115" stroke-width="3"/>
     <path d="M70 140v-14m18 14v-15m44 14v-16m139 16v-22m44 21v-22m18 22v-22" stroke-width="2.5"/>
     <path d="M103 141l4-57 4 57M291 141l4-70 4 70" stroke-width="3.4"/>
     <path d="M12 124Q77 120 107 86C149 129 254 125 295 74Q326 110 376 114" stroke-width="1.8"/>
     <path stroke-width="1.25" d="M54 116v11m14-16v15m14-21v20m12-29v29m25-29v27m14-19v18m14-13v13m14-10v9m14-7v8m14-7v7m14-7v6m14-7v6m14-9v9m14-13v13m14-18v17m14-25v24m11-32v32m23-32v31m12-21v21m13-15v14m15-10v10"/>
    </g>
    <path fill="url(#water)" d="M0 132Q168 128 380 132V211H0Z"/>
    <g fill="none" stroke="${surf}" stroke-width="2.6" stroke-linecap="round" opacity=".89">
      <path d="M11 149h77m202-9h36M83 138h52m129 18h35M56 163h65m140 13h95M73 187h53m93-1h19m62-22h13"/>
    </g>
    <g fill="none" stroke="${bird}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
     <path d="M141 54q12-2 20 8q6-13 21-16"/>
     <path d="M181 28q8-1 13 5q4-8 13-9" stroke-width="2.8"/>
     <path d="M79 36q7 0 12 5q3-7 11-9" stroke-width="2.3"/>
    </g>
    <path d="M123 167Q154 166 183 168Q231 164 280 166Q235 174 211 174L201 178H165L177 173Z" fill="${reflection}" opacity=".42"/>
    <g transform="rotate(-5 193 146)">
     <path d="M116 113L192 137L276 111L225 163H158Z" fill="url(#hull)"/>
     <path d="M116 113L194 137L158 163Z" fill="#0B5FB8"/>
     <path d="M158 163L196 79L224 163Z" fill="url(#fold)"/>
     <path d="M196 79L224 163L194 139Z" fill="#8EC3F8"/>
     <path d="M116 113L225 163H158Z" fill="#267FDA"/>
     <path d="M276 111L158 163H225Z" fill="url(#hull)"/>
     <path d="M125 119L188 148M271 115L199 146" fill="none" stroke="#8ACFFD" stroke-width="2.3" stroke-linecap="round"/>
    </g>
    <path d="M130 178h61m-17 7h35m13-7h17" stroke="${surf}" stroke-width="2.5" stroke-linecap="round" opacity=".88"/>
   </g></svg>`;
  await sharp(Buffer.from(svg))
    .png()
    .toFile(out + '/bay-' + (night ? 'dark' : 'light') + '.png');
}
