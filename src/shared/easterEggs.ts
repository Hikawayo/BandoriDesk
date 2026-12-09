import { CHARACTER_BY_ID } from "./characters";

export const CHARACTER_BIRTHDAYS: Record<string, string> = {
  "gbp-001": "07-14",
  "gbp-002": "12-04",
  "gbp-003": "03-23",
  "gbp-004": "05-19",
  "gbp-005": "10-27",
  "gbp-006": "04-10",
  "gbp-007": "09-03",
  "gbp-008": "10-23",
  "gbp-009": "04-15",
  "gbp-010": "01-07",
  "gbp-011": "08-08",
  "gbp-012": "02-28",
  "gbp-013": "07-30",
  "gbp-014": "05-11",
  "gbp-015": "10-01",
  "gbp-016": "12-27",
  "gbp-017": "03-20",
  "gbp-018": "04-06",
  "gbp-019": "11-03",
  "gbp-020": "06-27",
  "gbp-021": "10-26",
  "gbp-022": "03-20",
  "gbp-023": "08-25",
  "gbp-024": "07-03",
  "gbp-025": "10-17",
  "gbp-026": "02-19",
  "gbp-027": "12-16",
  "gbp-028": "06-16",
  "gbp-029": "09-15",
  "gbp-030": "11-19",
  "gbp-031": "01-13",
  "gbp-032": "07-17",
  "gbp-033": "05-12",
  "gbp-034": "03-25",
  "gbp-035": "12-07",
  "gbp-036": "11-22",
  "gbp-037": "09-08",
  "gbp-038": "02-22",
  "gbp-039": "05-27",
  "gbp-040": "08-09",
};

export interface PairEasterEgg {
  ids: [string, string];
  title: string;
  ja: string;
  zh: string;
}

export const PAIR_EASTER_EGGS: PairEasterEgg[] = [
  {
    ids: ["gbp-017", "gbp-022"],
    title: "冰川双子同屏",
    ja: "お姉ちゃん、今日も一緒にるんっ♪ —— ええ、日菜。集中しましょう。",
    zh: "姐姐，今天也一起噜~♪ —— 嗯，日菜，先把眼前的事情做好吧。",
  },
  {
    ids: ["gbp-001", "gbp-005"],
    title: "星星与盆栽",
    ja: "有咲ー！キラキラドキドキしよっ！ —— ちょ、うるさいってば香澄！",
    zh: "有咲！一起闪闪发光心动不已吧！ —— 喂、太吵了啦香澄！",
  },
  {
    ids: ["gbp-021", "gbp-023"],
    title: "Roselia 默契搭档",
    ja: "リサ、次の練習の準備は？ —— はいはい、クッキーもあるから休憩してからね♪",
    zh: "莉莎，下次排练的准备呢？ —— 好好，我还带了曲奇，先休息一下再继续哦♪",
  },
  {
    ids: ["gbp-006", "gbp-007"],
    title: "青梅竹马摸鱼组",
    ja: "蘭〜、パン食べながらやろ〜 —— モカ、キーボードにパンくず落とすなよ。",
    zh: "兰～边吃面包边弄嘛～ —— 摩卡，别把面包屑掉进键盘里啊。",
  },
  {
    ids: ["gbp-036", "gbp-037"],
    title: "迷子双人组",
    ja: "燈ちゃん、今日もバッチリ頑張ろうね！ —— うん……愛音ちゃん、ありがとう。",
    zh: "灯，今天也要加油哦！ —— 嗯……爱音，谢谢你。",
  },
];

export function getTodayMmDd(date = new Date()): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${m}-${d}`;
}

export function isCharacterBirthday(charId: string, date = new Date()): boolean {
  return CHARACTER_BIRTHDAYS[charId] === getTodayMmDd(date);
}

export function getTodayBirthdayCharacters(date = new Date()): string[] {
  const today = getTodayMmDd(date);
  return Object.entries(CHARACTER_BIRTHDAYS)
    .filter(([, mmdd]) => mmdd === today)
    .map(([id]) => id)
    .filter((id) => Boolean(CHARACTER_BY_ID[id]));
}

export function findPairEasterEgg(idA: string, idB: string): PairEasterEgg | null {
  for (const egg of PAIR_EASTER_EGGS) {
    if (
      (egg.ids[0] === idA && egg.ids[1] === idB) ||
      (egg.ids[0] === idB && egg.ids[1] === idA)
    ) {
      return egg;
    }
  }
  return null;
}
