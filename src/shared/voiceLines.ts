import { CHARACTER_BY_ID } from "./characters";
import type { EmotionAction, SubtitlePayload } from "./types";

export type VoiceEvent =
  | "greeting_morning"
  | "greeting_afternoon"
  | "greeting_evening"
  | "greeting_night"
  | "birthday"
  | "sedentary"
  | "pomodoro_done"
  | "milestone"
  | EmotionAction;

interface LinePair {
  ja: string;
  zh: string;
}

const CHARACTER_LINES: Record<string, Partial<Record<VoiceEvent, LinePair>>> = {
  "gbp-017": {
    greeting_morning: { ja: "おはよー！今日もるんっ♪って感じでいこー！", zh: "早上好！今天也要噜~♪地充满干劲哦！" },
    greeting_afternoon: { ja: "午後もすごいこと見つけちゃおっかな〜♪", zh: "下午也去发现什么超厉害的事吧～♪" },
    greeting_evening: { ja: "お疲れさま！今日もたくさん頑張ったねっ！", zh: "辛苦啦！今天也超努力了呢！" },
    greeting_night: { ja: "もう夜だよ〜？無理しすぎちゃダメなんだからねっ！", zh: "已经很晚咯？可不能太勉强自己呀！" },
    happy: { ja: "わーい！るんっ♪って気分になるね！", zh: "好耶！感觉整个人都噜~♪起来了！" },
    love: { ja: "えへへ、だいすきっ！ずっと一緒だよ〜♪", zh: "嘿嘿，最喜欢你了！要一直在一起哦～♪" },
    angry: { ja: "むーっ！いたずらばっかりしないでよー！", zh: "唔——！别老是捉弄我嘛！" },
    boop: { ja: "わわっ！？お鼻つんつんはびっくりするよ〜！", zh: "哇哇！？突然戳鼻子会吓一跳的啦！" },
    dizzy: { ja: "うわわわ〜目が回るよ〜！止めて止めて〜！", zh: "哇哇哇～头要转晕啦！快停下快停下！" },
    sleep: { ja: "ふぁ……ちょっとだけ、おやすみ……zzZ", zh: "呼啊……稍微、打个盹……zzZ" },
    sedentary: { ja: "ねえねえ、そろそろ立ち上がって伸びしようよ〜！お水も飲んでね！", zh: "呐呐，差不多该站起来伸个懒腰啦！记得喝点水哦！" },
    pomodoro_done: { ja: "集中タイム終了ー！すっごく頑張ったね、少し休憩しよ♪", zh: "专注时间结束！超级努力的呢，稍微休息一下吧♪" },
    milestone: { ja: "すごいすごい！タイピングのテンポ、最高にるんっ♪だよ！", zh: "好厉害好厉害！刚才的打字节奏超级棒的！" },
    birthday: { ja: "今日は私とお姉ちゃんの誕生日！一緒に祝ってくれてありがとう♪", zh: "今天是我和姐姐的生日！谢谢你一起庆祝♪" },
  },
  "gbp-022": {
    greeting_morning: { ja: "おはようございます。今日も一歩ずつ着実に進めましょう。", zh: "早上好。今天也一步一步扎实推进吧。" },
    greeting_afternoon: { ja: "午後の作業ですね。リズムを崩さず、落ち着いていきましょう。", zh: "下午的工作呢。稳住节奏，冷静处理就好。" },
    greeting_evening: { ja: "お疲れ様です。今日の成果を軽く振り返っておくと良いですよ。", zh: "辛苦了。稍微复盘一下今天的进展会很不错。" },
    greeting_night: { ja: "ずいぶん遅くなりましたね。区切りがついたら早めに休んでください。", zh: "已经很晚了。告一段落就早点休息吧。" },
    happy: { ja: "ふふ、悪くありませんね。良い調子です。", zh: "呵呵，还不错呢。保持这个状态。" },
    love: { ja: "……ありがとうございます。あなたの隣は、意外と落ち着きます。", zh: "……谢谢。待在你身边，意外地让人安心。" },
    angry: { ja: "こら、集中が途切れますよ。悪ふざけはほどほどに。", zh: "喂，这样会打断专注的。恶作剧要适可而止。" },
    boop: { ja: "っ！？……急に何をするのですか。", zh: "唔！？……突然做什么呢。" },
    dizzy: { ja: "ちょっ……揺らしすぎです……視界が……！", zh: "等……晃得太厉害了……视线都在转……！" },
    sleep: { ja: "少しだけ……目を閉じますね……", zh: "稍微……闭目养神一会儿……" },
    sedentary: { ja: "連続作業が続いていますね。一度立ち上がって肩を回し、水分補給をしてください。", zh: "已经连续工作挺久了。起身活动一下肩膀，顺便喝杯水吧。" },
    pomodoro_done: { ja: "集中タイムお疲れ様でした。しっかり休んでから次へ進みましょう。", zh: "本轮专注辛苦了。好好休息几分钟再继续下一轮吧。" },
    milestone: { ja: "見事な集中力ですね。そのまま綺麗なリズムを保ちましょう。", zh: "很出色的专注力。继续保持这样利落的节奏吧。" },
    birthday: { ja: "お祝いありがとうございます。……今年も、よろしくお願いいたします。", zh: "谢谢你的祝福。……今年也请多指教了。" },
  },
  "gbp-001": {
    greeting_morning: { ja: "おはよー！今日もキラキラドキドキな一日にしようね！", zh: "早上好！今天也要度过闪闪发光心动不已的一天哦！" },
    happy: { ja: "えへへっ！なんだか星が見えてきた気がするー！", zh: "嘿嘿！感觉好像看到星星了！" },
    sedentary: { ja: "ちょっと休憩しよっ！伸びーっとしてリフレッシュだよ！", zh: "稍微休息一下吧！伸个大懒腰提提神！" },
  },
  "gbp-021": {
    greeting_morning: { ja: "おはよう。今日も頂点を目指して妥協なく進みなさい。", zh: "早安。今天也要以顶点为目标，毫不妥协地前进。" },
    happy: { ja: "悪くないわ。その調子を維持して。", zh: "不错。继续保持这份水准。" },
    sedentary: { ja: "休息もパフォーマンスの一部よ。少し席を立ちなさい。", zh: "休息也是表现力的一部分。稍微离座放松一下吧。" },
  },
  "gbp-036": {
    greeting_morning: { ja: "おはよう……今日も、ゆっくり一緒に頑張れたらいいな。", zh: "早上好……今天也能慢慢一起努力就好了。" },
    happy: { ja: "えへへ……嬉しいな。", zh: "嘿嘿……好开心呀。" },
    sedentary: { ja: "あの……少しだけ、お水飲んで休憩しよう……？", zh: "那个……稍微喝点水休息一下吧……？" },
  },
};

const GENERIC_LINES: Record<VoiceEvent, LinePair> = {
  greeting_morning: { ja: "おはよう！今日も一緒に頑張ろうね♪", zh: "早上好！今天也一起加油吧♪" },
  greeting_afternoon: { ja: "こんにちは！午後もマイペースにいこう♪", zh: "下午好！下午也按自己的节奏推进吧♪" },
  greeting_evening: { ja: "お疲れさま！今日もよく頑張ったね。", zh: "辛苦啦！今天也很努力了呢。" },
  greeting_night: { ja: "もう遅い時間だよ、無理しすぎないでね。", zh: "时间不早了，别太熬夜哦。" },
  happy: { ja: "えへへ、いい感じだね♪", zh: "嘿嘿，状态很不错呢♪" },
  love: { ja: "いつもありがとう！これからもよろしくね♪", zh: "一直谢谢你的陪伴！以后也请多关照♪" },
  angry: { ja: "もう、つつきすぎだよ〜！", zh: "真是的，戳太多次啦！" },
  boop: { ja: "わっ！？びっくりした〜！", zh: "哇！？吓我一跳！" },
  dizzy: { ja: "うわぁ〜目が回る〜！", zh: "哇啊～转晕了！" },
  sleep: { ja: "すやすや……zzZ", zh: "呼呼……zzZ" },
  sedentary: { ja: "そろそろ少し立ち上がって、お水を飲んで一息入れようね。", zh: "差不多该起身活动一下、喝口水喘口气啦。" },
  pomodoro_done: { ja: "集中タイムお疲れさま！少し肩の力を抜いて休もう♪", zh: "专注时间结束，辛苦啦！放松一下肩膀吧♪" },
  milestone: { ja: "すごいペースだね！この調子だよ♪", zh: "好厉害的打字节奏！继续保持哦♪" },
  birthday: { ja: "お誕生日を祝ってくれてありがとう！最高の一日だよ♪", zh: "谢谢你祝我生日快乐！真是太棒的一天♪" },
};

export function getTimeGreetingEvent(date = new Date()): VoiceEvent {
  const h = date.getHours();
  if (h >= 5 && h < 12) return "greeting_morning";
  if (h >= 12 && h < 18) return "greeting_afternoon";
  if (h >= 18 && h < 23) return "greeting_evening";
  return "greeting_night";
}

export function buildSubtitle(charId: string, event: VoiceEvent): SubtitlePayload {
  const meta = CHARACTER_BY_ID[charId] ?? CHARACTER_BY_ID["gbp-017"];
  const line = CHARACTER_LINES[charId]?.[event] ?? GENERIC_LINES[event];
  return {
    speaker: meta.nameZh,
    accentColor: meta.color,
    ja: line.ja,
    zh: line.zh,
  };
}
