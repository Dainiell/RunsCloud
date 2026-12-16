/** Reads what the learner typed and says, in plain words, whether the step is done and what to try next. */
import type { Step } from './guides';
import type { Machine } from './machine';
import type { Shell } from './shell';

export const ADMIN = /^sudo (?!-)/;
/** Two commands are the same when only spaces, quote style or the way to write "home" differ. */
export const plain = (line: string) =>
  line.trim().replace(/\s+/g, ' ').replace(/"/g, "'").replace(/(^|[\s>])~(?=\/|\s|$)/g, '$1/home/ops').replace(/\/(?=\s|$)/g, '').replace(/\s*(>>|\||>)\s*/g, ' $1 ').trim();

const typed = (step: Step, line: string) => {
  const want = plain(step.run);
  const got = plain(line);
  // Extra sudo does no harm when you only look.
  return got === want || got.replace(ADMIN, '') === want || !!step.also?.test(line.trim());
};

export type Ran = { line: string; code: number; err: string };
export function judge(step: Step, m: Machine, sh: Shell, ran?: Ran): { done: boolean; say: string } {
  if (step.ok?.(m, sh)) return { done: true, say: '' };
  if (!ran) return { done: false, say: '' };
  const line = ran.line.trim();
  if (!line) return { done: false, say: '' };
  if (typed(step, line)) {
    if (!step.ok) return { done: true, say: '' };
    if (step.file) return { done: false, say: 'The file is open in the editor. Make the change, then press Save file.' };
    return { done: false, say: 'The command is right, but the server is not ready for it. An earlier step may be missing. Go back one step, or press Reset server to begin again.' };
  }
  if (ADMIN.test(step.run) && plain(line) === plain(step.run).replace(ADMIN, '')) return { done: false, say: 'Almost. Put the word sudo in front, because only the administrator may do this.' };
  if (/command not found/.test(ran.err)) return { done: false, say: 'The server does not know that command. Compare it with the one above, letter by letter.' };
  const first = (s: string) => plain(s).replace(ADMIN, '').split(' ')[0];
  if (first(line) === first(step.run)) return { done: false, say: 'Close. Compare it with the command above. Spaces, dots and capital letters all count.' };
  return { done: false, say: 'You can try other commands at any time. This step is done when you run the one above.' };
}

/** A short tip under an error in the terminal. Empty when there is nothing useful to add. */
export function tip(line: string, err: string): string {
  if (/(^|\s)(FILE|NAME|FOLDER|PID|HASH|URL|PATH|WORD|LINK|TARGET)(\s|\/|$)/.test(line)) return 'Words in capitals, such as FILE or NAME, are placeholders. Replace them with the real name.';
  if (/^bash: .*\.sh: Permission denied/m.test(err)) return 'A new script may not run yet. Allow it with chmod +x and the name of the script.';
  if (/Permission denied|Operation not permitted/i.test(err) && !/^sudo/.test(line.trim())) return 'Only the administrator may do that. Try it again with sudo in front.';
  if (/Unknown command verb/.test(err)) return 'Check the spelling of the second word. Common ones are status, start, stop, restart and enable.';
  if (/command not found/.test(err)) return 'Check the spelling. Commands are in small letters. Type help to see all of them.';
  if (/No such file or directory/.test(err)) return 'That path does not exist. Check the spelling, or use ls to see what is there.';
  return '';
}
