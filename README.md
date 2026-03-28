# 同步通知的迷你信号（无 queueMicrotask）

## 简介

这个 Demo 和姊妹项目 **`typescript-vite-mini-reactive-microtask-batch-counter-demo`** 的界面、按钮一样，但信号在每次 `set` 更新内存里的值之后，**马上**对所有订阅者调用一遍回调，**不**使用 `queueMicrotask` 做合并。

用来回答：不用微任务、改完值直接通知，可以吗？**可以**；只是同一轮同步代码里多次 `set` 时，订阅回调会执行多次，和「微任务里合并成一次」行为不同。

## 快速开始

### 环境要求

Node.js 能运行 npm 即可。

### 运行

```bash
cd typescript-vite-mini-reactive-sync-notify-counter-demo
npm install
npm run dev
```

构建：

```bash
npm run build
```

## 概念讲解

### 第一部分：同步通知长什么样

`set` 里在赋值之后立刻调用 `notify()`，`notify` 遍历 `Set` 里保存的订阅函数并逐个执行：

```typescript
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
```

### 第二部分：和 queueMicrotask 批量版差在哪

微任务批量版：第一次 `set` 时排一个微任务，同一同步阶段里后面的 `set` 只改值、不重复排队，微任务跑一次 `flush`，订阅回调**一次**。

同步通知版：每一次 `set` 只要值变了就 `notify()`，同一点击处理函数里连续两次 `set`，订阅回调会**跑两次**。页面上「订阅回调执行次数」在「+2」按钮上会一次加 2（微任务版那里只加 1）。

两种写法都「合法」，选哪种取决于你要的是**立即、逐次**更新，还是**合并到下一微任务**再更新。

## 完整示例

界面与交互见仓库根目录 `src/main.ts`：两个按钮分别单次 `+1`、同一次事件里 `set` 两次；`subscribe` 里递增计数并刷新显示值。

## 注意事项

若中间某次 `set` 计算出的新值与旧值相同（`Object.is`），两种实现都会提前 `return`，不会通知。

姊妹 Demo **`typescript-vite-mini-reactive-microtask-batch-counter-demo`** 专门演示微任务合并；本仓库演示同步通知，便于对比。

## 完整讲解（中文）

你问的是：不用 `queueMicrotask`，改完值之后直接让订阅的函数跑一遍，行不行？

行。本质上就是「改状态 → 立刻通知」，实现简单，语义也清楚：谁订阅了，谁在这一次 `set` 里就会被同步调用到。

和「先改值、再等到微任务里统一刷一遍」的差别，主要在**同一段同步代码里多次改值**的时候。同步通知是改一次、通知一次，所以连续两次 `set`，订阅函数就会执行两次，界面上的「订阅回调执行次数」也会加 2。微任务版本会把这几次改值先攒着，等到当前同步代码跑完、进入微任务阶段再通知一次，所以次数只加 1。

没有绝对的好坏：需要每次中间状态都反映到 UI（或副作用），同步通知更直接；希望同一轮里多次赋值只触发一次重绘或一次派生计算，就会用排队、微任务、`requestAnimationFrame` 或框架自带的批处理。

这个 Demo 用同一套按钮帮你把数字对比出来：点「连续 set 两次」时，这里是订阅次数加 2，微任务那个 Demo 是加 1。看懂这个差别，就理解两种写法各自解决什么问题。
