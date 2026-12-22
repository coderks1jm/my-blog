import type { MatchRequest, MatchResponse } from './protocol';

const TIMEOUT_MS = 1000;

/**
 * Runs matching in a Web Worker. JavaScript cannot interrupt a running regex, so a
 * catastrophic pattern is stopped by terminating the worker instead.
 */
class RegexTester extends HTMLElement {
  #worker?: Worker;
  #timer?: number;
  #busy = false;

  connectedCallback() {
    this.addEventListener('input', this.#run);
    this.#run();
  }

  disconnectedCallback() {
    this.removeEventListener('input', this.#run);
    this.#stop();
  }

  #stop() {
    clearTimeout(this.#timer);
    this.#worker?.terminate();
    this.#worker = undefined;
    this.#busy = false;
  }

  #run = () => {
    if (this.#busy) this.#stop();

    const value = (id: string) =>
      this.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#regex-${id}`)!.value;
    const request: MatchRequest = {
      pattern: value('pattern'),
      flags: value('flags'),
      text: value('text'),
    };

    this.#worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.#worker.onmessage = ({ data }: MessageEvent<MatchResponse>) => {
      clearTimeout(this.#timer);
      this.#busy = false;
      this.#show(request.text, data);
    };
    this.#busy = true;
    this.#timer = window.setTimeout(() => {
      this.#stop();
      this.#show(request.text, {
        ok: false,
        error: 'Stopped after one second. The pattern may backtrack too much.',
      });
    }, TIMEOUT_MS);
    this.#worker.postMessage(request);
  };

  #show(text: string, response: MatchResponse) {
    const status = this.querySelector('[data-status]')!;
    const output = this.querySelector('[data-output]')!;
    if (!response.ok) {
      status.textContent = response.error;
      output.textContent = text;
      return;
    }

    const { ranges, truncated } = response;
    status.textContent = `${ranges.length} match${ranges.length === 1 ? '' : 'es'}${truncated ? ' (limit reached)' : ''}`;

    const nodes: (Node | string)[] = [];
    let position = 0;
    for (const [start, end] of ranges) {
      const mark = document.createElement('mark');
      mark.textContent = text.slice(start, end);
      nodes.push(text.slice(position, start), mark);
      position = end;
    }
    output.replaceChildren(...nodes, text.slice(position));
  }
}

customElements.define('regex-tester', RegexTester);
