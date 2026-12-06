import React from 'react';
import styles from './CampaignHeroCarousel.module.css';

/** Original, decorative vector artwork. No unverified product, price or delivery claims. */
export function EverydayArtwork() {
  return (
    <div className={styles.artwork} aria-hidden="true">
      <svg className={styles.layer + ' ' + styles.rice} viewBox="0 0 170 250" fill="none">
        <defs>
          <linearGradient id="ls-rice" x1="0" y1="0" x2="170" y2="250" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F6E7CB"/><stop offset=".55" stopColor="#CFA77C"/><stop offset="1" stopColor="#8D694A"/>
          </linearGradient>
        </defs>
        <path d="M20 10L135 3 151 24 163 230 146 245 14 241 5 224 13 26Z" fill="url(#ls-rice)"/>
        <path d="M13 26L135 18 151 24 145 229 14 235 5 224Z" fill="#F4E6D1"/>
        <path d="M13 62L148 55 145 166 9 174Z" fill="#BC633A"/>
        <path d="M10 177L145 169 143 227 13 234Z" fill="#F6EFDE"/>
        <path d="M26 18L122 12M18 227L135 220" stroke="#B89A78" strokeWidth="3"/>
        <path d="M81 78C55 99 53 121 78 141C103 117 105 98 81 78Z" fill="#F4CD8B"/>
        <path d="M80 86V139M80 105L66 96M80 116L95 105M80 128L67 119" stroke="#99612F" strokeWidth="2.5"/>
        <path d="M42 193H110M51 202H102" stroke="#A18A70" strokeWidth="3" strokeLinecap="round"/>
      </svg>
      <svg className={styles.layer + ' ' + styles.bag} viewBox="0 0 230 272" fill="none">
        <defs>
          <linearGradient id="ls-bag" x1="0" x2="230" y1="30" y2="260" gradientUnits="userSpaceOnUse"><stop stopColor="#FFE081"/><stop offset=".5" stopColor="#F0C444"/><stop offset="1" stopColor="#C79625"/></linearGradient>
        </defs>
        <path d="M68 70V42C68 4 141 3 141 42V70" stroke="#B18A37" strokeWidth="10" strokeLinecap="round"/>
        <path d="M33 60L199 60 222 258 15 258Z" fill="url(#ls-bag)"/>
        <path d="M199 60L215 81 230 244 222 258Z" fill="#BE942B"/>
        <path d="M33 60L15 258 4 247 21 77Z" fill="#E8B93B"/>
        <path d="M78 69V47C78 24 133 24 133 47V69" stroke="#F6DB96" strokeWidth="7" strokeLinecap="round"/>
        <rect x="47" y="118" width="136" height="79" rx="4" fill="#FDFBF7" opacity=".96"/>
        <image href="/logo-main.png" x="54" y="132" width="122" height="50" preserveAspectRatio="xMidYMid meet"/>
        <path d="M30 244H211" stroke="#A47C20" strokeOpacity=".3" strokeWidth="2"/>
      </svg>
      <div className={styles.layer + ' ' + styles.phone}>
        <div className={styles.phoneScreen}>
          <span className={styles.phoneNotch}/>
          {/* eslint-disable-next-line @next/next/no-img-element -- Existing brand mark within decorative device artwork. */}
          <img src="/logo-main.png" alt="" width={110} height={38} decoding="async"/>
          <div className={styles.phoneSearch}><span/> <i/></div>
          <div className={styles.phoneBanner}><span/><span/><span/></div>
          <div className={styles.phoneGrid}>
            <div><b/><i/></div><div><b/><i/></div><div><b/><i/></div><div><b/><i/></div>
          </div>
          <div className={styles.phoneNav}><i/><i/><i/><i/></div>
        </div>
      </div>
      <svg className={styles.layer + ' ' + styles.bottle} viewBox="0 0 115 262" fill="none">
        <defs><linearGradient id="ls-oil" x1="0" x2="115" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="#A8751D"/><stop offset=".25" stopColor="#E9B44B"/><stop offset=".55" stopColor="#F9D885"/><stop offset=".8" stopColor="#D49A2C"/><stop offset="1" stopColor="#AF7620"/></linearGradient></defs>
        <rect x="35" y="3" width="45" height="28" rx="5" fill="#263E34"/>
        <path d="M37 10H78M37 17H78M37 24H78" stroke="#53695D" strokeWidth="2"/>
        <path d="M39 29H76V49C77 62 108 68 108 96V242Q107 256 58 258Q7 256 7 242V96C7 68 38 62 39 49Z" fill="url(#ls-oil)"/>
        <path d="M20 94V228" stroke="#FFF4CF" strokeOpacity=".5" strokeWidth="7" strokeLinecap="round"/>
        <rect x="9" y="109" width="98" height="91" rx="4" fill="#FDFBF7"/>
        <path d="M9 113Q58 134 107 113V127Q58 148 9 127Z" fill="#2F6450"/>
        <path d="M58 145C40 165 46 177 58 179C70 177 76 165 58 145Z" fill="#D8AD43"/>
        <path d="M35 187H80" stroke="#61725C" strokeWidth="3" strokeLinecap="round"/>
        <path d="M13 240Q58 248 102 240" stroke="#A8751D" strokeWidth="3"/>
      </svg>
    </div>
  );
}

export function EveningArtwork() {
  return (
    <div className={styles.artwork + ' ' + styles.eveningArt} aria-hidden="true">
      <svg className={styles.layer + ' ' + styles.moon} viewBox="0 0 95 95">
        <path d="M62 7C27 6 6 39 23 69C39 97 76 89 90 64C55 83 24 41 62 7Z" fill="#F6DC97"/>
      </svg>
      <svg className={styles.layer + ' ' + styles.ribbon} viewBox="0 0 330 110" fill="none">
        <path d="M5 15Q80 33 150 10T290 14L326 39 295 65Q227 55 150 80T5 82L23 48Z" fill="#F0C444"/>
        <path d="M5 15L23 48 5 82 42 70 52 24Z" fill="#D2A32E"/>
        <path d="M63 45H264M91 59H237" stroke="#0B0B0D" strokeWidth="2" strokeOpacity=".12"/>
        <text x="171" y="57" textAnchor="middle" fill="#0B0B0D" fontSize="22" fontWeight="800" letterSpacing="2">SINCE 1947</text>
      </svg>
      <svg className={styles.layer + ' ' + styles.parcel} viewBox="0 0 215 190" fill="none">
        <path d="M7 50L109 4 207 51 109 99Z" fill="#F3D6A2"/>
        <path d="M7 50L109 99V184L7 131Z" fill="#C58C47"/>
        <path d="M109 99L207 51V131L109 184Z" fill="#A96D35"/>
        <path d="M65 24L163 71 148 79 50 32Z" fill="#F0C444"/>
        <path d="M148 79V114L163 106V71Z" fill="#DBAC3B"/>
        <path d="M24 78L73 103V132L24 106Z" fill="#FDFBF7"/>
        <path d="M31 92L59 106M31 99L51 109" stroke="#A18A70" strokeWidth="3" strokeLinecap="round"/>
      </svg>
      <svg className={styles.layer + ' ' + styles.spark} viewBox="0 0 130 130" fill="none">
        <path d="M65 0L73 52 125 65 73 77 65 130 55 77 3 65 55 52Z" fill="#F0C444"/>
        <circle cx="23" cy="22" r="3" fill="#FDFBF7"/><circle cx="107" cy="106" r="3" fill="#FDFBF7"/>
      </svg>
    </div>
  );
}
