import React, { useState } from 'react';
import cmcMapRaw from './cmcMap.json';
import binanceLogoMapRaw from './binanceLogoMap.json';

const DYNAMIC_CMC_MAP: Record<string, number> = cmcMapRaw as Record<string, number>;
const BINANCE_OFFICIAL_LOGOS: Record<string, string> = binanceLogoMapRaw as Record<string, string>;

// Live Master Harvester Cache (auto-updated daily across all 9 exchanges)
let LIVE_MASTER_LOGOS: Record<string, string> = {};
let isMasterFetchInitiated = false;
const logoLoadedListeners = new Set<() => void>();

// Global in-memory & persistent session caches for instantaneous 0ms verified image rendering
const VERIFIED_URL_CACHE = new Map<string, string>();
const DEAD_URL_CACHE = new Set<string>();
const REQUESTED_MISSING_LOGOS = new Set<string>();

const CACHE_STORAGE_KEY = 'ss_verified_logo_cache_v7';
try {
  if (typeof window !== 'undefined') {
    // Purge legacy caches containing stale __AVATAR__ or dead TradingView URLs
    localStorage.removeItem('ss_verified_logo_cache_v1');
    localStorage.removeItem('ss_verified_logo_cache_v2');
    localStorage.removeItem('ss_verified_logo_cache_v3');
    localStorage.removeItem('ss_verified_logo_cache_v4');
    localStorage.removeItem('ss_verified_logo_cache_v5');
    localStorage.removeItem('ss_verified_logo_cache_v6');

    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null) {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v !== '__AVATAR__' && !v.includes('tradingview.com') && v.length > 3) {
            VERIFIED_URL_CACHE.set(k, v);
          }
        }
      }
    }
  }
} catch {}

function saveVerifiedToStorage(coin: string, url: string) {
  if (!url || url === '__AVATAR__' || url.includes('tradingview.com')) return; // NEVER persist avatar or dead TradingView URLs!
  VERIFIED_URL_CACHE.set(coin, url);
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, string> = {};
    let count = 0;
    for (const [k, v] of VERIFIED_URL_CACHE.entries()) {
      if (!v || v === '__AVATAR__' || v.includes('tradingview.com')) continue;
      if (count++ > 500) break;
      obj[k] = v;
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

function ensureLiveMasterLogos() {
  if (typeof window === 'undefined' || isMasterFetchInitiated) return;
  isMasterFetchInitiated = true;
  // Browser HTTP cached catalog (downloads once, cached in memory/disk with zero freeze)
  fetch('/data/master_crypto_logos.json')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && typeof data === 'object') {
        LIVE_MASTER_LOGOS = ((data as any).logos || data) as Record<string, string>;
        for (const fn of logoLoadedListeners) {
          try {
            fn();
          } catch {}
        }
      }
    })
    .catch(() => {});
}

// Instant Frame-1 Eager Loading (0.0ms delay, zero freeze)
if (typeof window !== 'undefined') {
  ensureLiveMasterLogos();
}

/**
 * High-speed Comprehensive CoinMarketCap & Major Exchange Real Logo ID Dictionary (600+ Coins)
 */
const CMC_COIN_IDS: Record<string, number> = {
  // Top Mega & Large Caps
  BTC: 1, ETH: 1027, USDT: 825, BNB: 1839, SOL: 5426, XRP: 52, DOGE: 74,
  ADA: 2010, AVAX: 5805, LINK: 1975, DOT: 6636, MATIC: 3890, POL: 28321,
  SHIB: 5994, PEPE: 24478, SUI: 20947, NEAR: 6535, APT: 21794, INJ: 7226,
  RENDER: 5690, TIA: 22861, FET: 3773, USDC: 3408, LTC: 2, ATOM: 3794,
  FIL: 2280, ARB: 11841, OP: 11840, UNI: 7083, AAVE: 7278, MKR: 1518,
  QNT: 3155, FTM: 3513, SAND: 6210, MANA: 1966, GALA: 7080, GRT: 6719,
  ALGO: 4030, EGLD: 6892, AXS: 6783, CHZ: 4066, HBAR: 4642, WIF: 28752,
  FLOKI: 10804, BONK: 23095, POPCAT: 29164, BRETT: 29743, WLD: 27075,
  STRK: 22691, JUP: 29210, PYTH: 28177, NOT: 28850, ONDO: 21159, JASMY: 8425,
  TON: 11419, TRX: 1958, BCH: 1831, XMR: 328, EOS: 1765, NEO: 1376,
  VET: 3077, THETA: 2416, BSV: 3602, ZEC: 1437, DASH: 131, XTZ: 2011,
  IOTA: 1720, KAVA: 4846, SNX: 2586, CRV: 6538, COMP: 5692, DYDX: 11156,
  PENDLE: 9481, BLUR: 23121, GMX: 11857, '1INCH': 8104, ENS: 13855,
  MINA: 8642, KAS: 20396, ICP: 8916, LDO: 5864, XLM: 512, ETC: 1321,
  STX: 4847, RUNE: 4157, SEI: 23149, TAO: 22974, MNT: 27005, IMX: 10603,
  BGB: 11092, BEAM: 28298, FLOW: 4558, OM: 7076, NEIRO: 32549, RAY: 8526,
  TURBO: 24911, MEW: 30126, GOAT: 33454, MOODENG: 33177, CATI: 33022,
  HMSTR: 32959, DOGS: 32698, BIGTIME: 28108, ORDI: 25028, SATS: 28683,
  RATS: 28669, BOME: 29870, SLERF: 29920, MYRO: 28931, MEME: 28301,
  PEPE2: 26860, CPY: 32412, KAIA: 32880, IO: 31597, ZK: 24091,
  LISTA: 31737, BB: 30973, BBB: 42534, REZ: 30960, OMNI: 30740, SAGA: 30372,
  TNSR: 30353, W: 29587, ENA: 30171, ETHFI: 29814, AEVO: 29555,
  METIS: 9640, ASTR: 12885, CFX: 7334, ROSE: 7653, GLMR: 9543,
  ZIL: 2469, ENJ: 2130, HOT: 2682, TFUEL: 3822, BAT: 1697,
  GNO: 1659, '1000SATS': 28683,
  
  // Binance, Bybit, OKX Top Movers / Trending Verified Coins
  AR: 5632, COW: 19124, CLV: 8384, WAL: 33742, HEM: 33700, HEMI: 33700,
  CREAM: 6193, BETA: 12151, PHB: 18195, NFP: 28830, VIB: 1982,
  WTC: 1925, ATA: 10288, PNT: 5410, ALICE: 8766, KDA: 5647,
  UTK: 2120, MOVR: 9285, HIGH: 11232, LSK: 1214, MAV: 26857,
  BAKE: 7064, TWT: 5864, ID: 21846, LEVER: 20873, ARKM: 27565,
  PNUT: 33788, ACT: 33720, JTO: 28541, MANTA: 27687, PIXEL: 29335,
  PORTAL: 29555, ALT: 29073, XAI: 28933, DYM: 28932, CAKE: 7186,
  UXLINK: 32257, SANTOS: 15248,
  SUSHI: 6758, AGLD: 11568, BADGER: 7859, SCRT: 5604, TUT: 8931, RARE: 11294, COOKIE: 31838,
  ATM: 7851, VANRY: 28414, BICO: 13917, EDEN: 11090, KAITO: 33621,
  PYR: 9308, STORJ: 1772, ILV: 10931, GTC: 10052, CTXC: 2648,
  DUSK: 4092, C98: 10903, SPELL: 11289, MAGIC: 14783, GNS: 13029,
  SUPER: 8290, RIF: 3701, SXP: 3964, CHR: 3978, CEEK: 8817,
  QUICK: 8206, DENT: 1896, OGN: 5117, STMX: 2297, MDX: 8335,
  ACH: 6947, AUCTION: 8635, FRONT: 7006, BEL: 6928, HARD: 7244,
  UNFI: 7654, AKRO: 4328, LINA: 7102, DEGO: 7632, FOR: 5543,
  TRU: 7725, MLN: 1552, NKN: 2906, KEY: 2394, MBL: 4038,
  DATA: 2143, DREP: 8624, TROY: 5015, VITE: 2937, PERP: 7381,
  RSR: 3964, OCEAN: 3911, AGIX: 2736, LPT: 3640, ANKR: 3783,
  RVN: 2577, AUDIO: 7455, COTI: 3992, STRAX: 7533, ONG: 3217,
  SYS: 541, WAN: 2606, WRX: 5161, COCOS: 4147, DOCK: 2958,
  REEF: 8000, FIDA: 7978, C98_OLD: 10903, ALPACA: 8707, BSW: 10791,
  WOO: 7501, JOE: 11396, BIFI: 7192, MULTI: 15159, POND: 7954,
  EPX: 19972, LOKA: 16738, KNC: 9444, VOXEL: 14358, AST: 1923,
  MOB: 7858, T: 17799, PROS: 7943, VTHO: 3012, GHST: 7046,
  DAR: 13919, RAD: 6843, STG: 18934, SYN: 11503, HFT: 22441,
  HOOK: 22442, MAGIC_OLD: 14783, AMB: 2083, GAS: 1785, POLS: 7208,
  OXT: 5092, BNX: 23512, CYBER: 24781, SEI_OLD: 23149, MAV_OLD: 26857,
  WLD_OLD: 27075, PENDLE_OLD: 9481, ARK: 1586, IQ: 2930, PNT_OLD: 5410,
  NTRN: 28057, TIA_OLD: 22861, MEME_OLD: 28301, ORDI_OLD: 25028,
  BEAMX: 28298, VIC: 2570, BLUR_OLD: 23121, VANRY_OLD: 28414,
  AEUR: 28833, JTO_OLD: 28541, ACE_OLD: 430, NFP_OLD: 28830,
  AI: 28854, XAI_OLD: 28933, MANTA_OLD: 27687, ALT_OLD: 29073,
  JUP_OLD: 29210, PYTH_OLD: 28177, DYM_OLD: 28932, STRK_OLD: 22691,
  PORTAL_OLD: 29553, PDA: 29584, AEVO_OLD: 29555, BOME_OLD: 29870,
  ETHFI_OLD: 29814, ENA_OLD: 30171, W_OLD: 29587, TNSR_OLD: 30353,
  SAGA_OLD: 30372, TAO_OLD: 22974, OMNI_OLD: 30740, REZ_OLD: 30960,
  BB_OLD: 30973, NOT_OLD: 28850, IO_OLD: 31597, ZK_OLD: 24091,
  LISTA_OLD: 31737, ZRO: 31765, TON_OLD: 11419, BANANA: 31971,
  RENDER_OLD: 5690, DOGS_OLD: 32698, EUR: 2790, NEIRO_OLD: 32549,
  TURBO_OLD: 24911, HMSTR_OLD: 32959, CATI_OLD: 33022, SCR: 33265,
  KAIA_OLD: 32880, COW_OLD: 19124, CETUS: 24869, PNUT_OLD: 33788,
  ACT_OLD: 33720, USUAL: 33854, MOVE: 33898, ME: 33899, VELO: 7440,
  VIRTUAL: 33901, SONIC: 33902, TRUMP: 33903, MELANIA: 33904,
  S: 33905, BIO: 33906, PIP: 21976, DEEP: 33907, AIXBT: 33908,
  
  // High-demand Tokenized Assets & Spot Additions
  MSTR: 33649, MSTRB: 33649, RE: 34387, SNDKB: 34387, SNDK: 34387,
  FORM: 34891, FOUR: 34891, ZEN: 1698, QTUM: 1684, BANANAS31: 31971,
  ENSO: 38668, GLM: 1455, XNO: 1567, COMMON: 38775, KYVE: 20491, FOREST: 34185, INIT: 32675,
  UMXM: 40017, QAIT: 40073, LONGXIA: 39671, FARTCOIN: 33597, ASTER: 36341, EVAA: 38376, O: 40092, ON: 38750,
  RTI: 33118, CLAUDIA: 34997, HDLR: 29337, PRSM: 8428, ANAKIN: 34710,
};

/**
 * 100% Direct Official Verified Asset Logos (CoinGecko & CoinMarketCap Master CDNs)
 */
const EXPLICIT_OFFICIAL_LOGOS: Record<string, string> = {
  // 100% Downloaded Local Vault Logos
  PWT: '/coins/pwt.png',
  RSLS: '/coins/rsls.png',
  SLS: '/coins/sls.png',
  RT1: '/coins/rt1.png',
  RT: '/coins/rt1.png',
  RSCZM: '/coins/rsczm.png',
  SCZM: '/coins/sczm.png',
  MHA: '/coins/mha.png',
  PIEVERSE: '/coins/pieverse.png',
  BASED: '/coins/based.png',
  XSOXS: '/coins/xsoxs.png',
  SOXS: '/coins/soxs.png',
  XUVXY: '/coins/xuvxy.png',
  UVXY: '/coins/uvxy.png',
  XXIAOMI: '/coins/xxiaomi.png',
  XIAOMI: '/coins/xiaomi.png',
  ORBS: '/coins/orbs.png',
  ZIL: '/coins/zil.png',
  NFT: '/coins/nft.png',
  GRAM: '/coins/gram.png',
  WLFI: '/coins/wlfi.png',
  XDP: '/coins/xdp.png',
  COMP: '/coins/comp.png',
  BREV: '/coins/brev.png',
  A8: '/coins/a8.png',
  ICNT: '/coins/icnt.png',
  FHE: '/coins/fhe.png',
  LUNC: '/coins/lunc.png',
  RUNE: '/coins/rune.png',
  MPLX: '/coins/mplx.png',
  NES: '/coins/nes.png',
  GLM: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1455.png',
  XNO: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1567.png',
  KAIA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/32880.png',
  ETHFI: 'https://s2.coinmarketcap.com/static/img/coins/64x64/29814.png',
  ENA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/30171.png',
  SAND: 'https://s2.coinmarketcap.com/static/img/coins/64x64/6210.png',
  IMX: 'https://s2.coinmarketcap.com/static/img/coins/64x64/10603.png',
  XLM: 'https://s2.coinmarketcap.com/static/img/coins/64x64/512.png',
  USDC: 'https://s2.coinmarketcap.com/static/img/coins/64x64/3408.png',
  USDT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/825.png',
  ENSO: 'https://s2.coinmarketcap.com/static/img/coins/64x64/38668.png',
  ZEC: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1437.png',
  MSTR: 'https://coin-images.coingecko.com/coins/images/55631/large/Ticker_MSTR__Company_Name_MicroStrategy__size_200x200_2x.png',
  MSTRB: 'https://coin-images.coingecko.com/coins/images/55631/large/Ticker_MSTR__Company_Name_MicroStrategy__size_200x200_2x.png',
  RE: 'https://coin-images.coingecko.com/coins/images/102173708/large/RE-Token.png',
  TUT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/8931.png',
  FORM: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34891.png',
  FOUR: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34891.png',
  ZEN: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1698.png',
  DYDX: 'https://s2.coinmarketcap.com/static/img/coins/64x64/11156.png',
  ZK: 'https://s2.coinmarketcap.com/static/img/coins/64x64/24091.png',
  RSR: 'https://s2.coinmarketcap.com/static/img/coins/64x64/3964.png',
  BANANA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/31971.png',
  BANANAS31: 'https://s2.coinmarketcap.com/static/img/coins/64x64/31971.png',
  PUMP: 'https://s2.coinmarketcap.com/static/img/coins/64x64/36507.png',
  PENGU: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34466.png',
  USD1: 'https://s2.coinmarketcap.com/static/img/coins/64x64/36148.png',
  RLUSD: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34387.png',
  GALA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/7080.png',
  QTUM: 'https://s2.coinmarketcap.com/static/img/coins/64x64/1684.png',
  ZKC: 'https://coin-images.coingecko.com/coins/images/68462/large/boundless.png',
  TRUMP: 'https://s2.coinmarketcap.com/static/img/coins/64x64/33903.png',
  FARTCOIN: 'https://s2.coinmarketcap.com/static/img/coins/64x64/33597.png',
  EVAA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/38376.png',
  ASTER: 'https://s2.coinmarketcap.com/static/img/coins/64x64/36341.png',
  COMMON: 'https://s2.coinmarketcap.com/static/img/coins/64x64/38775.png',
  KYVE: 'https://s2.coinmarketcap.com/static/img/coins/64x64/20491.png',
  FOREST: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34185.png',
  INIT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/32675.png',
  KOR: 'https://coin-images.coingecko.com/coins/images/102179879/large/Frame_29.jpg',
  MTX: 'https://assets.staticimg.com/cms/media/vDEm1X3FhbPfQh60tOoTKyJzWHIhe4S3FEBKC0SLR.png',
  // Verified Trending Tokens (Binance, Gate.io, MEXC, Bitget, KuCoin)
  MXM: 'https://s2.coinmarketcap.com/static/img/coins/64x64/29283.png',
  RARE: 'https://s2.coinmarketcap.com/static/img/coins/64x64/11294.png',
  HUMA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34591.png',
  RESOLV: 'https://s2.coinmarketcap.com/static/img/coins/64x64/32684.png',
  COOKIE: 'https://s2.coinmarketcap.com/static/img/coins/64x64/31838.png',
  PHA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/6841.png',
  AIGENSYN: 'https://coin-images.coingecko.com/coins/images/39567/large/aigensyn.png',
  MMT: 'https://coin-images.coingecko.com/coins/images/39512/large/mmt.png',
  CHOMP: 'https://coin-images.coingecko.com/coins/images/38177/large/chomp.png',
  TORCH: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34825.png',
  QAIT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/40073.png',
  LONGXIA: 'https://s2.coinmarketcap.com/static/img/coins/64x64/39671.png',
  REMAT: 'https://gimg2.gateimg.com/image/1659948000/coin_remat.png',
  WASTED: 'https://gimg2.gateimg.com/image/1659948000/coin_wasted.png',
  LALA: 'https://gimg2.gateimg.com/image/1659948000/coin_lala.png',
  TREAD: 'https://gimg2.gateimg.com/image/1659948000/coin_tread.png',
  GOLDXAUT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/5176.png',
  XAUT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/5176.png',
  SKHYNIX5X: 'https://s3-symbol-logo.tradingview.com/sk-hynix.svg',
  SKHYNIX: 'https://s3-symbol-logo.tradingview.com/sk-hynix.svg',
  CYPHB: 'https://public.bnbstatic.com/static/images/common/coins/CYPHB.png',
  SKDDB: 'https://public.bnbstatic.com/static/images/common/coins/SKDDB.png',
  BBB: 'https://s2.coinmarketcap.com/static/img/coins/64x64/42534.png',
  // KuCoin & Cross-Exchange Trending
  O: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCO.svg',
  ON: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCON.svg',
  CROSS: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCCROSS.svg',
  SPACE: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCSPACECO.svg',
  LYX: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCLYX.svg',
  POP: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCPOPZ.svg',
  // Verified Trending Tokens (Local HD Permanent Offline Assets + 0ms Fast Display)
  DEFI: '/coins/defi.png',
  '4STOCK': '/coins/4stock.png',
  CLAUDIA: '/coins/claudia.png',
  HDLR: '/coins/hdlr.png',
  PRSM: '/coins/prsm.png',
  ANAKIN: '/coins/anakin.png',
  RTI: '/coins/rti.png',
  UMXM: '/coins/umxm.png',
  ORB: '/coins/orb.png',
  WLF: '/coins/wlf.png',
  UNION: '/coins/union.png',
  XMRNA: '/coins/xmrna.png',
  MRNA: '/coins/mrna.png',
  STAMP: '/coins/stamp.png',
  SMRON: '/coins/smron.png',
  ASTOCK: '/coins/astock.png',
  DCTY: '/coins/dcty.png',
  BILON: '/coins/bilon.png',
  PAIR: '/coins/pair.png',
  MTO: '/coins/mto.png',
  CHOO: '/coins/choo.png',
};

// Clean institutional fallback for brand-new or unmapped tokens
interface CryptoIconProps {
  symbol: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  alt?: string;
  logoUrl?: string;
  exchange?: string;
}

const sizeMap = {
  xs: 'w-4.5 h-4.5 text-[9px]',
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-8 h-8 text-xs',
  lg: 'w-9 h-9 text-sm',
  xl: 'w-11 h-11 text-base',
};

const imgSizeMap = {
  xs: 'w-4.5 h-4.5',
  sm: 'w-6 h-6',
  md: 'w-8 h-8',
  lg: 'w-9 h-9',
  xl: 'w-11 h-11',
};

export default function CryptoIcon({ symbol, size = 'md', className = '', alt, logoUrl, exchange }: CryptoIconProps) {
  // Normalize symbol (e.g. BTC/USDT -> BTC, 1MBABYDOGE -> BABYDOGE, 1000PEPE -> PEPE)
  const origSymbol = (symbol || '').split('/')[0].split('-')[0].split('_')[0].trim().toUpperCase();
  let rawClean = origSymbol;
  const scaleMatch = rawClean.match(/^(1000000|100000|10000|1000|1M)([A-Z0-9]+)$/);
  if (scaleMatch && scaleMatch[2].length >= 2) {
    rawClean = scaleMatch[2];
  }
  if (rawClean.startsWith('K') && ['KBONK', 'KPEPE', 'KSHIB', 'KFLOKI'].includes(rawClean)) {
    rawClean = rawClean.slice(1);
  }

  // Normalize leveraged ETF tokens across Gate.io / MEXC / KuCoin (e.g. FIL5S -> FIL, SKHYNIX5X -> SKHYNIX, AVAX5S -> AVAX, PENGU3S -> PENGU, TRUMP5S -> TRUMP, DOT5S -> DOT)
  const etfCandidate = rawClean.match(/^([A-Z0-9]+?)(2L|2S|3L|3S|4L|4S|5L|5S|2X|3X|4X|5X|10X|UP|DOWN)$/);
  if (etfCandidate && etfCandidate[1].length >= 2) {
    rawClean = etfCandidate[1];
  } else if (rawClean.includes('GOLD') && rawClean.includes('XAUT')) {
    rawClean = 'XAUT';
  }

  // Common aliases for real brand, Kraken X-prefix, & tokenized equity resolution
  const aliasMap: Record<string, string> = {
    // Top RWA & Tokenized Equities (Bitget / Gate / MEXC)
    SWARM: 'BZZ',
    SWM: 'BZZ',
    RAMD: 'AMD',
    RAMDL: 'AMD',
    RUVIX: 'UVXY',
    RUVXY: 'UVXY',
    RGDXU: 'GDXU',
    RNTES: 'NTES',
    RCBRG: 'CBRG',
    RFRMI: 'FRMI',
    RINSM: 'INSM',
    XAMD: 'AMD',
    XCBRS: 'CBRS',
    XMRNA: 'MRNA',
    XUVXY: 'UVXY',
    PIEVERSE: 'PIEVERSE',
    RPARA: 'PARA',
    RRWM: 'RWM',
    RSNEX: 'SNEX',
    RPS: 'PS',
    RSLS: 'SLS',
    RSA: 'SA',
    RFBYD: 'BYD',
    BYD: 'BYD',
    RBOT: 'BOT',
    RPURR: 'PURR',
    RVVV: 'VVV',
    RP: 'P',
    RMULL: 'MULL',
    RNTSK: 'NTSK',
    ROKTA: 'OKTA',
    RSNXX: 'SNXX',
    RIVA: 'IVA',
    RTU: 'TU',
    RPLBL: 'PLBL',
    RSABR: 'SABR',
    RPANW: 'PANW',
    RZS: 'ZS',
    RINBX: 'INBX',
    RINTW: 'INTC',
    RMUU: 'MU',
    RDLLL: 'DELL',
    RMSTR: 'MSTR',
    RNVDA: 'NVDA',
    RAAPL: 'AAPL',
    RTSLA: 'TSLA',
    RMSFT: 'MSFT',
    RAMZN: 'AMZN',
    RGOOGL: 'GOOGL',
    RMETA: 'META',
    RCOIN: 'COIN',
    XSOXL: 'SOXL',
    XSOXS: 'SOXS',
    XTQQQ: 'TQQQ',
    XAVGO: 'AVGO',
    XMRVL: 'MRVL',
    XNBIS: 'NBIS',

    // Wrapped / Staked Cryptos
    STETH: 'ETH',
    CBETH: 'ETH',
    METH: 'ETH',
    BETH: 'ETH',
    BBSOL: 'SOL',

    // Full name synonyms & DEX tokens
    JUPITER: 'JUP',
    MANTLE: 'MNT',
    CORECHAIN: 'CORE',
    FUNTOKEN: 'FUN',
    FUN1: 'FUN',
    ANTB: 'ANT',
    MCAT: 'CAT',

    ASTER: 'ASTR',
    ASTER3S: 'ASTR',
    EVAA: 'EVAA',
    MSTRB: 'MSTR',
    SNDKB: 'SNDK',
    RNDR: 'RENDER',
    MATIC: 'POL',
    ASI: 'FET',
    BEAMX: 'BEAM',
    LUNA: 'LUNC',
    BANANAS31: 'BANANA',
    FOUR: 'FORM',
    XBT: 'BTC',
    XXBT: 'BTC',
    XDG: 'DOGE',
    XXDG: 'DOGE',
    XXLM: 'XLM',
    XZEC: 'ZEC',
    XXMR: 'XMR',
    XETC: 'ETC',
    XMLN: 'MLN',
    XREP: 'REP',
    RSNDU: 'SNDK',
    RASTX: 'ASTSB',
    RAAOX: 'AAOIB',
    XSNXX: 'SNXXB',
    SNXX: 'SNXXB',
    XKORU: 'KORUB',
    XINTW: 'INTC',
    INTW: 'INTC',
    DJT: 'DJTB',
    AGPU: 'AGPUB',
    AXTI: 'AXTIB',
    WAXP: 'WAX',
  };

  const clean = aliasMap[rawClean] || rawClean;
  const lower = clean.toLowerCase();

  // Established cryptos that should NOT have leading R or X stripped
  const CRYPTO_PRESERVE = new Set([
    'XRP', 'XMR', 'XTZ', 'XLM', 'XNO', 'XDC', 'XRD', 'XAI', 'XAUT', 'XVS', 'XCH', 'XEC', 'XVG', 'XYO',
    'RARE', 'RAY', 'RENDER', 'RAD', 'RIF', 'RONIN', 'ROSE', 'RUNE', 'REZ', 'REQ', 'REI', 'REN', 'RBN', 'RLC', 'RSR', 'RARI', 'RNDR'
  ]);

  // Cross-exchange tokenized equity / RWA lookup candidates (OKX `X...`, Bitget `R...`, Gate `...G`, MEXC `...ON`, Binance `...B`)
  const crossStockCandidates: string[] = [];
  if ((rawClean.startsWith('X') || rawClean.startsWith('R')) && rawClean.length >= 3 && !CRYPTO_PRESERVE.has(rawClean)) {
    const stripped = rawClean.slice(1);
    crossStockCandidates.push(`${stripped}B`, stripped);
    if (stripped.length >= 3 && ['X', 'U', 'O', 'L', 'W'].includes(stripped[stripped.length - 1])) {
      const inner = stripped.slice(0, -1);
      crossStockCandidates.push(`${inner}B`, inner, `R${inner}`, `X${inner}`);
    }
  } else if (rawClean.endsWith('B') && rawClean.length >= 4) {
    const inner = rawClean.slice(0, -1);
    crossStockCandidates.push(inner, `X${inner}`, `R${inner}`);
  } else if (rawClean.endsWith('G') && rawClean.length >= 4 && !['LONG', 'DOG', 'WING', 'PENG', 'KING'].includes(rawClean)) {
    const inner = rawClean.slice(0, -1);
    crossStockCandidates.push(inner, `${inner}B`, `R${inner}`, `X${inner}`);
  } else if (rawClean.endsWith('ON') && rawClean.length >= 4 && !['MOON', 'TRON', 'LEON', 'NEON', 'DRAGON', 'FLOKION'].includes(rawClean)) {
    const inner = rawClean.slice(0, -2);
    crossStockCandidates.push(inner, `${inner}B`, `R${inner}`, `X${inner}`);
  }

  // Instant Check: Is this coin already verified in memory or localStorage?
  let initialVerified = VERIFIED_URL_CACHE.get(clean);
  if (initialVerified === '__AVATAR__') {
    initialVerified = undefined;
    VERIFIED_URL_CACHE.delete(clean);
  }
  // Absolute Priority: If an explicit verified HD asset exists (e.g. BREV, PIEVERSE, BASED), NEVER use old cached URLs!
  const hasExplicit = EXPLICIT_OFFICIAL_LOGOS[clean] || EXPLICIT_OFFICIAL_LOGOS[origSymbol];
  if (hasExplicit) {
    initialVerified = hasExplicit;
  }

  const [errorLevel, setErrorLevel] = useState<number>(0);
  const prevCleanRef = React.useRef(clean);

  // Strict Symbol Isolation: ONLY reset state if the coin symbol ACTUALLY changed!
  // Parent re-renders or ticker/balance updates NEVER reset errorLevel or cause flickering!
  React.useEffect(() => {
    if (prevCleanRef.current !== clean) {
      prevCleanRef.current = clean;
      setErrorLevel(0);
    }
  }, [clean]);

  // Reactive listener: only re-render if this specific coin does not yet have a verified logo
  const [, setMasterLogoVersion] = useState(0);
  React.useEffect(() => {
    if (VERIFIED_URL_CACHE.has(clean) || Object.keys(LIVE_MASTER_LOGOS).length > 0) return;
    const onLoaded = () => {
      if (!VERIFIED_URL_CACHE.has(clean)) {
        setMasterLogoVersion((v) => v + 1);
      }
    };
    logoLoadedListeners.add(onLoaded);
    return () => {
      logoLoadedListeners.delete(onLoaded);
    };
  }, [clean]);

  const binanceUrl =
    BINANCE_OFFICIAL_LOGOS[origSymbol] ||
    BINANCE_OFFICIAL_LOGOS[clean] ||
    BINANCE_OFFICIAL_LOGOS[rawClean];

  let variantBinanceUrl: string | undefined;
  if (!binanceUrl) {
    for (const cand of crossStockCandidates) {
      if (BINANCE_OFFICIAL_LOGOS[cand]) {
        variantBinanceUrl = BINANCE_OFFICIAL_LOGOS[cand];
        break;
      }
    }
  }

  // Support 2X, 3X, 4X, 5X, 10X (e.g. SKHYNIX5X -> SKHYNIX) and composite tokens like GOLDXAUT -> XAUT
  let etfBase: string | null = etfCandidate && etfCandidate[1].length >= 2 ? etfCandidate[1] : null;
  if (!etfBase && clean.includes('GOLD') && clean.includes('XAUT')) {
    etfBase = 'XAUT';
  }
  const etfLower = etfBase ? etfBase.toLowerCase() : '';

  let cmcId =
    CMC_COIN_IDS[origSymbol] ||
    DYNAMIC_CMC_MAP[origSymbol] ||
    CMC_COIN_IDS[clean] ||
    DYNAMIC_CMC_MAP[clean] ||
    CMC_COIN_IDS[rawClean] ||
    DYNAMIC_CMC_MAP[rawClean];
  if (!cmcId && etfBase) {
    cmcId = CMC_COIN_IDS[etfBase] || DYNAMIC_CMC_MAP[etfBase];
  }
  if (!cmcId) {
    for (const cand of crossStockCandidates) {
      cmcId = CMC_COIN_IDS[cand] || DYNAMIC_CMC_MAP[cand];
      if (cmcId) break;
    }
  }

  let explicitUrl =
    EXPLICIT_OFFICIAL_LOGOS[origSymbol] ||
    EXPLICIT_OFFICIAL_LOGOS[clean] ||
    EXPLICIT_OFFICIAL_LOGOS[rawClean];
  if (!explicitUrl && etfBase) {
    explicitUrl = EXPLICIT_OFFICIAL_LOGOS[etfBase];
  }
  if (!explicitUrl) {
    for (const cand of crossStockCandidates) {
      if (EXPLICIT_OFFICIAL_LOGOS[cand]) {
        explicitUrl = EXPLICIT_OFFICIAL_LOGOS[cand];
        break;
      }
    }
  }

  // 24-Hour Autonomous Master Harvester 0ms lookup across all 9 exchanges
  const masterHarvesterUrl =
    LIVE_MASTER_LOGOS[origSymbol] ||
    LIVE_MASTER_LOGOS[clean] ||
    LIVE_MASTER_LOGOS[rawClean];

  const exKey = exchange ? `${exchange.toLowerCase()}:${lower}` : null;
  const primaryExLogo = exKey ? LIVE_MASTER_LOGOS[exKey] : null;
  const siblingLogos = [
    LIVE_MASTER_LOGOS[`bitget:${lower}`],
    LIVE_MASTER_LOGOS[`gateio:${lower}`],
    LIVE_MASTER_LOGOS[`binance:${lower}`],
    LIVE_MASTER_LOGOS[`mexc:${lower}`],
    LIVE_MASTER_LOGOS[`kucoin:${lower}`],
    LIVE_MASTER_LOGOS[`bybit:${lower}`],
    LIVE_MASTER_LOGOS[`okx:${lower}`],
  ].filter(Boolean) as string[];

  const etfLogo = etfBase
    ? EXPLICIT_OFFICIAL_LOGOS[etfBase] ||
      BINANCE_OFFICIAL_LOGOS[etfBase] ||
      LIVE_MASTER_LOGOS[etfBase] ||
      (exKey && etfLower ? LIVE_MASTER_LOGOS[`${exchange!.toLowerCase()}:${etfLower}`] : null) ||
      LIVE_MASTER_LOGOS[`gateio:${etfLower}`] ||
      LIVE_MASTER_LOGOS[`binance:${etfLower}`]
    : null;

  const ex = exchange ? exchange.toLowerCase() : '';
  const exchangeCdnUrls: string[] = [];
  if (ex === 'binance' && binanceUrl) {
    exchangeCdnUrls.push(binanceUrl);
  }

  // 0ms Local Preloaded Asset Priority (Instant local disk load, zero network latency)
  const localCoinUrl = `/coins/${lower}.png`;
  const cleanLocalCoinUrl = clean !== rawClean ? `/coins/${clean.toLowerCase()}.png` : null;

  // Single-Source Canonical Cascade:
  // 1. Explicit verified HD override
  // 2. Master Harvester Canonical Verified Logo (from master_crypto_logos.json)
  // 3. CoinMarketCap 64x64 Official CDN
  // 4. Binance Global CDN
  // 5. Direct local preloaded static asset (/coins/{lower}.png)
  // 6. CoinCap HD CDN
  const candidateList = React.useMemo(() => {
    const rawList: (string | null | undefined)[] = [
      explicitUrl,
      masterHarvesterUrl,
      cmcId ? `https://s2.coinmarketcap.com/static/img/coins/64x64/${cmcId}.png` : null,
      binanceUrl,
      variantBinanceUrl,
      `https://public.bnbstatic.com/static/images/common/coins/${clean}.png`,
      localCoinUrl,
      cleanLocalCoinUrl,
      initialVerified && !initialVerified.includes('tradingview.com') ? initialVerified : null,
      primaryExLogo,
      logoUrl,
      ...siblingLogos,
      cmcId ? `https://s2.coinmarketcap.com/static/img/coins/128x128/${cmcId}.png` : null,
      etfLogo,
      `https://assets.coincap.io/assets/icons/${lower}@2x.png`,
    ];

    const cleanList: string[] = [];
    const seen = new Set<string>();
    for (const u of rawList) {
      if (u && typeof u === 'string' && !u.includes('tradingview.com') && !seen.has(u)) {
        seen.add(u);
        cleanList.push(u);
      }
    }
    return cleanList;
  }, [
    explicitUrl,
    localCoinUrl,
    cleanLocalCoinUrl,
    initialVerified,
    masterHarvesterUrl,
    primaryExLogo,
    cmcId,
    binanceUrl,
    variantBinanceUrl,
    clean,
    logoUrl,
    siblingLogos,
    etfLogo,
    lower,
  ]);

  const currentSrc = candidateList[errorLevel] || null;
  const isExhausted = !currentSrc || errorLevel >= candidateList.length;

  // Autonomous On-The-Fly Auto-Downloader: If an unrecognized coin has no logo, trigger backend fetch & save
  React.useEffect(() => {
    if (isExhausted && clean && !REQUESTED_MISSING_LOGOS.has(clean)) {
      REQUESTED_MISSING_LOGOS.add(clean);
      const exParam = exchange ? `&exchange=${encodeURIComponent(exchange)}` : '';
      fetch(`/api/rankings/harvest-missing?symbol=${encodeURIComponent(clean)}${exParam}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.logoUrl) {
            saveVerifiedToStorage(clean, data.logoUrl);
            setErrorLevel(0);
          }
        })
        .catch(() => {});
    }
  }, [isExhausted, clean, exchange]);

  if (isExhausted) {
    // Institutional Neutral Fallback: Clean circular coin emblem (ZERO fake letter pills / text badges!)
    return (
      <div
        className={`rounded-full border border-background-200/90 bg-background-200/50 flex items-center justify-center shrink-0 select-none text-foreground-400 shadow-xs ${imgSizeMap[size]} ${className}`}
        title={clean}
      >
        <svg className="w-3.5 h-3.5 text-foreground-400/80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v10M9 9.5h6M9 14.5h6" />
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 shadow-xs bg-background-200/30 ${imgSizeMap[size]} ${className}`}>
      <img
        key={`${clean}-${currentSrc || errorLevel}`}
        src={currentSrc}
        alt={alt || `${clean} logo`}
        className="w-full h-full object-contain"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          (e.currentTarget as HTMLElement).style.visibility = 'visible';
          if (currentSrc) {
            saveVerifiedToStorage(clean, currentSrc);
          }
        }}
        onError={() => {
          if (currentSrc) DEAD_URL_CACHE.add(currentSrc);
          setErrorLevel((prev) => prev + 1);
        }}
      />
    </div>
  );
}

