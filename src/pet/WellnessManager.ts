export interface WellnessCallbacks {
  onSedentaryReminder: () => void;
  onPomodoroComplete: () => void;
  onMilestoneReached: (count: number) => void;
  onPomodoroTick: (remainingSec: number | null) => void;
}

const MILESTONES = [500, 1000, 3000, 5000, 10000];

export class WellnessManager {
  private sedentaryMin = 45;
  private pomodoroMin = 25;
  private activeSeconds = 0;
  private lastActivityMs = Date.now();
  private pomodoroRemainingSec: number | null = null;
  private dailyKeystrokes = 0;
  private dailyDateKey = new Date().toDateString();
  private timer: number | null = null;

  constructor(private callbacks: WellnessCallbacks) {}

  public configure(opts: { sedentaryReminderMin: number; pomodoroMinutes: number }) {
    this.sedentaryMin = opts.sedentaryReminderMin;
    this.pomodoroMin = opts.pomodoroMinutes > 0 ? opts.pomodoroMinutes : 25;
  }

  public start() {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.tickOneSecond(), 1000);
  }

  public recordActivity(isKeyPress: boolean) {
    const now = Date.now();
    this.lastActivityMs = now;

    const todayKey = new Date().toDateString();
    if (todayKey !== this.dailyDateKey) {
      this.dailyDateKey = todayKey;
      this.dailyKeystrokes = 0;
    }

    if (isKeyPress) {
      this.dailyKeystrokes += 1;
      if (MILESTONES.includes(this.dailyKeystrokes)) {
        this.callbacks.onMilestoneReached(this.dailyKeystrokes);
      }
    }
  }

  public recordCursorActivity() {
    this.lastActivityMs = Date.now();
  }

  public togglePomodoro(): boolean {
    if (this.pomodoroRemainingSec !== null) {
      this.pomodoroRemainingSec = null;
      this.callbacks.onPomodoroTick(null);
      return false;
    }
    this.pomodoroRemainingSec = this.pomodoroMin * 60;
    this.callbacks.onPomodoroTick(this.pomodoroRemainingSec);
    return true;
  }

  public isPomodoroRunning(): boolean {
    return this.pomodoroRemainingSec !== null;
  }

  private tickOneSecond() {
    const now = Date.now();

    if (this.sedentaryMin > 0) {
      const idleSec = (now - this.lastActivityMs) / 1000;
      if (idleSec < 180) {
        this.activeSeconds += 1;
        if (this.activeSeconds >= this.sedentaryMin * 60) {
          this.activeSeconds = 0;
          this.callbacks.onSedentaryReminder();
        }
      } else if (idleSec >= 180) {
        this.activeSeconds = 0;
      }
    }

    if (this.pomodoroRemainingSec !== null) {
      this.pomodoroRemainingSec -= 1;
      if (this.pomodoroRemainingSec <= 0) {
        this.pomodoroRemainingSec = null;
        this.callbacks.onPomodoroTick(null);
        this.callbacks.onPomodoroComplete();
      } else {
        this.callbacks.onPomodoroTick(this.pomodoroRemainingSec);
      }
    }
  }
}
