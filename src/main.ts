import './style.css';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app missing');

app.innerHTML = `
  <h1>同步通知计数器</h1>
  <p class="value" id="value">0</p>
  <p class="meta">订阅回调执行次数：<span id="runs">0</span></p>
  <div class="actions">
    <button type="button" id="btn-one">+1</button>
    <button type="button" id="btn-double">同一事件里连续 set 两次（+2）</button>
  </div>
  <p class="hint">每次 <code>set</code> 改完值后<strong>立刻</strong>通知订阅者，不经过 <code>queueMicrotask</code>。同一轮里连续两次 <code>set</code> 会触发<strong>两次</strong>订阅回调。</p>
`;

const elValue = document.querySelector<HTMLElement>('#value')!;
const elRuns = document.querySelector<HTMLElement>('#runs')!;

/**
 * 「同步通知」信号：每次 set 改值后立即 notify，不排队到微任务。
 */
function createSyncNotifySignal<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();

  const notify = (): void => {
    subs.forEach((fn) => {
      fn();
    });
  };

  return {
    get: (): T => value,
    set: (next: T | ((prev: T) => T)): void => {
      const v =
        typeof next === 'function' ? (next as (prev: T) => T)(value) : next;
      if (Object.is(v, value)) return;
      value = v as T;
      notify();
    },
    subscribe: (fn: () => void): (() => void) => {
      subs.add(fn);
      fn();
      return () => {
        subs.delete(fn);
      };
    },
  };
}

const count = createSyncNotifySignal(0);
let subscribeRunCount = 0;

count.subscribe(() => {
  subscribeRunCount += 1;
  elRuns.textContent = String(subscribeRunCount);
  elValue.textContent = String(count.get());
});

document.querySelector('#btn-one')!.addEventListener('click', () => {
  count.set((c) => c + 1);
});

document.querySelector('#btn-double')!.addEventListener('click', () => {
  count.set((c) => c + 1);
  count.set((c) => c + 1);
});
