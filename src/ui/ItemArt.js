// 9.0 收藏实物图鉴：15 件旅途纪念品 + 16 件纪念商店收藏的原创 SVG 实物图标。
// 每件收藏都有自己「长的样子」——纪念堂、纪念商店与实物详情弹窗共用同一份矢量图；
// 尚未获得时外层用 CSS 渲染成剪影，点开详情还能看到大图与线索。

const OUT = '#2b1a0e';

function star(cx, cy, r, fill, stroke = 'none', sw = 0) {
  const pts = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.46;
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"${stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : ''}/>`;
}

function heart(cx, cy, s, fill, stroke = 'none', sw = 0) {
  const p = `M0 ${1.9 * s} C${-2.6 * s} ${-0.2 * s} ${-1.7 * s} ${-2.2 * s} 0 ${-0.8 * s} C${1.7 * s} ${-2.2 * s} ${2.6 * s} ${-0.2 * s} 0 ${1.9 * s} Z`;
  return `<path d="${p}" transform="translate(${cx} ${cy})" fill="${fill}"${stroke !== 'none' ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"` : ''}/>`;
}

function snowflake(cx, cy, r, color, w = 2) {
  const lines = [];
  for (let i = 0; i < 3; i += 1) {
    const a = (i * Math.PI) / 3;
    const dx = Math.cos(a) * r;
    const dy = Math.sin(a) * r;
    lines.push(`<line x1="${(cx - dx).toFixed(1)}" y1="${(cy - dy).toFixed(1)}" x2="${(cx + dx).toFixed(1)}" y2="${(cy + dy).toFixed(1)}"/>`);
  }
  return `<g stroke="${color}" stroke-width="${w}" stroke-linecap="round">${lines.join('')}</g>`;
}

const ART = {
  // ================================================================ 旅途纪念品（15 件）
  forest_memento_1: `
    <ellipse cx="32" cy="35" rx="20" ry="23" fill="#ffb347" stroke="${OUT}" stroke-width="2.4"/>
    <ellipse cx="32" cy="35" rx="15" ry="18" fill="#ffd98a"/>
    <path d="M23 43c-2-9 1-19 9-22 4 6 3 15 0 19-3 3-6 4-9 3z" fill="#5fbf55"/>
    <path d="M31 44c0-7 2-12 6-15 3 5 2 11-1 14-2 1-3 1-5 1z" fill="#3fa34a"/>
    <circle cx="27" cy="32" r="2.6" fill="#a4ea8a"/>
    <ellipse cx="23" cy="24" rx="3" ry="5.5" fill="#fff6d6" opacity=".75" transform="rotate(-24 23 24)"/>
    <circle cx="43" cy="46" r="2" fill="#ffe9b0" opacity=".75"/>`,

  forest_memento_2: `
    <g transform="rotate(-8 32 32)">
      <rect x="9" y="15" width="46" height="34" rx="3" fill="#fff4d6" stroke="${OUT}" stroke-width="2.4"/>
      <rect x="13" y="19" width="27" height="26" rx="2" fill="#bfe8ff"/>
      <circle cx="33" cy="25" r="4.2" fill="#ffd166"/>
      <path d="M13 40l7-10 5 6 4-5 11 9v5H13z" fill="#5fbf55"/>
      <path d="M22 38l3-5 3 5v4h-6z" fill="#2f8f4a"/>
      <rect x="44" y="19" width="8" height="9" rx="1" fill="#ff9a9a" stroke="${OUT}" stroke-width="1.4"/>
      <line x1="43" y1="34" x2="52" y2="34" stroke="#c9a36b" stroke-width="2" stroke-linecap="round"/>
      <line x1="43" y1="39" x2="50" y2="39" stroke="#c9a36b" stroke-width="2" stroke-linecap="round"/>
      <line x1="43" y1="44" x2="51" y2="44" stroke="#c9a36b" stroke-width="2" stroke-linecap="round"/>
    </g>`,

  forest_memento_3: `
    <path d="M32 7l19 7v15c0 12-8 21-19 26-11-5-19-14-19-26V14z" fill="#8fbf7a" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 13l13 5v11c0 9-6 16-13 20-7-4-13-11-13-20V18z" fill="#d6efbf"/>
    <circle cx="32" cy="20" r="2.4" fill="#ffd166"/>
    <path d="M27 23l6 8-3 1 5 9" fill="none" stroke="#5a4632" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M33 41c0-6 4-9 9-8-1 5-4 8-9 8z" fill="#4fa64a"/>
    <path d="M32 41c0-5-3-7-7-6 1 4 3 6 7 6z" fill="#7bd66b"/>`,

  ice_memento_1: `
    <path d="M21 7h22v46l-11-7.5L21 53z" fill="#5fc8f0" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M25 12h14v28H25z" fill="#e6fbff"/>
    ${snowflake(32, 25, 5.2, '#3a9fd6', 2)}
    <circle cx="32" cy="25" r="2" fill="#ffd166"/>
    <path d="M21 40l11 6 11-6v7l-11 6-11-6z" fill="#3aa7d8"/>`,

  ice_memento_2: `
    <path d="M32 6l15 16-6 31H23l-6-31z" fill="#9be6ff" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 6l4 17-3 30h-7l-2-30z" fill="#d9fbff"/>
    <path d="M32 6l15 16H36z" fill="#f0fdff"/>
    <path d="M21 22h-4l6 31h3z" fill="#6cc4e8"/>
    <path d="M43 22h4l-6 31h-3z" fill="#6cc4e8"/>
    <circle cx="37" cy="33" r="2.4" fill="#ffffff" opacity=".9"/>
    <path d="M29 44l4-6 3 5" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>`,

  ice_memento_3: `
    <path d="M47 7C30 10 15 26 12 51c17-2 33-17 38-37-5 6-11 10-19 12 6-5 11-12 16-19z" fill="#fff8ec" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M46 10C34 21 22 37 16 50" fill="none" stroke="#d9c7a8" stroke-width="2" stroke-linecap="round"/>
    <circle cx="39" cy="18" r="1.8" fill="#c99b66"/>
    <circle cx="32" cy="26" r="1.7" fill="#c99b66"/>
    <circle cx="24" cy="36" r="1.6" fill="#c99b66"/>
    <circle cx="38" cy="25" r="1.4" fill="#e3c79b"/>
    <circle cx="21" cy="44" r="1.4" fill="#e3c79b"/>`,

  volcano_memento_1: `
    <path d="M16 47h32c0 8-7 12-16 12s-16-4-16-12z" fill="#6e5648" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 7c8 10 13 16 13 25 0 9-5 14-13 14s-13-5-13-14c0-9 5-15 13-25z" fill="#ff8a3f" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 19c4.5 6 7 9.5 7 14 0 4.4-3 7.2-7 7.2s-7-2.8-7-7.2c0-4.5 2.5-8 7-14z" fill="#ffd166"/>
    <path d="M32 28c2.2 3 3.4 4.6 3.4 6.8 0 2.1-1.5 3.4-3.4 3.4s-3.4-1.3-3.4-3.4c0-2.2 1.2-3.8 3.4-6.8z" fill="#fff6d2"/>
    <circle cx="15" cy="20" r="2" fill="#ffd166"/>
    <circle cx="49" cy="26" r="2.2" fill="#ffb347"/>
    <circle cx="50" cy="14" r="1.6" fill="#ffe9b0"/>`,

  volcano_memento_2: `
    <path d="M32 6c10 10 16 19 16 29 0 12-7 20-16 20s-16-8-16-20c0-10 6-19 16-29z" fill="#5a3a6e" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M23 35c3-3.4 6-3.4 9 0s6 3.4 9 0" fill="none" stroke="#ff7ab8" stroke-width="4" stroke-linecap="round"/>
    <path d="M21 42c3.4-3.2 7-3.2 10.4 0s7 3.2 10.4 0" fill="none" stroke="#ffd166" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M23 49c3-2.8 6-2.8 9 0s6 2.8 9 0" fill="none" stroke="#7fe3ff" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="25" cy="24" rx="2.8" ry="5.5" fill="#ffffff" opacity=".6" transform="rotate(-24 25 24)"/>
    <circle cx="40" cy="16" r="2" fill="#ffffff" opacity=".55"/>`,

  volcano_memento_3: `
    <rect x="9" y="11" width="46" height="42" rx="3" fill="#f2e2b8" stroke="${OUT}" stroke-width="2.4"/>
    <g fill="none" stroke="#a8753a" stroke-width="2.2" stroke-linecap="round">
      <path d="M15 24c4-5 8-4 10 0M29 24c4-5 8-4 10 0M42 24c4-5 8-4 9 0"/>
      <path d="M15 35c4-5 8-4 10 0M29 35c4-5 8-4 10 0M42 35c4-5 8-4 9 0"/>
      <path d="M15 46c4-5 8-4 10 0M29 46c4-5 8-4 10 0"/>
    </g>
    <circle cx="48" cy="46" r="6" fill="#d9433a" stroke="${OUT}" stroke-width="1.6"/>
    <path d="M45 46h6M48 43v6" stroke="#fff4d6" stroke-width="1.8" stroke-linecap="round"/>
    <rect x="9" y="11" width="46" height="42" rx="3" fill="none" stroke="${OUT}" stroke-width="2.4"/>`,

  sky_memento_1: `
    <circle cx="28" cy="32" r="20" fill="#e6f6ff" stroke="#3f6fa8" stroke-width="3"/>
    <circle cx="28" cy="32" r="14.5" fill="none" stroke="#3f6fa8" stroke-width="1.6" stroke-dasharray="3 2.6"/>
    <path d="M19 36a5.4 5.4 0 015.2-5.6 6.4 6.4 0 0111.4-1.2 4.8 4.8 0 012.4 8.8z" fill="#ffffff" stroke="#3f6fa8" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M50 25c4 1.6 8 1.6 11 0M50 32c4 1.6 8 1.6 11 0M50 39c4 1.6 8 1.6 11 0" fill="none" stroke="#3f6fa8" stroke-width="2.2" stroke-linecap="round"/>`,

  sky_memento_2: `
    <rect x="18" y="8" width="28" height="6" rx="3" fill="#c98a4b" stroke="${OUT}" stroke-width="2.2"/>
    <g stroke="${OUT}" stroke-width="1.6">
      <rect x="21.5" y="17" width="5.5" height="21" rx="2.6" fill="#8fd3ff"/>
      <rect x="29.5" y="17" width="5.5" height="30" rx="2.6" fill="#d9fbff"/>
      <rect x="37.5" y="17" width="5.5" height="16" rx="2.6" fill="#ffd166"/>
      <rect x="45.5" y="20" width="4.5" height="24" rx="2.2" fill="#ffb7d5"/>
    </g>
    <circle cx="32" cy="51" r="4" fill="#ffd166" stroke="${OUT}" stroke-width="1.8"/>
    <path d="M11 30c3-2 5-2 7 0M48 48c3-2 5-2 7 0" fill="none" stroke="#8fd3ff" stroke-width="1.8" stroke-linecap="round"/>`,

  sky_memento_3: `
    <circle cx="32" cy="35" r="23" fill="#e7b866" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="32" cy="35" r="17" fill="#2a3f63"/>
    ${star(24, 27, 3, '#fff3c4')}
    ${star(41, 30, 2.4, '#ffe9a8')}
    ${star(37, 45, 2.2, '#ffffff')}
    ${star(23, 43, 1.8, '#bfeaff')}
    <path d="M32 19l5 16-5 16-5-16z" fill="#ffd166" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="32" cy="35" r="3.2" fill="#fff4d6" stroke="${OUT}" stroke-width="1.6"/>
    <circle cx="32" cy="9" r="3.6" fill="none" stroke="${OUT}" stroke-width="2.4"/>`,

  genesis_memento_1: `
    <path d="M13 43c0-15 7-26 19-26s19 11 19 26c0 6-7 11-19 11s-19-5-19-11z" fill="#8a63d6" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M18 45c8 3 20 3 28 0" fill="none" stroke="#5a3a8c" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="25" cy="34" r="4.2" fill="#e8dcff"/>
    <path d="M25 34c6-4.5 10-4.5 15 0M25 34c5 4.5 9 4.5 13.5 0" fill="none" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/>
    <circle cx="41" cy="23" r="2.2" fill="#fff3c4"/>
    <ellipse cx="20" cy="27" rx="2.6" ry="5" fill="#d9c8ff" opacity=".7" transform="rotate(-25 20 27)"/>`,

  genesis_memento_2: `
    <path d="M32 6c9 11 15 20 15 29 0 11-7 18-15 18s-15-7-15-18c0-9 6-18 15-29z" fill="#9be6f0" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="32" cy="38" r="8" fill="#effdff"/>
    ${star(32, 38, 6.2, '#ffd166')}
    <circle cx="32" cy="38" r="2.2" fill="#fff6d2"/>
    <ellipse cx="25" cy="28" rx="2.8" ry="5.6" fill="#ffffff" opacity=".75" transform="rotate(-22 25 28)"/>
    <circle cx="40" cy="25" r="1.8" fill="#ffffff" opacity=".8"/>`,

  genesis_memento_3: `
    <ellipse cx="32" cy="52" rx="18" ry="6.5" fill="#8a5a32" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 50V29" fill="none" stroke="#3f9a4a" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M32 35c-10-1-15.5-6.5-15.5-14 8 0 14.5 4.5 15.5 14z" fill="#7bd66b" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M32 30c9-1 14.5-5.5 15.5-12.5-8 0-14.5 4-15.5 12.5z" fill="#a4ea8a" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
    <circle cx="14" cy="26" r="2" fill="#fff3c4"/>
    <circle cx="50" cy="34" r="2.2" fill="#ffe9a8"/>
    <circle cx="48" cy="18" r="1.6" fill="#fff3c4"/>`,

  // ================================================================ 纪念商店收藏（16 件）
  souv_forest_pin: `
    <circle cx="32" cy="34" r="20" fill="#e7b866" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="32" cy="34" r="14.5" fill="#fff4d6" stroke="#c98a4b" stroke-width="2"/>
    <path d="M32 42V27" fill="none" stroke="#3f9a4a" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M32 33c-7-1-10-4.5-10-10 6 0 10 3 10 10z" fill="#7bd66b" stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M32 30c6-1 9-4 9.5-9-5.5 0-9 3-9.5 9z" fill="#a4ea8a" stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"/>
    <rect x="16" y="54" width="24" height="4" rx="2" fill="#c98a4b" stroke="${OUT}" stroke-width="1.6"/>`,

  souv_ice_snowglobe: `
    <path d="M17 48h30l4 10H13z" fill="#8a5a32" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="27" y="42" width="10" height="7" fill="#c98a4b" stroke="${OUT}" stroke-width="2"/>
    <circle cx="32" cy="29" r="19" fill="#c9f4ff" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M25 40V28l7-7 7 7v12z" fill="#8fd3ff" stroke="#3a7fb8" stroke-width="1.8" stroke-linejoin="round"/>
    <path d="M30 40v-7h4v7z" fill="#fff4d6"/>
    <circle cx="21" cy="25" r="1.8" fill="#ffffff"/>
    <circle cx="43" cy="23" r="1.6" fill="#ffffff"/>
    <circle cx="41" cy="34" r="1.5" fill="#ffffff"/>
    <circle cx="24" cy="36" r="1.4" fill="#ffffff"/>
    <path d="M21 20a14 14 0 0112-6" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`,

  souv_volcano_emberjar: `
    <rect x="17" y="12" width="30" height="10" rx="3" fill="#c98a4b" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M20 23h24v23c0 7-5 11-12 11s-12-4-12-11z" fill="#ffe2bd" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="27" cy="43" r="4.2" fill="#ff8a3f"/>
    <circle cx="37" cy="41" r="3.6" fill="#ffb347"/>
    <circle cx="32" cy="34" r="3" fill="#ffd166"/>
    <circle cx="38" cy="30" r="2" fill="#ff8a3f"/>
    <circle cx="26" cy="33" r="1.8" fill="#ffd166"/>
    <path d="M24 27v22" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`,

  souv_sky_windchime: `
    <path d="M16 21a7 7 0 0111-5 8.5 8.5 0 0116 3 6.5 6.5 0 012.5 12.6H16a6.4 6.4 0 010-10.6z" fill="#e8f7ff" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <line x1="22" y1="32" x2="22" y2="38" stroke="${OUT}" stroke-width="1.6"/>
    <line x1="30" y1="34" x2="30" y2="40" stroke="${OUT}" stroke-width="1.6"/>
    <line x1="38" y1="34" x2="38" y2="40" stroke="${OUT}" stroke-width="1.6"/>
    <line x1="46" y1="32" x2="46" y2="38" stroke="${OUT}" stroke-width="1.6"/>
    <g stroke="${OUT}" stroke-width="1.8">
      <rect x="19.5" y="37" width="5" height="18" rx="2.5" fill="#8fd3ff"/>
      <rect x="27.5" y="39" width="5" height="20" rx="2.5" fill="#d9fbff"/>
      <rect x="35.5" y="39" width="5" height="14" rx="2.5" fill="#ffd166"/>
      <rect x="43.5" y="37" width="5" height="16" rx="2.5" fill="#ffb7d5"/>
    </g>`,

  souv_genesis_seed: `
    <path d="M32 6c12 9 19 19 19 30 0 11-8 19-19 19s-19-8-19-19c0-11 7-21 19-30z" fill="#b7f5e6" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="32" cy="37" r="9" fill="#7fe3c0" stroke="${OUT}" stroke-width="1.8"/>
    ${star(32, 37, 6, '#ffd166', OUT, 1.4)}
    <path d="M32 18c-4 5-5 9-2 13M32 18c4 5 5 9 2 13" fill="none" stroke="#3fbf9a" stroke-width="2" stroke-linecap="round"/>
    <circle cx="20" cy="24" r="2" fill="#ffffff" opacity=".8"/>
    <circle cx="46" cy="30" r="1.8" fill="#ffd166"/>`,

  prize_first_step: `
    <path d="M20 10h24v15c0 8.5-5 15-12 15s-12-6.5-12-15z" fill="#ffd166" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M20 15c-8 0-10 9-1 10.5M44 15c8 0 10 9 1 10.5" fill="none" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="28.5" y="40" width="7" height="8" fill="#e7b866" stroke="${OUT}" stroke-width="2"/>
    <rect x="20" y="48" width="24" height="9" rx="2.4" fill="#c98a4b" stroke="${OUT}" stroke-width="2.4"/>
    ${star(32, 23, 5.4, '#fff4d6', OUT, 1.4)}
    <path d="M27 14c0 7 0 12 3 17" fill="none" stroke="#fff4d6" stroke-width="2" stroke-linecap="round" opacity=".8"/>`,

  prize_frost_badge: `
    <path d="M22 6h20v19l-10-6-10 6z" fill="#5fc8f0" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M32 22l16 5v12c0 10-7 16-16 19-9-3-16-9-16-19V27z" fill="#bfeaff" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M32 28l11 3.5V39c0 7-5 11.5-11 13.5-6-2-11-6.5-11-13.5v-7.5z" fill="#e8fbff"/>
    ${snowflake(32, 39, 7, '#3a8fd0', 2.2)}
    <circle cx="32" cy="39" r="2.4" fill="#ffd166"/>`,

  prize_flame_medal: `
    <path d="M22 6h20v15H22z" fill="#d9433a" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M32 21l-2 4M32 21l2 4" stroke="${OUT}" stroke-width="2"/>
    <circle cx="32" cy="40" r="18" fill="#ffd166" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="32" cy="40" r="13" fill="#ffb347" stroke="#c98a4b" stroke-width="1.8"/>
    <path d="M32 29c5 5.5 7.5 9 7.5 13.5 0 4.4-3.2 7.5-7.5 7.5s-7.5-3.1-7.5-7.5c0-4.5 2.5-8 7.5-13.5z" fill="#ff7a3a" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M32 36c2.4 2.6 3.6 4.2 3.6 6.4 0 2.2-1.6 3.6-3.6 3.6s-3.6-1.4-3.6-3.6c0-2.2 1.2-3.8 3.6-6.4z" fill="#fff3c4"/>`,

  prize_sky_wings: `
    <path d="M27 28C19 17 11 15 5 17c4 2.4 6.4 6.4 8.4 10.6-3 .2-5.4 1.4-7.4 3.4 4.4 2.2 8.6 4.4 12.6 6.6 3.2 2 5.8 3.2 8.4 3.2z" fill="#ffffff" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M37 28C45 17 53 15 59 17c-4 2.4-6.4 6.4-8.4 10.6 3 .2 5.4 1.4 7.4 3.4-4.4 2.2-8.6 4.4-12.6 6.6-3.2 2-5.8 3.2-8.4 3.2z" fill="#ffffff" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M13 25c4 1.4 8 4 11 8M14 34c4 1.4 7 3.4 10 6" fill="none" stroke="#bfeaff" stroke-width="2" stroke-linecap="round"/>
    <path d="M51 25c-4 1.4-8 4-11 8M50 34c-4 1.4-7 3.4-10 6" fill="none" stroke="#bfeaff" stroke-width="2" stroke-linecap="round"/>
    <circle cx="32" cy="33" r="6.5" fill="#7fe3ff" stroke="${OUT}" stroke-width="2.4"/>
    ${star(32, 33, 4, '#fff4d6')}`,

  prize_genesis_crown: (() => {
    const leaves = [];
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 6; i += 1) {
        const a = (-150 + i * 24) * (Math.PI / 180);
        const cx = 32 + side * Math.cos(a) * 18 * -1;
        const cy = 34 + Math.sin(a) * 18;
        const rot = side < 0 ? -60 - i * 24 : 60 + i * 24;
        leaves.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="6.4" ry="3.4" transform="rotate(${rot} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="${i % 2 === 0 ? '#ffd166' : '#f2b84b'}" stroke="${OUT}" stroke-width="1.8"/>`);
      }
    }
    return `
      ${leaves.join('')}
      <path d="M20 46c4 6 12 9 12 9s8-3 12-9" fill="none" stroke="${OUT}" stroke-width="2.4" stroke-linecap="round"/>
      ${star(32, 48, 7, '#c9a0ff', OUT, 1.8)}
      <circle cx="32" cy="48" r="2.4" fill="#fff4d6"/>`;
  })(),

  deco_lantern: `
    <path d="M22 19c0-10 20-10 20 0" fill="none" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="17" y="18" width="30" height="7" rx="2.4" fill="#c98a4b" stroke="${OUT}" stroke-width="2.4"/>
    <rect x="20" y="25" width="24" height="24" rx="4" fill="#ffd166" stroke="${OUT}" stroke-width="2.4"/>
    <rect x="24" y="29" width="16" height="16" rx="2.4" fill="#fff6d2"/>
    <path d="M32 34c2.4 3 3.8 5 3.8 7 0 2.5-1.7 4.2-3.8 4.2s-3.8-1.7-3.8-4.2c0-2 1.4-4 3.8-7z" fill="#ff8a3f"/>
    <rect x="17" y="49" width="30" height="7" rx="2.4" fill="#8a5a32" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="10" cy="38" r="2" fill="#ffd166"/>
    <circle cx="56" cy="32" r="1.8" fill="#ffe9a8"/>`,

  deco_compass: `
    <circle cx="32" cy="32" r="23" fill="#e7b866" stroke="${OUT}" stroke-width="2.4"/>
    <circle cx="32" cy="32" r="17" fill="#fff4d6" stroke="#c98a4b" stroke-width="1.8"/>
    <path d="M32 15l4.5 17h-9z" fill="#5fbf55" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M49 32l-17 4.5v-9z" fill="#5fc8f0" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M32 49l-4.5-17h9z" fill="#ff8a3f" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M15 32l17-4.5v9z" fill="#c9a0ff" stroke="${OUT}" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="3.6" fill="#ffd166" stroke="${OUT}" stroke-width="1.8"/>
    <circle cx="32" cy="6.5" r="3" fill="none" stroke="${OUT}" stroke-width="2.4"/>`,

  deco_gramophone: `
    <path d="M24 38C26 23 37 13 57 9c-5 18-15 29-29 31z" fill="#ffd166" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M30 36c4-9 12-17 23-22" fill="none" stroke="#fff4d6" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="10" y="38" width="36" height="17" rx="3" fill="#8a5a32" stroke="${OUT}" stroke-width="2.4"/>
    <ellipse cx="23" cy="38" rx="11" ry="3.6" fill="#2e2a33" stroke="${OUT}" stroke-width="2.2"/>
    <circle cx="23" cy="38" r="1.6" fill="#ffd166"/>
    <path d="M46 47h8v-6" fill="none" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/>
    <g fill="#c9a0ff"><circle cx="12" cy="24" r="3.2"/><rect x="14.2" y="12" width="2.4" height="12" rx="1.2"/><path d="M16.6 12l6 2.4v3l-6-2.4z"/></g>`,

  deco_flowerpot: `
    <path d="M20 35h24l-4 20H24z" fill="#d98a5a" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="16" y="29" width="32" height="8" rx="3" fill="#e8a06a" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 29V20" fill="none" stroke="#3f9a4a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M32 27c-6 0-9-3-9-7 5 0 8 2 9 7z" fill="#7bd66b" stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="32" cy="15" r="4" fill="#ffd166" stroke="${OUT}" stroke-width="1.8"/>
    <circle cx="25" cy="14" r="4" fill="#ffb7d5" stroke="${OUT}" stroke-width="1.8"/>
    <circle cx="39" cy="14" r="4" fill="#ffb7d5" stroke="${OUT}" stroke-width="1.8"/>
    <circle cx="32" cy="8.5" r="4" fill="#ff9ac2" stroke="${OUT}" stroke-width="1.8"/>
    <circle cx="32" cy="14" r="3" fill="#ffd166" stroke="${OUT}" stroke-width="1.6"/>
    <circle cx="29.6" cy="14" r="0.9" fill="${OUT}"/>
    <circle cx="34.4" cy="14" r="0.9" fill="${OUT}"/>
    <path d="M30.6 16c1 .8 1.8.8 2.8 0" fill="none" stroke="${OUT}" stroke-width="1.2" stroke-linecap="round"/>`,

  deco_starjar: `
    <rect x="21" y="9" width="22" height="9" rx="3" fill="#c98a4b" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M21 20h22c4 4 4 10 4 16 0 11-6 18-15 18s-15-7-15-18c0-6 0-12 4-16z" fill="#dff1ff" stroke="${OUT}" stroke-width="2.4"/>
    ${star(27, 36, 4.6, '#ffd166')}
    ${star(38, 42, 4, '#c9a0ff')}
    ${star(35, 29, 3.2, '#7fe3ff')}
    ${star(25, 46, 2.6, '#ffb7d5')}
    <circle cx="42" cy="33" r="1.6" fill="#fff4d6"/>
    <path d="M24 25c0 4 0 8 1.4 12" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>`,

  deco_banner: `
    <rect x="14" y="6" width="4.4" height="52" rx="2.2" fill="#8a5a32" stroke="${OUT}" stroke-width="2.2"/>
    <path d="M19 9h34l-8 10 8 10H19z" fill="#ffb347" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    ${heart(35, 19, 4.2, '#fff4d6', OUT, 1.4)}
    <path d="M22 26h16M22 30h12" stroke="#fff4d6" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>
    <circle cx="16.2" cy="56" r="3.6" fill="#ffd166" stroke="${OUT}" stroke-width="2"/>`,
};

export const ITEM_ART_IDS = Object.freeze(Object.keys(ART));

/** 返回某件收藏的实物 SVG（内联字符串）；未知 id 回退为带问号的礼盒剪影。 */
export function itemArtSvg(id) {
  const body = ART[id] || `
    <rect x="12" y="22" width="40" height="32" rx="4" fill="#c9b89a" stroke="${OUT}" stroke-width="2.4"/>
    <rect x="8" y="14" width="48" height="12" rx="3" fill="#d9c8a8" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 14v40" stroke="${OUT}" stroke-width="2.4"/>
    <path d="M32 14c-8-8-16-2-10 4M32 14c8-8 16-2 10 4" fill="none" stroke="${OUT}" stroke-width="2.4"/>`;
  return `<svg class="item-art-svg" viewBox="0 0 64 64" role="img" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** 首页 / 手册用的小图标（线性风格，跟随文字颜色）。 */
export const UI_ICONS = Object.freeze({
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.2l5.6-2 6.8 2.3L21 4.6v13.2l-5.6 1.9-6.8-2.3L3 19.3z" fill="currentColor" opacity=".9"/><path d="M8.6 4.2v13.2M15.4 6.5v13.2" stroke="#1c3a2a" stroke-width="1.4" fill="none" opacity=".55"/></svg>',
  evo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.7 5.6 6.1 2.6-6.1 2.6L12 19l-2.7-5.6L3.2 10.8l6.1-2.6z" fill="currentColor"/><circle cx="18.6" cy="18.4" r="2" fill="currentColor" opacity=".8"/></svg>',
  codex: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.2h9.2a4.6 4.6 0 014.6 4.6v11H8.6A3.6 3.6 0 005 23z" fill="currentColor" opacity=".92"/><path d="M5 4.2v15.6A3.5 3.5 0 008.5 16.4H19" fill="none" stroke="#1c3a2a" stroke-width="1.4" opacity=".55"/><path d="M8.6 8h6.4M8.6 11.2h4.6" stroke="#1c3a2a" stroke-width="1.5" stroke-linecap="round" opacity=".6"/></svg>',
  hall: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6L22 8v2.2H2V8z" fill="currentColor"/><path d="M4.2 11.4h3v7.4h-3zM10.5 11.4h3v7.4h-3zM16.8 11.4h3v7.4h-3z" fill="currentColor" opacity=".9"/><rect x="2.4" y="19.4" width="19.2" height="2.4" rx="1" fill="currentColor"/></svg>',
  shop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l1.3 12.2a1.4 1.4 0 01-1.4 1.5H5.1a1.4 1.4 0 01-1.4-1.5z" fill="currentColor"/><path d="M8.4 8V6.6a3.6 3.6 0 017.2 0V8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="9.2" cy="12.6" r="1.1" fill="#1c3a2a" opacity=".65"/><circle cx="14.8" cy="12.6" r="1.1" fill="#1c3a2a" opacity=".65"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.6" y="4.4" width="18.8" height="15.2" rx="3" fill="currentColor"/><path d="M10 8.4l6 3.6-6 3.6z" fill="#1c3a2a"/></svg>',
  help: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.4" fill="currentColor"/><path d="M9.2 9.4a2.9 2.9 0 115 2c-1.2.8-2.2 1.4-2.2 3" fill="none" stroke="#1c3a2a" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.2" fill="#1c3a2a"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.4a3.6 3.6 0 100 7.2 3.6 3.6 0 000-7.2zm9 3.6l-2.2-.5a7 7 0 00-.7-1.7l1.3-1.9-1.9-1.9-1.9 1.3a7 7 0 00-1.7-.7L13.5 3h-3l-.5 2.6a7 7 0 00-1.7.7L6.4 5l-1.9 1.9 1.3 1.9a7 7 0 00-.7 1.7L3 11v3l2.1.5a7 7 0 00.7 1.7L4.5 18l1.9 1.9 1.9-1.3a7 7 0 001.7.7l.5 2.6h3l.5-2.6a7 7 0 001.7-.7l1.9 1.3 1.9-1.9-1.3-1.9a7 7 0 00.7-1.7l2.2-.5z" fill="currentColor" fill-rule="evenodd"/></svg>',
});
