import { connect, createServer, type AddressInfo, type Socket } from "node:net";
import { BROKER } from "./broker.js";
import type { TcpProxy } from "./types.js";

// Sits between the client and the broker, so a test can cut the connection.
const startProxy = async (): Promise<TcpProxy> => {
  const clients = new Set<Socket>();
  let blocked = false;
  let accepted = 0;

  const server = createServer((client) => {
    client.on("error", () => {});

    if (blocked) {
      client.destroy();
      return;
    }

    accepted += 1;
    clients.add(client);

    const broker = connect(BROKER);

    broker.on("error", () => client.destroy());
    broker.on("close", () => client.destroy());
    client.on("close", () => {
      clients.delete(client);
      broker.destroy();
    });

    client.pipe(broker);
    broker.pipe(client);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const { port } = server.address() as AddressInfo;

  const cut = () => {
    for (const client of clients) {
      client.destroy();
    }
  };

  return {
    port,
    connections: () => accepted,
    cut,
    block: () => {
      blocked = true;
    },
    unblock: () => {
      blocked = false;
    },
    close: () => {
      cut();
      server.close();
    },
  };
};

export { startProxy };
