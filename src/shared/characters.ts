import type { BandMeta, CharacterMeta } from "./types";

export const BANDS: BandMeta[] = [
  { id: "popipa", bestdoriBandId: 1, name: "Poppin'Party", shortName: "PPP", color: "#FF3B72" },
  { id: "afterglow", bestdoriBandId: 2, name: "Afterglow", shortName: "AG", color: "#E53344" },
  { id: "hhw", bestdoriBandId: 3, name: "Hello, Happy World!", shortName: "HHW", color: "#FFC02A" },
  { id: "pasupa", bestdoriBandId: 4, name: "Pastel*Palettes", shortName: "P*P", color: "#3CD2A5" },
  { id: "roselia", bestdoriBandId: 5, name: "Roselia", shortName: "Roselia", color: "#3344AA" },
  { id: "morfonica", bestdoriBandId: 21, name: "Morfonica", shortName: "Monika", color: "#33AAFF" },
  { id: "ras", bestdoriBandId: 18, name: "RAISE A SUILEN", shortName: "RAS", color: "#88CCFF" },
  { id: "mygo", bestdoriBandId: 45, name: "MyGO!!!!!", shortName: "MyGO", color: "#3388BB" },
];

const DEFAULT_PIVOT: [number, number] = [0.513, 0.737];
const DEFAULT_BAND: [number, number] = [0.796, 0.961];
const DEFAULT_SKIN = "#FCE7DC";

function makeChar(
  num: number,
  slug: string,
  bandId: CharacterMeta["bandId"],
  nameZh: string,
  nameJa: string,
  color: string,
  sleeveColor: string,
  bundled = false,
): CharacterMeta {
  const bestdoriId = String(num).padStart(5, "0");
  return {
    id: `gbp-${String(num).padStart(3, "0")}`,
    bestdoriId,
    slug,
    bandId,
    nameZh,
    nameJa,
    color,
    sleeveColor,
    skinColor: DEFAULT_SKIN,
    neckPivot: DEFAULT_PIVOT,
    shoulderOverlayBand: DEFAULT_BAND,
    bundled,
  };
}

export const CHARACTERS: CharacterMeta[] = [
  makeChar(1, "kasumi", "popipa", "户山香澄", "戸山 香澄", "#FF5522", "#E85D68"),
  makeChar(2, "tae", "popipa", "花园多惠", "花園 たえ", "#0077DD", "#4A6FA5"),
  makeChar(3, "rimi", "popipa", "牛込里美", "牛込 りみ", "#FF55BB", "#E98CB5"),
  makeChar(4, "saaya", "popipa", "山吹沙绫", "山吹 沙綾", "#FFCC11", "#E5B55C"),
  makeChar(5, "arisa", "popipa", "市谷有咲", "市ヶ谷 有咲", "#AA66DD", "#8E72B5"),
  makeChar(6, "ran", "afterglow", "美竹兰", "美竹 蘭", "#EE0022", "#3B3942"),
  makeChar(7, "moca", "afterglow", "青叶摩卡", "青葉 モカ", "#00CCAA", "#7FB7A9"),
  makeChar(8, "himari", "afterglow", "上原绯玛丽", "上原 ひまり", "#FF9999", "#F2A5A8"),
  makeChar(9, "tomoe", "afterglow", "宇田川巴", "宇田川 巴", "#BB0033", "#6B3846"),
  makeChar(10, "tsugumi", "afterglow", "羽泽鸫", "羽沢 つぐみ", "#FFEE88", "#D9C08C"),
  makeChar(11, "kokoro", "hhw", "弦卷心", "弦巻 こころ", "#FFEE22", "#F2C94C"),
  makeChar(12, "kaoru", "hhw", "濑田薰", "瀬田 薫", "#AA33CC", "#6D4B8C"),
  makeChar(13, "hagumi", "hhw", "北泽育美", "北沢 はぐみ", "#FF9922", "#EB8A44"),
  makeChar(14, "kanon", "hhw", "松原花音", "松原 花音", "#44DDFF", "#7AC7E3"),
  makeChar(15, "misaki", "hhw", "奥泽美咲", "奥沢 美咲", "#006699", "#527996"),
  makeChar(16, "aya", "pasupa", "丸山彩", "丸山 彩", "#FF88BB", "#F4A4C0"),
  makeChar(17, "hina", "pasupa", "冰川日菜", "氷川 日菜", "#55DDEE", "#FCE7DC", true),
  makeChar(18, "chisato", "pasupa", "白鹭千圣", "白鷺 千聖", "#FFEEAA", "#E4D39D"),
  makeChar(19, "maya", "pasupa", "大和麻弥", "大和 麻弥", "#99DD88", "#7FB07A"),
  makeChar(20, "eve", "pasupa", "若宫伊芙", "若宮 イヴ", "#DDBBFF", "#BFA6DB"),
  makeChar(21, "yukina", "roselia", "凑友希那", "湊 友希那", "#881188", "#4D3B66"),
  makeChar(22, "sayo", "roselia", "冰川纱夜", "氷川 紗夜", "#00AABB", "#EDF2F5", true),
  makeChar(23, "lisa", "roselia", "今井莉莎", "今井 リサ", "#DD2200", "#A64B4B"),
  makeChar(24, "ako", "roselia", "宇田川亚子", "宇田川 あこ", "#DD0088", "#6B3A5E"),
  makeChar(25, "rinko", "roselia", "白金燐子", "白金 燐子", "#BBBBBB", "#5F667A"),
  makeChar(26, "mashiro", "morfonica", "仓田真白", "倉田 ましろ", "#6677CC", "#6E85B7"),
  makeChar(27, "touko", "morfonica", "桐谷透子", "桐ヶ谷 透子", "#EE6666", "#D97575"),
  makeChar(28, "nanami", "morfonica", "广町七深", "広町 七深", "#EE7744", "#D98A6C"),
  makeChar(29, "tsukushi", "morfonica", "二叶筑紫", "二葉 つくし", "#EE7788", "#D98594"),
  makeChar(30, "rui", "morfonica", "八潮瑠唯", "八潮 瑠唯", "#669988", "#5E8579"),
  makeChar(31, "layer", "ras", "和奏瑞依", "レイヤ", "#CC0000", "#4A3A40"),
  makeChar(32, "lock", "ras", "朝日六花", "ロック", "#AAEE22", "#7EB352"),
  makeChar(33, "masking", "ras", "佐藤益木", "マスキング", "#EEBB44", "#5C5248"),
  makeChar(34, "pareo", "ras", "鳰原令王那", "パレオ", "#FF99BB", "#E08CA8"),
  makeChar(35, "chu2", "ras", "珠手知由", "チュチュ", "#00BBFF", "#405B78"),
  makeChar(36, "tomori", "mygo", "高松灯", "高松 燈", "#77BBDD", "#6D8FA3"),
  makeChar(37, "anon", "mygo", "千早爱音", "千早 愛音", "#FF8899", "#E594A2"),
  makeChar(38, "raana", "mygo", "要乐奈", "要 楽奈", "#77DD77", "#67A876"),
  makeChar(39, "soyo", "mygo", "长崎爽世", "長崎 そよ", "#FFDD88", "#C9B382"),
  makeChar(40, "taki", "mygo", "椎名立希", "椎名 立希", "#7777AA", "#4B4B66"),
];

export const CHARACTER_BY_ID: Record<string, CharacterMeta> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c]),
);

export const BAND_BY_ID: Record<string, BandMeta> = Object.fromEntries(
  BANDS.map((b) => [b.id, b]),
);
