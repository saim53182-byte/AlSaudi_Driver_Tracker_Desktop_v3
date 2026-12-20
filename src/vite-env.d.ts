/// <reference types="vite/client" />

declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs' {
  export const WorkerMessageHandler: unknown;
}

declare module 'pdfjs-dist/legacy/build/pdf.mjs' {
  export function getDocument(src: Record<string, unknown>): {
    promise: Promise<{
      numPages: number;
      getPage(pageNumber: number): Promise<{
        getTextContent(): Promise<{
          items: Array<{ str?: string; transform: number[] }>;
        }>;
      }>;
    }>;
    destroy(): Promise<void>;
  };
  export const GlobalWorkerOptions: {
    workerSrc: string;
  };
}
