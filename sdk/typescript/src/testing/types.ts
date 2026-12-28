type TcpProxy = {
  port: number;
  connections: () => number;
  cut: () => void;
  block: () => void;
  unblock: () => void;
  close: () => void;
};

export type { TcpProxy };
