type Wait<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
};

type Waits = {
  start: <T>(timeoutMs: number, timeoutMessage: string) => Wait<T>;
  close: () => void;
};

export type { Wait, Waits };
