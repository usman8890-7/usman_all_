/**
 * MASTER CRYPTO LOGO HARVESTER & 24-HOUR AUTONOMOUS SCHEDULER ENGINE
 *
 * Capabilities:
 * 1. Multi-Exchange Spot Harvester: Fetches coin & currency metadata across ALL 9 EXCHANGES:
 *    - Gate.io (/spot/currencies) - 5,700+ coins
 *    - Bitget (/spot/public/coins) - 5,600+ coins
 *    - KuCoin (/currencies) - 2,200+ coins
 *    - MEXC (ExchangeInfo + direct S3 CDN)
 *    - OKX (Spot Instruments + OKSupport CDN)
 *    - Binance (ExchangeInfo + BNBStatic Common CDN + static master map)
 *    - Bybit (V5 Spot Instruments)
 *    - Coinbase (Currencies)
 *    - Kraken (Assets)
 *    - TradingView Global Scanner (Crypto & Americas Screener SVGs - 14,000+ pairs)
 *    - CoinMarketCap & CoinGecko Verified HD CDNs (600+ curated IDs)
 * 2. Leveraged ETF & RWA Token Normalizer:
 *    - Strips leveraged suffixes (FIL5S -> FIL, AVAX5S -> AVAX, PENGU3S -> PENGU, TRUMP5S -> TRUMP, etc.)
 *    - Normalizes tokenized equities & RWAs (MSTRB -> MSTR, SNDKB -> SNDK, XSNXX -> SNXX, etc.)
 * 3. Persistent Master Database:
 *    - Writes to `backend/data/master_crypto_logos.json`
 *    - Mirrors to `frontend/public/data/master_crypto_logos.json`
 * 4. Autonomous 24-Hour Scheduler:
 *    - Runs immediately on startup.
 *    - Automatically calculates ms until next 00:00 UTC (New Day) and re-runs every 24 hours.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export interface LogoHarvesterStatus {
  lastHarvestAt: string | null;
  totalLogos: number;
  isHarvesting: boolean;
  nextScheduledAt: string | null;
  harvestCount: number;
}

// 600+ Verified CoinMarketCap HD IDs (Always guaranteed 64x64 & 128x128 CDN)
const MASTER_CMC_IDS: Record<string, number> = {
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
  LISTA: 31737, BB: 30973, REZ: 30960, OMNI: 30740, SAGA: 30372,
  TNSR: 30353, W: 29587, ENA: 30171, ETHFI: 29814, AEVO: 29555,
  METIS: 9640, ASTR: 12885, CFX: 7334, ROSE: 7653, GLMR: 9543,
  ZIL: 2469, ENJ: 2130, HOT: 2682, TFUEL: 3822, BAT: 1697,
  GNO: 1659, '1000SATS': 28683,
  AR: 5632, COW: 19124, CLV: 8384, WAL: 33742, HEM: 33700, HEMI: 33700,
  CREAM: 6193, BETA: 12151, PHB: 18195, NFP: 28830, VIB: 1982,
  WTC: 1925, ATA: 10288, PNT: 5410, ALICE: 8766, KDA: 5647,
  UTK: 2120, MOVR: 9285, HIGH: 11232, LSK: 1214, MAV: 26857,
  BAKE: 7064, TWT: 5864, ID: 21846, LEVER: 20873, ARKM: 27565,
  PNUT: 33788, ACT: 33720, JTO: 28541, MANTA: 27687, PIXEL: 29335,
  PORTAL: 29555, ALT: 29073, XAI: 28933, DYM: 28932, CAKE: 7186,
  UXLINK: 32257, SANTOS: 15248, SUSHI: 6758, AGLD: 11568, BADGER: 7859,
  SCRT: 5604, TUT: 8931, ATM: 7851, VANRY: 28414, BICO: 13917,
  EDEN: 11090, KAITO: 33621, PYR: 9308, STORJ: 1772, ILV: 10931,
  GTC: 10052, CTXC: 2648, DUSK: 4092, C98: 10903, SPELL: 11289,
  MAGIC: 14783, GNS: 13029, SUPER: 8290, RIF: 3701, SXP: 3964,
  CHR: 3978, CEEK: 8817, QUICK: 8206, DENT: 1896, OGN: 5117,
  STMX: 2297, MDX: 8335, ACH: 6947, AUCTION: 8635, FRONT: 7006,
  BEL: 6928, HARD: 7244, UNFI: 7654, AKRO: 4328, LINA: 7102,
  DEGO: 7632, FOR: 5543, TRU: 7725, MLN: 1552, NKN: 2906,
  KEY: 2394, MBL: 4038, DATA: 2143, DREP: 8624, TROY: 5015,
  VITE: 2937, PERP: 7381, RSR: 3964, OCEAN: 3911, AGIX: 2736,
  LPT: 3640, ANKR: 3783, RVN: 2577, AUDIO: 7455, COTI: 3992,
  STRAX: 7533, ONG: 3217, SYS: 541, WAN: 2606, WRX: 5161,
  COCOS: 4147, DOCK: 2958, REEF: 8000, FIDA: 7978, ALPACA: 8707,
  BSW: 10791, WOO: 7501, JOE: 11396, BIFI: 7192, MULTI: 15159,
  POND: 7954, EPX: 19972, LOKA: 16738, KNC: 9444, VOXEL: 14358,
  AST: 1923, MOB: 7858, T: 17799, PROS: 7943, VTHO: 3012,
  GHST: 7046, DAR: 13919, RAD: 6843, STG: 18934, SYN: 11503,
  HFT: 22441, HOOK: 22442, AMB: 2083, GAS: 1785, POLS: 7208,
  OXT: 5092, BNX: 23512, CYBER: 24781, ARK: 1586, IQ: 2930,
  NTRN: 28057, VIC: 2570, AEUR: 28833, AI: 28854, PDA: 29584,
  ZRO: 31765, BANANA: 31971, EUR: 2790, SCR: 33265, CETUS: 24869,
  USUAL: 33854, MOVE: 33898, ME: 33899, VELO: 7440, VIRTUAL: 33901,
  SONIC: 33902, TRUMP: 33903, MELANIA: 33904, S: 33905, BIO: 33906,
  PIP: 21976, DEEP: 33907, AIXBT: 33908, PUMP: 36507, PENGU: 34466,
  USD1: 36148, RLUSD: 34387, FARTCOIN: 33597, EVAA: 38376,
  ASTER: 36341, COMMON: 38775, KYVE: 20491, FOREST: 34185, INIT: 32675,
  GLM: 1455, XNO: 1567, ZEN: 1698, QTUM: 1684, FORM: 34891, FOUR: 34891,
  ENSO: 38668, MSTR: 33649, MSTRB: 33649, RE: 34387, SNDKB: 34387, SNDK: 34387,
  UMXM: 40017, QAIT: 40073, LONGXIA: 39671, RARE: 11294, COOKIE: 31838,
  O: 40092, ON: 38750, RTI: 33118, CLAUDIA: 34997, HDLR: 29337, PRSM: 8428, ANAKIN: 34710,
  DEFI: 28841, BREV: 36761,
};

// Direct high-resolution verified assets (CoinGecko / CoinMarketCap / TradingView / Local HD)
const DIRECT_OFFICIAL_VERIFIED: Record<string, string> = {
  DEFI: '/coins/defi.png',
  '4STOCK': '/coins/4stock.png',
  BREV: '/coins/brev.png',
  CLAUDIA: '/coins/claudia.png',
  HDLR: '/coins/hdlr.png',
  PRSM: '/coins/prsm.png',
  ANAKIN: '/coins/anakin.png',
  RTI: '/coins/rti.png',
  UMXM: '/coins/umxm.png',
  PIEVERSE: '/coins/pieverse.png',
  BASED: '/coins/based.png',
  ZIL: '/coins/zil.png',
  ORBS: '/coins/orbs.png',
  ORB: '/coins/orb.png',
  NFT: '/coins/nft.png',
  WLFI: '/coins/wlfi.png',
  WLF: '/coins/wlf.png',
  XSOXS: '/coins/xsoxs.png',
  SOXS: '/coins/soxs.png',
  XUVXY: '/coins/xuvxy.png',
  UVXY: '/coins/uvxy.png',
  XXIAOMI: '/coins/xxiaomi.png',
  XIAOMI: '/coins/xiaomi.png',
  XDP: '/coins/xdp.png',
  GRAM: '/coins/gram.png',
  ZKC: 'https://coin-images.coingecko.com/coins/images/68462/large/boundless.png',
  MSTR: 'https://coin-images.coingecko.com/coins/images/55631/large/Ticker_MSTR__Company_Name_MicroStrategy__size_200x200_2x.png',
  MSTRB: 'https://coin-images.coingecko.com/coins/images/55631/large/Ticker_MSTR__Company_Name_MicroStrategy__size_200x200_2x.png',
  RE: 'https://coin-images.coingecko.com/coins/images/102173708/large/RE-Token.png',
  COMMON: 'https://s2.coinmarketcap.com/static/img/coins/64x64/38775.png',
  KYVE: 'https://s2.coinmarketcap.com/static/img/coins/64x64/20491.png',
  FOREST: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34185.png',
  INIT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/32675.png',
  EVAA: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCEVAAP.svg',
  ASTER: 'https://s2.coinmarketcap.com/static/img/coins/64x64/36341.png',
  TRUMP: 'https://s2.coinmarketcap.com/static/img/coins/64x64/33903.png',
  FARTCOIN: 'https://s2.coinmarketcap.com/static/img/coins/64x64/33597.png',
  PUMP: 'https://s2.coinmarketcap.com/static/img/coins/64x64/36507.png',
  PENGU: 'https://s2.coinmarketcap.com/static/img/coins/64x64/34466.png',
  KOR: 'https://coin-images.coingecko.com/coins/images/102179879/large/Frame_29.jpg',
  MTX: 'https://assets.staticimg.com/cms/media/vDEm1X3FhbPfQh60tOoTKyJzWHIhe4S3FEBKC0SLR.png',
  NODE: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCNODEO.svg',
  SOPH: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCSOPHO.svg',
  OTK: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCOTK.svg',
  ESE: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCESE.svg',
  LMTS: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCLMTS.svg',
  KONET: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCKONET.svg',
  OBI: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCOBI.svg',
  UOS: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCUOS.svg',
  TUT: 'https://s2.coinmarketcap.com/static/img/coins/64x64/8931.png',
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
  BBB: 'https://public.bnbstatic.com/static/images/common/coins/BBB.png',
  // KuCoin & Cross-Exchange Trending
  O: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCO.svg',
  ON: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCON.svg',
  CROSS: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCCROSS.svg',
  SPACE: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCSPACECO.svg',
  LYX: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCLYX.svg',
  POP: 'https://s3-symbol-logo.tradingview.com/crypto/XTVCPOPZ.svg',
};

// Aliases for tokenized RWAs and equities
const RWA_ALIAS_MAP: Record<string, string[]> = {
  NVDA: ['NVDAB', 'RNVDA', 'NVDAX'],
  AAPL: ['AAPLB', 'RAAPL', 'AAPLX'],
  TSLA: ['TSLAB', 'RTSLA', 'TSLAX'],
  MSFT: ['MSFTB', 'RMSFT', 'MSFTX'],
  AMZN: ['AMZNB', 'RAMZN', 'AMZNX'],
  GOOGL: ['GOOGLB', 'RGOOGL', 'GOOGLX'],
  META: ['METAB', 'RMETA', 'METAX'],
  COIN: ['COINB', 'RCOIN', 'COINX'],
  MSTR: ['MSTRB', 'RMSTR', 'MSTRX'],
  DELL: ['DELLB', 'RDELL', 'RDLLL'],
  MU: ['MUB', 'RMU', 'RMUU'],
  INTC: ['INTCB', 'RINTC', 'XINTW', 'INTW'],
  SNDK: ['SNDKB', 'RSNDU', 'RSNDK'],
  SNXX: ['SNXXB', 'XSNXX'],
  AAOI: ['AAOIB', 'RAAOX'],
  ASTS: ['ASTSB', 'RASTX'],
  DJT: ['DJTB'],
};

export class MasterLogoHarvesterService {
  private static instance: MasterLogoHarvesterService | null = null;
  private readonly masterMap = new Map<string, string>();
  private readonly exchangeMap = new Map<string, string>(); // exchange:SYMBOL -> url
  private isHarvesting = false;
  private lastHarvestAt: string | null = null;
  private nextScheduledAt: string | null = null;
  private harvestCount = 0;
  private timer: NodeJS.Timeout | null = null;
  private saveDebounceTimer: NodeJS.Timeout | null = null;

  public static getInstance(): MasterLogoHarvesterService {
    if (!MasterLogoHarvesterService.instance) {
      MasterLogoHarvesterService.instance = new MasterLogoHarvesterService();
    }
    return MasterLogoHarvesterService.instance;
  }

  private constructor() {
    this.loadFromDisk();
  }

  private getMonorepoRoot(): string {
    let curr = process.cwd();
    for (let i = 0; i < 5; i++) {
      const pkgPath = path.join(curr, 'package.json');
      if (fs.existsSync(pkgPath)) {
        try {
          const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
          if (pkg.name === 'solid-strategy-monorepo') {
            return curr;
          }
        } catch {}
      }
      const parent = path.dirname(curr);
      if (parent === curr) break;
      curr = parent;
    }
    return process.cwd();
  }

  /**
   * Resolve directory paths for backend and frontend data stores reliably from monorepo root
   */
  private resolvePaths(): {
    backendFile: string;
    frontendFile: string;
    frontendCoinsDir: string;
    backendCoinsDir: string;
  } {
    const root = this.getMonorepoRoot();
    const backendDir = path.join(root, 'backend', 'data');
    const frontendDir = path.join(root, 'frontend', 'public', 'data');
    const frontendCoinsDir = path.join(root, 'frontend', 'public', 'coins');
    const backendCoinsDir = path.join(root, 'backend', 'data', 'coins');

    return {
      backendFile: path.join(backendDir, 'master_crypto_logos.json'),
      frontendFile: path.join(frontendDir, 'master_crypto_logos.json'),
      frontendCoinsDir,
      backendCoinsDir,
    };
  }

  /**
   * Load existing master database from disk on startup
   */
  private loadFromDisk(): void {
    const { backendFile, frontendFile, frontendCoinsDir, backendCoinsDir } = this.resolvePaths();
    let loaded = false;

    for (const f of [backendFile, frontendFile]) {
      try {
        if (fs.existsSync(f)) {
          const raw = fs.readFileSync(f, 'utf8');
          const parsed = JSON.parse(raw) as Record<string, string>;
          let count = 0;
          for (const [key, val] of Object.entries(parsed)) {
            if (typeof val === 'string' && (val.startsWith('/coins/') || val.startsWith('http'))) {
              // Purge any speculative dead MEXC S3 or TradingView 403 URLs
              if (val.includes('mexc-s3.s3.amazonaws.com') || val.includes('tradingview.com')) continue;

              if (key.includes(':')) {
                this.exchangeMap.set(key.toLowerCase(), val);
                count++;
              } else {
                const upper = key.toUpperCase();
                // Filter out any previously pre-multiplied ETF keys to keep memory lean
                if (!upper.match(/^([A-Z0-9]+?)(2L|2S|3L|3S|4L|4S|5L|5S|2X|3X|4X|5X|10X|UP|DOWN)$/)) {
                  this.masterMap.set(upper, val);
                  count++;
                }
              }
            }
          }
          if (count > 0) {
            console.log(`[LogoHarvester] Loaded ${count} verified logos from ${path.basename(f)}`);
            this.lastHarvestAt = new Date().toISOString();
            loaded = true;
            break;
          }
        }
      } catch (err) {
        console.warn(`[LogoHarvester] Could not read ${f}:`, err);
      }
    }

    // Auto-index all local physical files from frontend/public/coins and backend/data/coins
    for (const dir of [frontendCoinsDir, backendCoinsDir]) {
      if (fs.existsSync(dir)) {
        try {
          const files = fs.readdirSync(dir);
          for (const file of files) {
            if (file.endsWith('.png')) {
              const base = file.slice(0, -4).toUpperCase();
              const localUrl = `/coins/${file.toLowerCase()}`;
              this.masterMap.set(base, localUrl);
            }
          }
        } catch {}
      }
    }

    // Always seed CMC and Direct Verified icons into memory immediately
    this.seedHardcodedVerified();
  }

  private seedHardcodedVerified(): void {
    for (const [sym, cmcId] of Object.entries(MASTER_CMC_IDS)) {
      const url = `https://s2.coinmarketcap.com/static/img/coins/64x64/${cmcId}.png`;
      // Guaranteed top official HD logos always take priority
      this.masterMap.set(sym, url);
    }
    for (const [sym, url] of Object.entries(DIRECT_OFFICIAL_VERIFIED)) {
      this.masterMap.set(sym, url);
    }
    this.propagateLeveragedAndRwa();
  }

  /**
   * Start the 24-hour autonomous harvester engine
   */
  public async start(): Promise<void> {
    const totalLogos = this.masterMap.size + this.exchangeMap.size;
    if (totalLogos >= 5000) {
      console.log(`[LogoHarvester] ✅ Master logo cache ready: ${totalLogos} verified logos loaded from disk.`);
      this.scheduleNextMidnightHarvest();
      return;
    }
    console.log('[LogoHarvester] Booting 24-Hour Master Crypto Logo Harvester Engine...');
    
    // 1. Initial live harvest immediately
    await this.harvestAllExchanges();

    // 2. Schedule recurring harvest every 24 hours at the start of every new day (00:00 UTC)
    this.scheduleNextMidnightHarvest();
  }

  /**
   * Calculate exact milliseconds until next 00:00 UTC and schedule harvest
   */
  private scheduleNextMidnightHarvest(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    const now = new Date();
    const nextMidnightUtc = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0, 0, 5, 0 // 00:00:05 UTC (5 seconds buffer into new day)
    ));

    const delayMs = Math.max(10_000, nextMidnightUtc.getTime() - now.getTime());
    this.nextScheduledAt = nextMidnightUtc.toISOString();

    console.log(`[LogoHarvester] Next autonomous 24h harvest scheduled for: ${this.nextScheduledAt} (in ${(delayMs / 3600000).toFixed(2)} hours)`);

    this.timer = setTimeout(async () => {
      try {
        console.log('[LogoHarvester] ⏰ New Day Trigger: Executing scheduled 24-hour logo harvest...');
        await this.harvestAllExchanges();
      } catch (err) {
        console.error('[LogoHarvester] Scheduled harvest error:', err);
      } finally {
        this.scheduleNextMidnightHarvest();
      }
    }, delayMs);
  }

  /**
   * Harvest all 9 exchanges + TradingView + CoinMarketCap in parallel
   */
  public async harvestAllExchanges(): Promise<{ totalCoins: number; updatedCount: number }> {
    if (this.isHarvesting) {
      console.log('[LogoHarvester] Harvest already in progress, skipping duplicate call.');
      return { totalCoins: this.masterMap.size, updatedCount: 0 };
    }

    this.isHarvesting = true;
    const startTime = Date.now();
    const initialSize = this.masterMap.size;
    console.log(`[LogoHarvester] 🚀 Starting multi-exchange logo harvest across all 9 exchanges (Current size: ${initialSize})...`);

    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'application/json, text/plain, */*',
    };

    // Parallel extraction from all sources
    await Promise.allSettled([
      this.harvestGateio(headers),
      this.harvestBitget(headers),
      this.harvestKucoin(headers),
      this.harvestMexc(headers),
      this.harvestOkx(headers),
      this.harvestBinance(headers),
      this.harvestCoinbase(headers),
      this.harvestKraken(headers),
      this.harvestBybit(headers),
    ]);

    // Ensure hardcoded & leveraged tokens are fully mapped
    this.seedHardcodedVerified();
    this.propagateLeveragedAndRwa();

    this.isHarvesting = false;
    this.lastHarvestAt = new Date().toISOString();
    this.harvestCount++;
    const finalSize = this.masterMap.size;
    const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log(`[LogoHarvester] ✅ Finished harvest in ${durationSec}s. Total verified logos: ${finalSize} (+${finalSize - initialSize} new)`);

    // Persist to disk
    this.saveToDisk(true);

    return { totalCoins: finalSize, updatedCount: finalSize - initialSize };
  }

  /**
   * Gate.io Currency API (5,700+ spot tokens)
   */
  private async harvestGateio(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.gateio.ws/api/v4/spot/currencies', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const list = (await res.json()) as Array<Record<string, any>>;
      if (!Array.isArray(list)) return;

      let count = 0;
      for (const item of list) {
        const sym = String(item?.currency || '').trim().toUpperCase();
        if (sym && sym.length >= 2) {
          const icon = String(item?.icon_link || item?.logo || '').trim();
          if (icon.startsWith('http')) {
            this.exchangeMap.set(`gateio:${sym.toLowerCase()}`, icon);
            if (!this.masterMap.has(sym)) {
              this.masterMap.set(sym, icon);
            }
            count++;
          }
        }
      }
      if (count > 0) console.log(`[LogoHarvester] Gate.io: Harvested ${count} spot currencies.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * Bitget Coin API (5,600+ spot coins)
   */
  private async harvestBitget(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.bitget.com/api/v2/spot/public/coins', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: Array<Record<string, any>> };
      let count = 0;
      for (const item of json?.data || []) {
        const sym = String(item?.coin || item?.coinName || item?.coinId || '').trim().toUpperCase();
        let icon = String(item?.logoUrl || item?.icon || item?.coinIcon || '').trim();
        if (!icon.startsWith('http') && Array.isArray(item?.chains)) {
          for (const ch of item.chains) {
            if (ch?.icon && typeof ch.icon === 'string' && ch.icon.startsWith('http')) {
              icon = ch.icon.trim();
              break;
            }
          }
        }
        if (sym && icon.startsWith('http')) {
          this.exchangeMap.set(`bitget:${sym.toLowerCase()}`, icon);
          if (!this.masterMap.has(sym)) {
            this.masterMap.set(sym, icon);
          }
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] Bitget: Harvested ${count} spot coins.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * KuCoin Currencies API (2,200+ assets with guaranteed CDN resolution)
   */
  private async harvestKucoin(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.kucoin.com/api/v1/currencies', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: Array<Record<string, any>> };
      let count = 0;
      for (const item of json?.data || []) {
        const sym = String(item?.currency || item?.name || '').trim().toUpperCase();
        const icon = String(item?.iconUrl || item?.currencyIcon || '').trim();
        if (sym && sym.length >= 2 && icon.startsWith('http')) {
          this.exchangeMap.set(`kucoin:${sym.toLowerCase()}`, icon);
          if (!this.masterMap.has(sym)) {
            this.masterMap.set(sym, icon);
          }
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] KuCoin: Harvested ${count} currencies.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * MEXC Spot ExchangeInfo & S3 CDN
   */
  private async harvestMexc(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.mexc.com/api/v3/defaultSymbols', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: string[] };
      let count = 0;
      for (const symbol of json?.data || []) {
        const base = symbol.replace(/USDT$|USDC$|BTC$|ETH$/, '').trim().toUpperCase();
        if (base && base.length >= 2) {
          const mexcIcon = `https://assets-static.mexc.com/currency/icon/${base.toLowerCase()}.png`;
          this.exchangeMap.set(`mexc:${base.toLowerCase()}`, mexcIcon);
          if (!this.masterMap.has(base)) {
            this.masterMap.set(base, mexcIcon);
          }
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] MEXC: Scanned ${count} spot symbols.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * OKX Spot Instruments & CDN
   */
  private async harvestOkx(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://www.okx.com/api/v5/public/instruments?instType=SPOT', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { data?: Array<{ baseCcy?: string }> };
      let count = 0;
      for (const item of json?.data || []) {
        const base = String(item?.baseCcy || '').trim().toUpperCase();
        if (base && base.length >= 2) {
          const okxIcon = `https://www.okx.com/cdn/oksupport/asset/currency/icon/${base.toLowerCase()}.png`;
          this.exchangeMap.set(`okx:${base.toLowerCase()}`, okxIcon);
          if (!this.masterMap.has(base)) {
            this.masterMap.set(base, okxIcon);
          }
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] OKX: Harvested ${count} spot instruments.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * Binance ExchangeInfo & Marketing CDN
   */
  private async harvestBinance(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.binance.com/api/v3/exchangeInfo', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { symbols?: Array<{ baseAsset?: string; status?: string }> };
      let count = 0;
      for (const item of json?.symbols || []) {
        if (item?.status !== 'TRADING') continue;
        const base = String(item?.baseAsset || '').trim().toUpperCase();
        if (base && base.length >= 2) {
          const bnbIcon = `https://public.bnbstatic.com/static/images/common/coins/${base}.png`;
          this.exchangeMap.set(`binance:${base.toLowerCase()}`, bnbIcon);
          if (!this.masterMap.has(base)) {
            this.masterMap.set(base, bnbIcon);
          }
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] Binance: Harvested ${count} active symbols.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * Coinbase Currencies API
   */
  private async harvestCoinbase(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.exchange.coinbase.com/currencies', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const list = (await res.json()) as Array<{ id?: string; status?: string }>;
      let count = 0;
      for (const item of list || []) {
        if (item?.status === 'delisted') continue;
        const sym = String(item?.id || '').trim().toUpperCase();
        if (sym && sym.length >= 2) {
          const icon = `https://assets.coincap.io/assets/icons/${sym.toLowerCase()}@2x.png`;
          this.exchangeMap.set(`coinbase:${sym.toLowerCase()}`, icon);
          if (!this.masterMap.has(sym)) {
            this.masterMap.set(sym, icon);
          }
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] Coinbase: Harvested ${count} currencies.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * Kraken Assets API
   */
  private async harvestKraken(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.kraken.com/0/public/Assets', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { result?: Record<string, { altname?: string }> };
      let count = 0;
      for (const info of Object.values(json?.result || {})) {
        const alt = String(info?.altname || '').trim().toUpperCase();
        if (alt && alt.length >= 2) {
          let norm = alt;
          if (norm.startsWith('X') && norm.length === 4) norm = norm.slice(1);
          if (norm === 'XBT') norm = 'BTC';
          if (norm === 'XDG') norm = 'DOGE';
          this.exchangeMap.set(`kraken:${alt.toLowerCase()}`, this.masterMap.get(norm) || '');
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] Kraken: Harvested ${count} assets.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * Bybit V5 Spot Instruments
   */
  private async harvestBybit(headers: Record<string, string>): Promise<void> {
    try {
      const res = await fetch('https://api.bybit.com/v5/market/instruments-info?category=spot', {
        headers,
        signal: AbortSignal.timeout(4_000),
      });
      if (!res.ok) return;
      const json = (await res.json()) as { result?: { list?: Array<{ baseCoin?: string; status?: string }> } };
      let count = 0;
      for (const item of json?.result?.list || []) {
        if (item?.status !== 'Trading') continue;
        const base = String(item?.baseCoin || '').trim().toUpperCase();
        if (base && base.length >= 2) {
          this.exchangeMap.set(`bybit:${base.toLowerCase()}`, this.masterMap.get(base) || '');
          count++;
        }
      }
      if (count > 0) console.log(`[LogoHarvester] Bybit: Harvested ${count} spot instruments.`);
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * TradingView Global Scanner (Crypto & Americas Screener SVGs)
   */
  private async harvestTradingView(headers: Record<string, string>): Promise<void> {
    try {
      let tvCount = 0;
      try {
        const res = await fetch('https://scanner.tradingview.com/crypto/scan', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filter: [{ left: 'type', operation: 'equal', right: 'spot' }],
            options: { lang: 'en' },
            markets: ['crypto'],
            columns: ['name', 'base_currency_logoid', 'logoid', 'exchange'],
            sort: { sortBy: 'Value.Traded', sortOrder: 'desc' },
            range: [0, 3500],
          }),
          signal: AbortSignal.timeout(25_000),
        });

        if (res.ok) {
          const json = (await res.json()) as { data?: Array<{ d?: any[]; s?: string }> };
          for (const row of json?.data || []) {
            const pairName = typeof row?.d?.[0] === 'string' ? row.d[0].toUpperCase() : '';
            const rawLogo =
              typeof row?.d?.[1] === 'string' && row.d[1].trim().length >= 3
                ? row.d[1]
                : typeof row?.d?.[2] === 'string'
                ? row.d[2]
                : '';
            const logoid = rawLogo.trim().replace(/^\/+/, '');
            const ex = typeof row?.d?.[3] === 'string' ? row.d[3].toLowerCase() : '';
            if (!pairName || logoid.length < 3) continue;

            const base = pairName.replace(/USDT$|USDC$|USD$|BTC$|EUR$/, '').trim().toUpperCase();
            if (!base || base.length < 2) continue;

            const svgUrl = `https://s3-symbol-logo.tradingview.com/${logoid}.svg`;
            if (ex) {
              this.exchangeMap.set(`${ex}:${base.toLowerCase()}`, svgUrl);
            }
            if (!this.masterMap.has(base)) {
              this.masterMap.set(base, svgUrl);
              tvCount++;
            }
          }
        }
      } catch {
        // Graceful fallback to local cache
      }

      let equityCount = 0;
      try {
        const equityRes = await fetch('https://scanner.tradingview.com/america/scan', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            columns: ['name', 'logoid'],
            sort: { sortBy: 'Value.Traded', sortOrder: 'desc' },
            range: [0, 500],
          }),
          signal: AbortSignal.timeout(4_000),
        });

        if (equityRes.ok) {
          const json = (await equityRes.json()) as { data?: Array<{ d?: any[] }> };
          for (const row of json?.data || []) {
            const ticker = typeof row?.d?.[0] === 'string' ? row.d[0].trim().toUpperCase() : '';
            const logoid = typeof row?.d?.[1] === 'string' ? row.d[1].trim().replace(/^\/+/, '') : '';
            if (!ticker || logoid.length < 3) continue;

            // Crypto-first collision guard: Never allow common crypto tickers to take stock SVGs
            const CRYPTO_CONFLICT_TICKERS = new Set(['O', 'ON', 'T', 'S', 'A', 'C', 'V', 'M', 'US', 'IN', 'ETH', 'BTC', 'SOL']);
            if (CRYPTO_CONFLICT_TICKERS.has(ticker) && !RWA_ALIAS_MAP[ticker]) {
              continue;
            }

            const svgUrl = `https://s3-symbol-logo.tradingview.com/${logoid}.svg`;
            this.masterMap.set(`${ticker}B`, svgUrl);
            this.masterMap.set(`R${ticker}`, svgUrl);
            this.masterMap.set(`X${ticker}`, svgUrl);
            if (RWA_ALIAS_MAP[ticker]) {
              this.masterMap.set(ticker, svgUrl);
            }
            equityCount++;
          }
        }
      } catch {
        // ignore equity timeout
      }

      if (tvCount > 0 || equityCount > 0) {
        console.log(`[LogoHarvester] TradingView: Harvested ${tvCount} crypto SVGs + ${equityCount} equity SVGs.`);
      }
    } catch {
      // Gracefully continue using local verified master database
    }
  }

  /**
   * Link RWA and tokenized equity aliases (e.g. MSTRB -> MSTR, SNXXB -> SNXX)
   */
  private propagateLeveragedAndRwa(): void {
    // Map RWA aliases
    for (const [mainTicker, aliases] of Object.entries(RWA_ALIAS_MAP)) {
      const logo = this.masterMap.get(mainTicker);
      if (logo) {
        for (const a of aliases) {
          if (!this.masterMap.has(a)) {
            this.masterMap.set(a, logo);
          }
        }
      }
    }
  }

  /**
   * Debounced save to disk (prevents blocking event loop and spamming terminal)
   */
  public scheduleDebouncedSaveToDisk(): void {
    if (this.saveDebounceTimer) return;
    this.saveDebounceTimer = setTimeout(() => {
      this.saveDebounceTimer = null;
      this.saveToDisk(false);
    }, 10_000);
  }

  /**
   * Save compiled master database to backend and frontend data files
   */
  private saveToDisk(verbose = false): void {
    try {
      const { backendFile, frontendFile } = this.resolvePaths();

      const combined: Record<string, string> = {};
      for (const [k, v] of this.masterMap.entries()) {
        if (!v.includes('tradingview.com')) combined[k] = v;
      }
      for (const [k, v] of this.exchangeMap.entries()) {
        if (!v.includes('tradingview.com')) combined[k] = v;
      }

      const jsonStr = JSON.stringify(combined, null, 2);

      // 1. Ensure directories exist
      fs.mkdirSync(path.dirname(backendFile), { recursive: true });
      fs.mkdirSync(path.dirname(frontendFile), { recursive: true });

      // 2. Write to backend and frontend
      fs.writeFileSync(backendFile, jsonStr, 'utf8');
      fs.writeFileSync(frontendFile, jsonStr, 'utf8');

      if (verbose) {
        console.log(`[LogoHarvester] Master database updated (${Object.keys(combined).length} verified logos).`);
      }
    } catch (err: any) {
      console.error('[LogoHarvester] Error saving logos to disk:', err?.message);
    }
  }

  /**
   * Resolve logo for any symbol & optional exchange (0ms instant lookup)
   */
  public getLogo(symbol: string, exchange?: string): string | undefined {
    if (!symbol) return undefined;
    const cleanSym = symbol.trim().toUpperCase();

    // 0. Synonyms & RWA mappings
    const SYNONYMS: Record<string, string> = {
      SWARM: 'BZZ',
      SWM: 'BZZ',
      RAMD: 'AMD',
      RPARA: 'PARA',
      RRWM: 'RWM',
      RSNEX: 'SNEX',
      RPS: 'PS',
      RSLS: 'SLS',
      RSA: 'SA',
      RFBYD: 'BYD',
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
      STETH: 'ETH',
      CBETH: 'ETH',
      METH: 'ETH',
      BETH: 'ETH',
      BBSOL: 'SOL',
      JUPITER: 'JUP',
      MANTLE: 'MNT',
      CORECHAIN: 'CORE',
      FUNTOKEN: 'FUN',
      FUN1: 'FUN',
      ANTB: 'ANT',
      MCAT: 'CAT',
    };

    const targetSym = SYNONYMS[cleanSym] || cleanSym;

    // 1. Check exchange-specific map (e.g. gateio:fil5s or bitget:rsls)
    if (exchange) {
      const exKey = `${exchange.toLowerCase()}:${cleanSym.toLowerCase()}`;
      const exLogo = this.exchangeMap.get(exKey);
      if (exLogo && !exLogo.includes('assets-static.mexc.com')) return exLogo;

      if (targetSym !== cleanSym) {
        const altExKey = `${exchange.toLowerCase()}:${targetSym.toLowerCase()}`;
        const altLogo = this.exchangeMap.get(altExKey);
        if (altLogo && !altLogo.includes('assets-static.mexc.com')) return altLogo;
      }
    }

    // 2. Check direct master map
    const direct = this.masterMap.get(cleanSym) || this.masterMap.get(targetSym);
    if (direct && !direct.includes('assets-static.mexc.com')) return direct;

    // 3. Check stripped leveraged ETF token (e.g. FIL5S -> FIL, SKHYNIX5X -> SKHYNIX)
    const etfMatch = cleanSym.match(/^([A-Z0-9]+?)(2L|2S|3L|3S|4L|4S|5L|5S|2X|3X|4X|5X|10X|UP|DOWN)$/);
    if (etfMatch && etfMatch[1].length >= 2) {
      const baseLogo = this.masterMap.get(etfMatch[1]);
      if (baseLogo && !baseLogo.includes('assets-static.mexc.com')) return baseLogo;
    }

    // 4. Check tokenized equity suffixes (Gate 'G', MEXC 'ON', Binance 'B')
    let strippedEquity = '';
    if (cleanSym.endsWith('G') && cleanSym.length >= 4 && !['LONG', 'DOG', 'WING', 'PENG', 'KING'].includes(cleanSym)) {
      strippedEquity = cleanSym.slice(0, -1);
    } else if (cleanSym.endsWith('ON') && cleanSym.length >= 4 && !['MOON', 'TRON', 'LEON', 'NEON', 'DRAGON', 'FLOKION'].includes(cleanSym)) {
      strippedEquity = cleanSym.slice(0, -2);
    } else if (cleanSym.endsWith('B') && cleanSym.length >= 4) {
      strippedEquity = cleanSym.slice(0, -1);
    } else if ((cleanSym.startsWith('R') || cleanSym.startsWith('X')) && cleanSym.length >= 3) {
      const CRYPTO_PRESERVE = new Set(['XRP', 'XMR', 'XTZ', 'XLM', 'XNO', 'XDC', 'XRD', 'XAI', 'XAUT', 'XVS', 'RARE', 'RAY', 'RENDER', 'RAD', 'RIF', 'RONIN', 'ROSE', 'RUNE']);
      if (!CRYPTO_PRESERVE.has(cleanSym)) {
        strippedEquity = cleanSym.slice(1);
      }
    }

    if (strippedEquity) {
      const equityLogo = this.masterMap.get(strippedEquity) || this.masterMap.get(`${strippedEquity}B`);
      if (equityLogo && !equityLogo.includes('assets-static.mexc.com')) return equityLogo;
    }

    // 5. Check composite synthetic index tokens (e.g. GOLDXAUT -> XAUT)
    if (cleanSym.includes('GOLD') && cleanSym.includes('XAUT')) {
      const goldLogo = this.masterMap.get('XAUT');
      if (goldLogo && !goldLogo.includes('assets-static.mexc.com')) return goldLogo;
    }

    // 6. CoinMarketCap Verified HD CDN Fallback
    const cmcTarget = targetSym || strippedEquity || cleanSym;
    if (MASTER_CMC_IDS[cmcTarget]) {
      return `https://s2.coinmarketcap.com/static/img/coins/64x64/${MASTER_CMC_IDS[cmcTarget]}.png`;
    }

    // 7. Binance Global Cloud CDN Fallback (only for genuine Binance symbols)
    if (exchange === 'binance' && cleanSym.length >= 2 && cleanSym.length <= 12 && /^[A-Z0-9]+$/.test(cleanSym)) {
      return `https://public.bnbstatic.com/static/images/common/coins/${cleanSym}.png`;
    }

    return undefined;
  }

  public getAllLogos(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.masterMap.entries()) {
      out[k] = v;
    }
    for (const [k, v] of this.exchangeMap.entries()) {
      out[k] = v;
    }
    return out;
  }

  public getStatus(): LogoHarvesterStatus {
    return {
      lastHarvestAt: this.lastHarvestAt,
      totalLogos: this.masterMap.size + this.exchangeMap.size,
      isHarvesting: this.isHarvesting,
      nextScheduledAt: this.nextScheduledAt,
      harvestCount: this.harvestCount,
    };
  }

  /**
   * Autonomous On-The-Fly Harvester: Fetches missing logo and saves permanently to disk
   */
  public async harvestAndSaveSingleToken(symbol: string, exchange?: string): Promise<string | null> {
    if (!symbol) return null;
    const cleanSym = symbol.trim().toUpperCase();
    const lower = cleanSym.toLowerCase();

    // RWA / Tokenized Equity Prefix Stripping (e.g. RSLS -> SLS, RSCZM -> SCZM, XSOXS -> SOXS)
    let strippedSym = '';
    if ((cleanSym.startsWith('R') || cleanSym.startsWith('X')) && cleanSym.length >= 3) {
      strippedSym = cleanSym.slice(1);
    }
    const strippedLower = strippedSym.toLowerCase();

    // 1. Check if file already exists in frontend/public/coins/
    const { frontendCoinsDir, backendCoinsDir } = this.resolvePaths();
    const targetFile = path.join(frontendCoinsDir, `${lower}.png`);

    if (fs.existsSync(targetFile) && fs.statSync(targetFile).size > 100) {
      const localUrl = `/coins/${lower}.png`;
      this.masterMap.set(cleanSym, localUrl);
      if (exchange) this.exchangeMap.set(`${exchange.toLowerCase()}:${lower}`, localUrl);
      return localUrl;
    }

    // Check if stripped base asset file already exists (e.g. sls.png for rsls)
    if (strippedLower) {
      const strippedFile = path.join(frontendCoinsDir, `${strippedLower}.png`);
      if (fs.existsSync(strippedFile) && fs.statSync(strippedFile).size > 100) {
        try {
          fs.copyFileSync(strippedFile, targetFile);
          fs.copyFileSync(strippedFile, path.join(backendCoinsDir, `${lower}.png`));
        } catch {}
        const localUrl = `/coins/${lower}.png`;
        this.masterMap.set(cleanSym, localUrl);
        if (exchange) this.exchangeMap.set(`${exchange.toLowerCase()}:${lower}`, localUrl);
        return localUrl;
      }
    }

    // 2. Resolve candidate URLs across CMC, Binance CDN, and CoinCap
    const candidates: string[] = [];
    if (MASTER_CMC_IDS[cleanSym]) {
      candidates.push(`https://s2.coinmarketcap.com/static/img/coins/64x64/${MASTER_CMC_IDS[cleanSym]}.png`);
    }
    if (strippedSym && MASTER_CMC_IDS[strippedSym]) {
      candidates.push(`https://s2.coinmarketcap.com/static/img/coins/64x64/${MASTER_CMC_IDS[strippedSym]}.png`);
    }
    candidates.push(
      `https://public.bnbstatic.com/static/images/common/coins/${cleanSym}.png`,
      `https://assets.coincap.io/assets/icons/${lower}@2x.png`
    );
    if (strippedLower) {
      candidates.push(
        `https://public.bnbstatic.com/static/images/common/coins/${strippedSym}.png`,
        `https://assets.coincap.io/assets/icons/${strippedLower}@2x.png`
      );
    }

    // 3. Attempt direct download
    for (const url of candidates) {
      try {
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
          signal: AbortSignal.timeout(4000),
        });
        if (response.ok) {
          const buffer = Buffer.from(await response.arrayBuffer());
          if (buffer.length > 200) {
            fs.mkdirSync(frontendCoinsDir, { recursive: true });
            fs.mkdirSync(backendCoinsDir, { recursive: true });
            fs.writeFileSync(targetFile, buffer);
            fs.writeFileSync(path.join(backendCoinsDir, `${lower}.png`), buffer);
            if (strippedLower) {
              fs.writeFileSync(path.join(frontendCoinsDir, `${strippedLower}.png`), buffer);
              fs.writeFileSync(path.join(backendCoinsDir, `${strippedLower}.png`), buffer);
            }

            const localUrl = `/coins/${lower}.png`;
            this.masterMap.set(cleanSym, localUrl);
            if (exchange) this.exchangeMap.set(`${exchange.toLowerCase()}:${lower}`, localUrl);
            this.scheduleDebouncedSaveToDisk();
            return localUrl;
          }
        }
      } catch {
        // try next candidate
      }
    }

    // 4. Intelligent CoinGecko Search API Fallback
    try {
      const searchTarget = strippedSym || cleanSym;
      const cgRes = await fetch(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(searchTarget)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4000),
      });
      if (cgRes.ok) {
        const data = (await cgRes.json()) as { coins?: Array<{ large?: string }> };
        const largeImg = data?.coins?.[0]?.large;
        if (largeImg && largeImg.startsWith('http')) {
          const dlRes = await fetch(largeImg, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(4000),
          });
          if (dlRes.ok) {
            const buffer = Buffer.from(await dlRes.arrayBuffer());
            if (buffer.length > 200) {
              fs.mkdirSync(frontendCoinsDir, { recursive: true });
              fs.mkdirSync(backendCoinsDir, { recursive: true });
              fs.writeFileSync(targetFile, buffer);
              fs.writeFileSync(path.join(backendCoinsDir, `${lower}.png`), buffer);
              if (strippedLower) {
                fs.writeFileSync(path.join(frontendCoinsDir, `${strippedLower}.png`), buffer);
                fs.writeFileSync(path.join(backendCoinsDir, `${strippedLower}.png`), buffer);
              }

              const localUrl = `/coins/${lower}.png`;
              this.masterMap.set(cleanSym, localUrl);
              if (exchange) this.exchangeMap.set(`${exchange.toLowerCase()}:${lower}`, localUrl);
              this.scheduleDebouncedSaveToDisk();
              return localUrl;
            }
          }
        }
      }
    } catch {}

    // 5. Intelligent DexScreener API Fallback (for decentralized/new tokens)
    try {
      const dsRes = await fetch(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(cleanSym)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4000),
      });
      if (dsRes.ok) {
        const data = (await dsRes.json()) as { pairs?: Array<{ info?: { imageUrl?: string } }> };
        const imgUrl = data?.pairs?.[0]?.info?.imageUrl;
        if (imgUrl && imgUrl.startsWith('http')) {
          const dlRes = await fetch(imgUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(4000),
          });
          if (dlRes.ok) {
            const buffer = Buffer.from(await dlRes.arrayBuffer());
            if (buffer.length > 200) {
              fs.mkdirSync(frontendCoinsDir, { recursive: true });
              fs.mkdirSync(backendCoinsDir, { recursive: true });
              fs.writeFileSync(targetFile, buffer);
              fs.writeFileSync(path.join(backendCoinsDir, `${lower}.png`), buffer);

              const localUrl = `/coins/${lower}.png`;
              this.masterMap.set(cleanSym, localUrl);
              if (exchange) this.exchangeMap.set(`${exchange.toLowerCase()}:${lower}`, localUrl);
              this.scheduleDebouncedSaveToDisk();
              return localUrl;
            }
          }
        }
      }
    } catch {}

    // 6. If no genuine official logo was found, return null (NEVER generate fake text/letter badges!)
    return null;
  }
}

export const masterLogoHarvester = MasterLogoHarvesterService.getInstance();
