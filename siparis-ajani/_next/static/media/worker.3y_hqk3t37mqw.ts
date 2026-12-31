/// <reference lib="webworker" />
/** Runs the order rules, the same Python files as on the server, inside the visitor's browser. */

const PYTHON = "https://cdn.jsdelivr.net/pyodide/v0.29.4/full/";

type Example = { answer: (method: string, path: string, body: string) => string };
export type Question = { id: number; method: string; path: string; body: string };
export type Reply = { ready: true } | { failed: string } | { id: number; answer?: string; error?: string };

const reply = (message: Reply) => self.postMessage(message);

async function open(): Promise<Example> {
  const [{ loadPyodide }, rules] = await Promise.all([
    import(/* turbopackIgnore: true */ `${PYTHON}pyodide.mjs`),
    fetch(`${process.env.NEXT_PUBLIC_DEMO}/ornek/kurallar.zip`).then((response) => {
      if (!response.ok) throw new Error(`kurallar.zip: ${response.status}`);
      return response.arrayBuffer();
    }),
  ]);
  const python = await loadPyodide({ indexURL: PYTHON });
  python.unpackArchive(rules, "zip", { extractDir: "/ornek" });
  return python.runPython('import sys\nsys.path.insert(0, "/ornek/src")\nfrom orderagent.website import Example\nExample()');
}

const example = open();
example.then(
  () => reply({ ready: true }),
  (error) => reply({ failed: String(error) }),
);

self.onmessage = async ({ data }: MessageEvent<Question>) => {
  try {
    reply({ id: data.id, answer: (await example).answer(data.method, data.path, data.body) });
  } catch (error) {
    reply({ id: data.id, error: String(error) });
  }
};
