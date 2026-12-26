import { conditionHolds } from './conditions';
import type { Choice, Flags, Line, Scene, Speaker } from './types';

export interface DialogueView {
  who: Speaker;
  text: string;
  choices: readonly { text: string }[] | null;
}

interface Cursor {
  scene: Scene;
  index: number;
}

const isSpoken = (line: Line): line is readonly [Speaker, string] => Array.isArray(line);

/**
 * Walks a scene one spoken line at a time. Flags are held back until the scene ends, so a
 * conversation that is cut off by a reload can be had again from the top.
 */
export class DialogueRunner {
  readonly flags: Flags = {};
  private readonly stack: Cursor[];
  private readonly spent = new Set<Choice>();
  private spoken: readonly [Speaker, string] = ['narrator', ''];
  private options: Choice[] | null = null;
  private finished = false;

  constructor(scene: Scene, private readonly base: Readonly<Flags>, private readonly done: ReadonlySet<string>) {
    this.stack = [{ scene, index: 0 }];
    this.step();
  }

  get ended(): boolean {
    return this.finished;
  }

  view(): DialogueView {
    const [who, text] = this.spoken;
    const flags = { ...this.base, ...this.flags };
    return {
      who,
      text: text.replace(/\{(\w+)\}/g, (_, key: string) => String(flags[key] ?? '')),
      choices: this.options?.map((choice) => ({ text: choice.say })) ?? null,
    };
  }

  /** Moves past the current line. Does nothing while a choice is open. */
  advance(): void {
    if (!this.options) this.step();
  }

  choose(index: number): boolean {
    const choice = this.options?.[index];
    if (!choice) return false;
    this.options = null;
    this.spent.add(choice);
    Object.assign(this.flags, choice.set);
    if (choice.again) this.stack[this.stack.length - 1].index--;
    if (choice.then) this.stack.push({ scene: choice.then, index: 0 });
    this.step();
    return true;
  }

  private holds(cond: Parameters<typeof conditionHolds>[0]): boolean {
    return conditionHolds(cond, { ...this.base, ...this.flags }, this.done);
  }

  private peek(): Line | undefined {
    while (this.stack.length > 0) {
      const top = this.stack[this.stack.length - 1];
      if (top.index < top.scene.length) return top.scene[top.index];
      this.stack.pop();
    }
    return undefined;
  }

  private step(): void {
    let hasLine = false;
    for (let line = this.peek(); line; line = this.peek()) {
      if (isSpoken(line)) {
        if (hasLine) return;
        this.spoken = line;
        hasLine = true;
      } else if ('choose' in line) {
        const open = line.choose.filter((choice) => !this.spent.has(choice) && this.holds(choice.if));
        if (open.length > 0) this.options = open;
      } else if ('set' in line) {
        Object.assign(this.flags, line.set);
      }
      this.stack[this.stack.length - 1].index++;
      if ('if' in line) {
        const branch = this.holds(line.if) ? line.then : line.else;
        if (branch) this.stack.push({ scene: branch, index: 0 });
      }
      // Choices appear together with the line before them.
      if (this.options) return;
    }
    if (!hasLine) this.finished = true;
  }
}
