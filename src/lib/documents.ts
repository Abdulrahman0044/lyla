export type DocumentMode = "reference" | "instructions" | "both";

export type AssistantDocument = {
  id: string;
  name: string;
  text: string;
  mode: DocumentMode;
  addedAt: number;
};

const DATABASE_NAME = "lyla-assistant-documents";
const STORE_NAME = "documents";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DOCUMENT_CHARACTERS = 100_000;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open document storage."));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not access saved documents."));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Could not save document changes."));
    };
  });
}

export function listDocuments(): Promise<AssistantDocument[]> {
  return withStore("readonly", (store) => store.getAll());
}

export function saveDocument(document: AssistantDocument): Promise<IDBValidKey> {
  return withStore("readwrite", (store) => store.put(document));
}

export function deleteDocument(id: string): Promise<undefined> {
  return withStore("readwrite", (store) => store.delete(id));
}

export async function extractDocumentText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("Each document must be smaller than 10 MB.");
  }

  const extension = file.name.split(".").pop()?.toLowerCase();
  let text: string;

  if (extension === "txt" || extension === "md") {
    text = await file.text();
  } else if (extension === "docx") {
    const mammoth = await import("mammoth/mammoth.browser");
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    text = result.value;
  } else if (extension === "pdf") {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages: string[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((item) => ("str" in item ? item.str : ""))
          .filter(Boolean)
          .join(" "),
      );
      if (pages.join("\n").length > MAX_DOCUMENT_CHARACTERS) break;
    }
    text = pages.join("\n");
  } else {
    throw new Error("Choose a PDF, DOCX, TXT, or Markdown file.");
  }

  const cleanedText = text.replace(/\u0000/g, "").trim();
  if (!cleanedText) {
    throw new Error("No readable text was found in this document.");
  }
  return cleanedText.slice(0, MAX_DOCUMENT_CHARACTERS);
}
