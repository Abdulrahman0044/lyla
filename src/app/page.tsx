"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import LylaArtwork from "./lyla-artwork";
import {
  deleteDocument,
  extractDocumentText,
  listDocuments,
  saveDocument,
  type AssistantDocument,
  type DocumentMode,
} from "../lib/documents";
import { buildSystemPrompt, retrieveKnowledge } from "../lib/knowledge";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
  error?: boolean;
};

type ChatTurn = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ProviderChoice = "auto" | "ollama" | "groq";
type ActiveProvider = "ollama" | "groq";
type HeroMode = "idle" | "thinking" | "listening" | "talking";
type ModelInfo = {
  model: string;
  tokens: string | number;
  tokensPerSecond: string | number;
  where: string;
};

type DebugDetails = {
  question: string;
  retrieved: string;
  prompt: string;
  generation: string;
  metrics: string;
};

type SpeechResultEvent = Event & {
  resultIndex: number;
  results: SpeechRecognitionResultList;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: Event & { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

const OLLAMA_DEFAULT = "http://localhost:11434";
const GROQ_API = "https://api.groq.com/openai/v1";
const STARTER_MESSAGE =
  "Hello! Welcome to FAT Culinary. I'm Lyla, your dining assistant today. How can I help you?";
const QUICK_QUESTIONS = [
  "Can I order delivery?",
  "What's today's special?",
  "Do you have vegetarian food?",
  "Are you open on Friday?",
];
const GROQ_SKIP = /whisper|guard|tts|orpheus|compound|embed|safeguard/i;
const MAX_SAVED_DOCUMENTS = 20;
const FEMININE_VOICE_NAME =
  /female|zira|samantha|hazel|aria|jenny|libby|sonia|ava|susan|sara|karen|moira|tessa|victoria|allison|joanna|kendra|kimberly|salli|ivy|emma|olivia|natasha|serena|lucia|mia|linda|catherine|eva|amelia/i;

function messageTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function newMessage(role: Message["role"], content: string): Message {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    time: messageTime(),
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function preferredVoice(
  voices: SpeechSynthesisVoice[],
  language: string,
): SpeechSynthesisVoice | undefined {
  const locale = language.toLowerCase();
  const languageCode = locale.split("-")[0];
  const feminineVoices = voices.filter((voice) => FEMININE_VOICE_NAME.test(voice.name));
  const matchesLocale = (voice: SpeechSynthesisVoice) =>
    voice.lang.toLowerCase() === locale;
  const matchesLanguage = (voice: SpeechSynthesisVoice) =>
    voice.lang.toLowerCase().startsWith(`${languageCode}-`) ||
    voice.lang.toLowerCase() === languageCode;

  return (
    feminineVoices.find(matchesLocale) ??
    feminineVoices.find(matchesLanguage) ??
    feminineVoices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ??
    voices.find(matchesLocale) ??
    voices.find(matchesLanguage)
  );
}

function fixSpeech(input: string): string {
  const corrections: Array<[RegExp, string]> = [
    [/\b(sue ?yah?|soo ?ya|shoe ?ya|soya|suja|sooya)\b/gi, "suya"],
    [/\b(jol+of|jo ?loff|jollop|jolof|jello ?f|yellow of|jello of)\b/gi, "jollof"],
    [/\b(zo ?bo|zobbo|zoba)\b/gi, "zobo"],
    [/\b(kunu|cunu|kunun)\b/gi, "kunun"],
    [/\b(too ?wo|tuo|tuwa)\b/gi, "tuwo"],
    [/\b(mean ?kuka|miya kuka|me ?yan kuka|mia kuka)\b/gi, "miyan kuka"],
    [/\b(tau ?she|towshe|taushi)\b/gi, "taushe"],
    [/\b(massa|mahsa)\b/gi, "masa"],
    [/\b(kosay|kosi|cosai|kosae)\b/gi, "kosai"],
    [/\b(ba ?lang ?u|balanga|balangoo)\b/gi, "balangu"],
    [/\b(yah ?gee|yaaji|yagi)\b/gi, "yaji"],
  ];

  return corrections.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), input);
}

async function streamOllama(
  address: string,
  model: string,
  messages: ChatTurn[],
  onToken: (token: string) => void,
): Promise<ModelInfo> {
  const response = await fetch(`${address}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      keep_alive: "30m",
      options: { temperature: 0.3, num_predict: 160, num_ctx: 4096, repeat_penalty: 1.1 },
    }),
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}.`);
  if (!response.body) throw new Error("Ollama returned an empty response.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let stats: { eval_count?: number; eval_duration?: number } | null = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) {
        const event = JSON.parse(line) as {
          message?: { content?: string };
          done?: boolean;
          eval_count?: number;
          eval_duration?: number;
        };
        if (event.message?.content) onToken(event.message.content);
        if (event.done) stats = event;
      }
      newline = buffer.indexOf("\n");
    }
  }

  const tokensPerSecond =
    stats?.eval_duration && stats.eval_count
      ? (stats.eval_count / (stats.eval_duration / 1e9)).toFixed(1)
      : "?";
  return {
    model,
    tokens: stats?.eval_count ?? "?",
    tokensPerSecond,
    where: "Processed on this computer; no cloud call.",
  };
}

async function streamGroq(
  key: string,
  model: string,
  messages: ChatTurn[],
  onToken: (token: string) => void,
): Promise<ModelInfo> {
  if (!model) throw new Error("Choose a Groq chat model in settings.");
  const body: Record<string, unknown> = {
    model,
    messages,
    stream: true,
    temperature: 0.3,
    max_completion_tokens: 400,
  };
  if (/^openai\/gpt-oss/.test(model)) {
    body.reasoning_effort = "low";
    body.include_reasoning = false;
  }

  const response = await fetch(`${GROQ_API}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    let detail = "";
    try {
      const result = (await response.json()) as { error?: { message?: string } };
      detail = result.error?.message ?? "";
    } catch {
      detail = "";
    }
    throw new Error(`Groq returned ${response.status}${detail ? `: ${detail}` : ""}.`);
  }
  if (!response.body) throw new Error("Groq returned an empty response.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let tokenCount = 0;
  let completionTokens: number | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line.startsWith("data:")) {
        const data = line.slice(5).trim();
        if (data && data !== "[DONE]") {
          const event = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string } }>;
            x_groq?: { usage?: { completion_tokens?: number } };
          };
          const token = event.choices?.[0]?.delta?.content;
          if (token) {
            tokenCount += 1;
            onToken(token);
          }
          completionTokens = event.x_groq?.usage?.completion_tokens ?? completionTokens;
        }
      }
      newline = buffer.indexOf("\n");
    }
  }

  return {
    model,
    tokens: completionTokens ?? `~${tokenCount}`,
    tokensPerSecond: "?",
    where: "Processed by Groq cloud; your question and retrieved context leave this computer.",
  };
}

async function warmOllamaModel(address: string, model: string): Promise<number> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 120_000);
  const startedAt = performance.now();
  try {
    const response = await fetch(`${address}/api/chat`, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        keep_alive: "30m",
        messages: [{ role: "user", content: "Reply with the single word: ready" }],
        options: { num_predict: 8 },
      }),
    });
    if (!response.ok) {
      let detail = "";
      try {
        const result = (await response.json()) as { error?: string };
        detail = result.error ?? "";
      } catch {
        detail = "";
      }
      throw new Error(`Ollama returned ${response.status}${detail ? `: ${detail}` : ""}.`);
    }
    await response.json();
    return (performance.now() - startedAt) / 1000;
  } finally {
    window.clearTimeout(timeout);
  }
}

export default function Home() {
  const [documents, setDocuments] = useState<AssistantDocument[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [status, setStatus] = useState("Loading your assistant…");
  const [diagnostic, setDiagnostic] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [heroMode, setHeroMode] = useState<HeroMode>("idle");
  const [isAtLatestMessage, setIsAtLatestMessage] = useState(true);
  const [hasIdleVideo, setHasIdleVideo] = useState(false);
  const [hasTalkingVideo, setHasTalkingVideo] = useState(false);
  const [ollamaAddress, setOllamaAddress] = useState(OLLAMA_DEFAULT);
  const [ollamaModel, setOllamaModel] = useState("");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [providerChoice, setProviderChoice] = useState<ProviderChoice>("auto");
  const [groqKey, setGroqKey] = useState("");
  const [groqModel, setGroqModel] = useState("");
  const [groqModels, setGroqModels] = useState<string[]>([]);
  const [speechLanguage, setSpeechLanguage] = useState("en-NG");
  const [voiceChat, setVoiceChat] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [microphoneStatus, setMicrophoneStatus] = useState("");
  const [speakReplies, setSpeakReplies] = useState(true);
  const [settingsError, setSettingsError] = useState("");
  const [debugDetails, setDebugDetails] = useState<DebugDetails>({
    question: "Waiting for a question…",
    retrieved: "–",
    prompt: "–",
    generation: "–",
    metrics: "–",
  });
  const [copyStatus, setCopyStatus] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const artworkRef = useRef<SVGSVGElement>(null);
  const idleVideoRef = useRef<HTMLVideoElement>(null);
  const talkingVideoRef = useRef<HTMLVideoElement>(null);
  const settingsSectionRef = useRef<HTMLElement>(null);
  const busyRef = useRef(false);
  const turnsRef = useRef<ChatTurn[]>([]);
  const documentsRef = useRef<AssistantDocument[]>([]);
  const voiceChatRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const askRef = useRef<(question: string, voice?: { confidence: number }) => Promise<void>>(
    async () => {},
  );
  const addressRef = useRef(OLLAMA_DEFAULT);
  const ollamaModelRef = useRef("");
  const groqKeyRef = useRef("");
  const groqModelRef = useRef("");
  const speechVoicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speechLanguageRef = useRef("en-NG");
  const providerChoiceRef = useRef<ProviderChoice>("auto");
  const speakRepliesRef = useRef(true);

  const savePreference = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
      setSettingsError("");
    } catch (error) {
      setSettingsError(`Could not save this setting in browser storage: ${errorMessage(error)}`);
    }
  };

  useEffect(() => {
    let active = true;
    const speechSynthesis = window.speechSynthesis;
    const updateSpeechVoices = () => {
      speechVoicesRef.current = speechSynthesis?.getVoices() ?? [];
    };
    updateSpeechVoices();
    speechSynthesis?.addEventListener("voiceschanged", updateSpeechVoices);

    async function initialize() {
      try {
        const storedDocuments = await listDocuments();
        if (!active) return;
        const sortedDocuments = storedDocuments.sort((left, right) => left.addedAt - right.addedAt);
        documentsRef.current = sortedDocuments;
        setDocuments(sortedDocuments);
      } catch (error) {
        if (!active) return;
        setUploadError(`Could not load browser-saved documents: ${errorMessage(error)}`);
      }

      let savedAddress = OLLAMA_DEFAULT;
      let savedProvider: string | null = null;
      let savedKey = "";
      let savedModel = "";
      let savedLanguage = "en-NG";
      try {
        savedAddress = localStorage.getItem("lyla_ollama") || OLLAMA_DEFAULT;
        savedProvider = localStorage.getItem("lyla_prov");
        savedKey = localStorage.getItem("lyla_groq_key") || "";
        savedModel = localStorage.getItem("lyla_gmodel") || "";
        savedLanguage = localStorage.getItem("lyla_lang") || "en-NG";
      } catch (error) {
        setSettingsError(`Could not read saved settings: ${errorMessage(error)}`);
      }
      addressRef.current = savedAddress;
      groqKeyRef.current = savedKey;
      groqModelRef.current = savedModel;
      speechLanguageRef.current = savedLanguage;
      if (savedProvider === "ollama" || savedProvider === "groq" || savedProvider === "auto") {
        providerChoiceRef.current = savedProvider;
        setProviderChoice(savedProvider);
      }
      setOllamaAddress(savedAddress);
      setGroqKey(savedKey);
      setGroqModel(savedModel);
      setSpeechLanguage(savedLanguage);
      setMessages([newMessage("assistant", STARTER_MESSAGE)]);

      const speechWindow = window as WindowWithSpeechRecognition;
      setVoiceSupported(Boolean(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition));
      setInitialized(true);
      if (active) setStatus("Ready to connect");
    }

    void initialize();
    return () => {
      active = false;
      speechSynthesis?.removeEventListener("voiceschanged", updateSpeechVoices);
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation && isAtLatestMessage) conversation.scrollTop = conversation.scrollHeight;
  }, [isAtLatestMessage, messages]);

  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  useEffect(() => {
    voiceChatRef.current = voiceChat;
  }, [voiceChat]);

  useEffect(() => {
    speakRepliesRef.current = speakReplies;
  }, [speakReplies]);

  useEffect(() => {
    if (heroMode !== "talking") return;
    const mouth = artworkRef.current?.querySelector<SVGGElement>("#mouthOpen");
    if (!mouth) return;
    const interval = window.setInterval(() => {
      mouth.style.transform = `scaleY(${(0.25 + Math.random() * 0.8).toFixed(2)})`;
    }, 110);
    return () => {
      window.clearInterval(interval);
      mouth.style.transform = "scaleY(.05)";
    };
  }, [heroMode]);

  useEffect(() => {
    const idleVideo = idleVideoRef.current;
    const talkingVideo = talkingVideoRef.current;
    if (idleVideo) {
      const useTalkingVideo = heroMode === "talking" && hasTalkingVideo;
      idleVideo.style.display = hasIdleVideo && !useTalkingVideo ? "block" : "none";
      talkingVideo?.style.setProperty(
        "display",
        useTalkingVideo ? "block" : "none",
      );
      if (hasIdleVideo && !useTalkingVideo) void idleVideo.play().catch(() => {});
      if (useTalkingVideo && talkingVideo) void talkingVideo.play().catch(() => {});
    }
    heroRef.current?.classList.toggle("hasvid", hasIdleVideo);
  }, [hasIdleVideo, hasTalkingVideo, heroMode]);

  useEffect(() => {
    const scene = artworkRef.current;
    if (!scene) return;
    const mediaQuery = window.matchMedia("(max-width: 820px)");
    const fitScene = () => {
      scene.setAttribute("viewBox", mediaQuery.matches ? "110 70 380 440" : "0 0 600 560");
      scene.setAttribute("preserveAspectRatio", mediaQuery.matches ? "xMidYMid meet" : "xMidYMid slice");
    };
    fitScene();
    mediaQuery.addEventListener("change", fitScene);
    return () => mediaQuery.removeEventListener("change", fitScene);
  }, []);

  const addNotice = useCallback((content: string) => {
    setMessages((current) => [...current, newMessage("assistant", content)]);
  }, []);

  const setAssistantStatus = useCallback((text: string) => setStatus(text), []);

  const startVoiceRecognition = useCallback(() => {
    const speechWindow = window as WindowWithSpeechRecognition;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setAssistantStatus("Voice input is not supported in this browser.");
      return;
    }

    recognitionRef.current?.stop();
    const recognition = new Recognition();
    recognition.lang = speechLanguageRef.current;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = voiceChatRef.current;
    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";
      let confidence = 0;
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        if (result.isFinal) {
          finalText += result[0].transcript;
          confidence = result[0].confidence;
        } else {
          interimText += result[0].transcript;
        }
      }
      setDraft(finalText || interimText);
      if (finalText.trim()) {
        recognition.stop();
        void askRef.current(finalText.trim(), { confidence });
      }
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted" && event.error !== "no-speech") {
        setHeroMode("idle");
        setAssistantStatus(`Voice input error: ${event.error}. You can still type.`);
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (!busyRef.current && !window.speechSynthesis?.speaking) setHeroMode("idle");
      if (voiceChatRef.current && !busyRef.current && !window.speechSynthesis?.speaking) {
        window.setTimeout(() => {
          if (voiceChatRef.current && !busyRef.current) startVoiceRecognition();
        }, 400);
      }
    };
    recognitionRef.current = recognition;
    setHeroMode("listening");
    setAssistantStatus("Listening…");
    try {
      recognition.start();
    } catch (error) {
      setAssistantStatus(`Could not start voice input: ${errorMessage(error)}`);
    }
  }, [setAssistantStatus]);

  const speak = useCallback(
    (text: string) => {
      if (!speakRepliesRef.current || !("speechSynthesis" in window)) {
        if (voiceChatRef.current) startVoiceRecognition();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text.replace(/[*_#`]/g, ""));
      utterance.lang = speechLanguageRef.current;
      const voices = speechVoicesRef.current.length
        ? speechVoicesRef.current
        : window.speechSynthesis.getVoices();
      const voice = preferredVoice(voices, speechLanguageRef.current);
      if (voice) utterance.voice = voice;
      utterance.onstart = () => {
        setHeroMode("talking");
        setAssistantStatus("Speaking…");
      };
      utterance.onend = () => {
        setHeroMode("idle");
        setAssistantStatus("Ready");
        if (voiceChatRef.current) startVoiceRecognition();
      };
      utterance.onerror = () => {
        setHeroMode("idle");
        if (voiceChatRef.current) startVoiceRecognition();
      };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    },
    [setAssistantStatus, startVoiceRecognition],
  );

  const ask = useCallback(
    async (rawQuestion: string, voice?: { confidence: number }) => {
      const question = rawQuestion.trim();
      if (!question || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setHeroMode("thinking");
      setDraft("");
      window.speechSynthesis?.cancel();

      const cleanQuestion = voice ? fixSpeech(question) : question;
      const confidence = voice?.confidence ?? 0;
      const spokenTag = voice
        ? `[Spoken, ${confidence ? `confidence ${Math.round(confidence * 100)}%${confidence < 0.6 ? ", LOW" : ""}` : "confidence unknown"}] `
        : "";
      const retrieved = retrieveKnowledge(cleanQuestion, documentsRef.current);
      const contextMessages: ChatTurn[] = [
        {
          role: "system",
          content: buildSystemPrompt(retrieved.instructions, retrieved.references),
        },
        ...turnsRef.current.slice(-8),
        { role: "user", content: `${spokenTag}${cleanQuestion}` },
      ];
      const requestStartedAt = performance.now();
      let firstTokenAt = 0;
      let fullResponse = "";
      const assistantId = crypto.randomUUID();
      const receiveToken = (token: string) => {
        if (!firstTokenAt) firstTokenAt = performance.now();
        setHeroMode("idle");
        fullResponse += token;
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, content: fullResponse } : message,
          ),
        );
        setDebugDetails((current) => ({ ...current, generation: fullResponse }));
      };
      const userMessage = newMessage("user", question);
      setMessages((current) => [
        ...current,
        userMessage,
        { id: assistantId, role: "assistant", content: "", time: messageTime() },
      ]);
      setDebugDetails({
        question: `${voice ? "Voice" : "Typed"} input: ${spokenTag}${cleanQuestion}`,
        retrieved: [
          retrieved.instructions
            ? `Owner guidance (${retrieved.instructions.length} characters)`
            : "No owner guidance",
          ...retrieved.references.map((chunk) => `${chunk.id}\n${chunk.text}`),
        ].join("\n\n"),
        prompt: contextMessages.map((message) => `[${message.role}]\n${message.content}`).join("\n\n"),
        generation: "Waiting for first token…",
        metrics: "Request in progress…",
      });
      setAssistantStatus("Thinking…");

      let activeProvider: ActiveProvider | null = null;
      let modelInfo: ModelInfo | null = null;
      let lastError: unknown = null;
      const selectedProvider = providerChoiceRef.current;
      const attempts: ActiveProvider[] =
        selectedProvider === "groq"
          ? ["groq"]
          : selectedProvider === "ollama"
            ? ["ollama"]
            : ["ollama", "groq"];
      const usableAttempts = attempts.filter(
        (provider) => provider !== "groq" || Boolean(groqKeyRef.current),
      );

      for (const provider of usableAttempts) {
        try {
          modelInfo =
            provider === "groq"
              ? await streamGroq(
                  groqKeyRef.current,
                  groqModelRef.current,
                  contextMessages,
                  receiveToken,
                )
              : await streamOllama(
                  addressRef.current,
                  ollamaModelRef.current,
                  contextMessages,
                  receiveToken,
                );
          activeProvider = provider;
          break;
        } catch (error) {
          lastError = error;
          if (fullResponse) {
            activeProvider = provider;
            modelInfo = {
              model: provider === "groq" ? groqModelRef.current : ollamaModelRef.current,
              tokens: "?",
              tokensPerSecond: "?",
              where: "The response stream was interrupted.",
            };
            break;
          }
          if (provider === "ollama" && usableAttempts.includes("groq")) {
            setAssistantStatus("Ollama is unavailable; trying the Groq backup…");
          }
        }
      }

      if (activeProvider && modelInfo) {
        const finalResponse =
          fullResponse || "Sorry, I didn't catch that. Could you say it again?";
        if (fullResponse) {
          const updatedTurns = [
            ...turnsRef.current,
            { role: "user" as const, content: cleanQuestion },
            { role: "assistant" as const, content: fullResponse },
          ];
          turnsRef.current = updatedTurns;
          setTurns(updatedTurns);
        }
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, content: finalResponse } : message,
          ),
        );
        setDebugDetails((current) => ({
          ...current,
          generation: fullResponse || finalResponse,
          metrics: `${activeProvider} · ${modelInfo.model} · ${modelInfo.tokens} tokens · first token ${firstTokenAt ? Math.round(firstTokenAt - requestStartedAt) : "?"} ms · ${modelInfo.tokensPerSecond} tokens/s · ${modelInfo.where}`,
        }));
        setAssistantStatus(
          activeProvider === "groq" ? "Live assistant · Groq cloud" : "Live assistant · local",
        );
        if (speakRepliesRef.current && fullResponse) speak(finalResponse);
        else if (voiceChatRef.current) startVoiceRecognition();
        if (modelInfo.where.includes("Groq")) {
          setDiagnostic(
            `${modelInfo.model} · ${modelInfo.tokens} tokens · ${modelInfo.where}`,
          );
        }
      } else {
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId
              ? {
                  ...message,
                  content: !usableAttempts.length
                    ? "No model is available for the selected provider. Add a Groq key or choose a provider in settings."
                    : `I couldn't get an answer: ${errorMessage(lastError)} Open settings to check the model connection.`,
                  error: true,
                }
              : message,
          ),
        );
        setAssistantStatus("Setup needed");
      }

      busyRef.current = false;
      setBusy(false);
      if (!window.speechSynthesis?.speaking && !voiceChatRef.current) setHeroMode("idle");
      if (!activeProvider && voiceChatRef.current) startVoiceRecognition();
    },
    [setAssistantStatus, speak, startVoiceRecognition],
  );

  useEffect(() => {
    askRef.current = ask;
  }, [ask]);

  const checkConnections = useCallback(async () => {
    setDiagnostic("Checking model connections…");
    const selectedProvider = providerChoiceRef.current;
    let localReady = false;
    let cloudReady = false;
    let localMessage = "Ollama has not been checked.";
    let cloudMessage = "Groq backup is not configured.";

    if (selectedProvider !== "groq") {
      try {
        const response = await fetch(`${addressRef.current}/api/tags`);
        if (!response.ok) throw new Error(`Ollama returned ${response.status}.`);
        const data = (await response.json()) as { models?: Array<{ name: string }> };
        const names = (data.models ?? [])
          .map(({ name }) => name)
          .filter((name) => !/embed/i.test(name));
        if (!names.length) throw new Error("No chat models are installed.");
        const preferred = names.find((name) => /llama3\.2|qwen2\.5|gemma|phi|mistral|llama3/i.test(name));
        const selected = names.includes(ollamaModelRef.current)
          ? ollamaModelRef.current
          : preferred ?? names[0];
        ollamaModelRef.current = selected;
        setOllamaModel(selected);
        setOllamaModels(names);
        localMessage = `Ollama is reachable. Loading ${selected}…`;
        setDiagnostic(`${localMessage}\n${cloudMessage}`);
        const warmupSeconds = await warmOllamaModel(addressRef.current, selected);
        localReady = true;
        localMessage = `Ollama is ready. ${selected} answered in ${warmupSeconds.toFixed(1)} seconds.`;
      } catch (error) {
        localMessage = `Ollama unavailable: ${errorMessage(error)}`;
      }
    } else {
      localMessage = "Skipped because Groq-only mode is selected.";
    }

    if (groqKeyRef.current) {
      try {
        const response = await fetch(`${GROQ_API}/models`, {
          headers: { Authorization: `Bearer ${groqKeyRef.current}` },
        });
        if (!response.ok) throw new Error(`Groq returned ${response.status}.`);
        const data = (await response.json()) as { data?: Array<{ id: string }> };
        const names = (data.data ?? [])
          .map(({ id }) => id)
          .filter((name) => !GROQ_SKIP.test(name))
          .sort();
        if (!names.length) throw new Error("No chat models are available for this key.");
        const selected = names.includes(groqModelRef.current)
          ? groqModelRef.current
          : names.find((name) => name === "openai/gpt-oss-20b") ?? names[0];
        groqModelRef.current = selected;
        setGroqModel(selected);
        setGroqModels(names);
        cloudReady = true;
        cloudMessage = `Groq key works. Selected model: ${selected}.`;
      } catch (error) {
        cloudMessage = `Groq unavailable: ${errorMessage(error)}`;
      }
    }

    setDiagnostic(`${localMessage}\n${cloudMessage}`);
    const usable = selectedProvider === "groq" ? cloudReady : selectedProvider === "ollama" ? localReady : localReady || cloudReady;
    setAssistantStatus(usable ? "Ready" : "Setup needed");
  }, [setAssistantStatus]);

  const testMicrophone = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicrophoneStatus("This browser does not provide microphone access.");
      return;
    }

    setMicrophoneStatus("Waiting for microphone permission…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicrophoneStatus(
        voiceSupported
          ? "Microphone permission works. Speech recognition also appears available."
          : "Microphone permission works, but speech recognition is not supported in this browser.",
      );
    } catch (error) {
      setMicrophoneStatus(`Microphone test failed: ${errorMessage(error)}`);
    }
  };

  useEffect(() => {
    if (initialized) void checkConnections();
  }, [initialized, checkConnections]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void ask(draft);
  };

  const onFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    let files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    const remainingSlots = MAX_SAVED_DOCUMENTS - documentsRef.current.length;
    const exceedsLimit = files.length > remainingSlots;
    if (exceedsLimit) {
      setUploadError(`You can save up to ${MAX_SAVED_DOCUMENTS} documents in this browser.`);
      files = files.slice(0, remainingSlots);
    }
    if (!files.length) return;
    setUploading(true);
    setUploadError(
      exceedsLimit
        ? `You can save up to ${MAX_SAVED_DOCUMENTS} documents in this browser.`
        : "",
    );
    const errors: string[] = [];
    const addedDocuments: AssistantDocument[] = [];

    for (const file of files) {
      try {
        const text = await extractDocumentText(file);
        const document: AssistantDocument = {
          id: crypto.randomUUID(),
          name: file.name,
          text,
          mode: "both",
          addedAt: Date.now(),
        };
        await saveDocument(document);
        addedDocuments.push(document);
      } catch (error) {
        errors.push(`${file.name}: ${errorMessage(error)}`);
      }
    }

    if (errors.length) setUploadError(errors.join("\n"));
    if (addedDocuments.length) {
      const updatedDocuments = [...documentsRef.current, ...addedDocuments];
      documentsRef.current = updatedDocuments;
      setDocuments(updatedDocuments);
      addNotice(
        `${addedDocuments.length} document${addedDocuments.length === 1 ? "" : "s"} added. I'll use their guidance and relevant information in future answers.`,
      );
    }
    setUploading(false);
  };

  const onDocumentModeChange = async (id: string, mode: DocumentMode) => {
    const updatedDocuments = documentsRef.current.map((document) =>
      document.id === id ? { ...document, mode } : document,
    );
    const changedDocument = updatedDocuments.find((document) => document.id === id);
    if (!changedDocument) return;
    try {
      await saveDocument(changedDocument);
      documentsRef.current = updatedDocuments;
      setDocuments(updatedDocuments);
    } catch (error) {
      setUploadError(`Could not update ${changedDocument.name}: ${errorMessage(error)}`);
    }
  };

  const onDocumentRemove = async (document: AssistantDocument) => {
    try {
      await deleteDocument(document.id);
      const updatedDocuments = documentsRef.current.filter((item) => item.id !== document.id);
      documentsRef.current = updatedDocuments;
      setDocuments(updatedDocuments);
      setUploadError("");
    } catch (error) {
      setUploadError(`Could not remove ${document.name}: ${errorMessage(error)}`);
    }
  };

  const onProviderChange = (choice: ProviderChoice) => {
    providerChoiceRef.current = choice;
    setProviderChoice(choice);
    savePreference("lyla_prov", choice);
    void checkConnections();
  };

  const onAddressChange = (value: string) => {
    const normalized = (value.trim() || OLLAMA_DEFAULT).replace(/\/+$/, "");
    addressRef.current = normalized;
    setOllamaAddress(normalized);
    savePreference("lyla_ollama", normalized);
    void checkConnections();
  };

  const onKeyChange = (value: string) => {
    groqKeyRef.current = value.trim();
    setGroqKey(value);
  };

  const onSaveKey = () => {
    savePreference("lyla_groq_key", groqKeyRef.current);
    setGroqModel("");
    groqModelRef.current = "";
    void checkConnections();
  };

  const onGroqModelChange = (value: string) => {
    groqModelRef.current = value;
    setGroqModel(value);
    savePreference("lyla_gmodel", value);
  };

  const onOllamaModelChange = (value: string) => {
    ollamaModelRef.current = value;
    setOllamaModel(value);
    void checkConnections();
  };

  const onLanguageChange = (value: string) => {
    speechLanguageRef.current = value;
    setSpeechLanguage(value);
    savePreference("lyla_lang", value);
  };

  const toggleVoiceChat = () => {
    if (voiceChatRef.current) {
      voiceChatRef.current = false;
      setVoiceChat(false);
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
      setHeroMode("idle");
      setAssistantStatus("Ready");
      return;
    }
    voiceChatRef.current = true;
    setVoiceChat(true);
    setSpeakReplies(true);
    speakRepliesRef.current = true;
    startVoiceRecognition();
  };

  const startOneShotVoice = () => {
    voiceChatRef.current = false;
    setVoiceChat(false);
    startVoiceRecognition();
  };

  const copyConversation = async () => {
    try {
      await navigator.clipboard.writeText(
        messages.map(({ role, content }) => `${role === "user" ? "You" : "Lyla"}: ${content}`).join("\n\n"),
      );
      setCopyStatus("Copied");
      window.setTimeout(() => setCopyStatus(""), 1600);
    } catch (error) {
      setCopyStatus(`Copy failed: ${errorMessage(error)}`);
    }
  };

  if (!initialized) {
    return (
      <main className="loading-screen">
        <div className="brand-mark">L</div>
        <p>Loading Lyla…</p>
      </main>
    );
  }

  return (
    <main className={`app-shell${settingsOpen ? " open" : ""}`}>
      <section
        ref={heroRef}
        className={`hero ${heroMode}${hasIdleVideo ? " hasvid" : ""}`}
        aria-label="Lyla, FAT Culinary dining assistant"
      >
        <LylaArtwork ref={artworkRef} />
        <video
          ref={idleVideoRef}
          className="vid"
          src="/lyla-idle.mp4"
          muted
          loop
          playsInline
          autoPlay
          onLoadedData={() => setHasIdleVideo(true)}
        />
        <video
          ref={talkingVideoRef}
          className="vid"
          src="/lyla-talking.mp4"
          muted
          loop
          playsInline
          onLoadedData={() => setHasTalkingVideo(true)}
        />
        <div className="brand">FAT CULINARY</div>
        <div className="wave" aria-hidden="true">
          <i /><i /><i /><i /><i />
        </div>
        <div className="who">
          <div className="tag">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-4 0-8 2-8 5v3h16v-3c0-3-4-5-8-5z" />
            </svg>
            Lyla · Your assistant
          </div>
          {voiceSupported && (
            <button
              className="talk"
              type="button"
              aria-pressed={voiceChat}
              onClick={toggleVoiceChat}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4zm6-4a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.9V22h2v-3.1A8 8 0 0 0 20 11z" />
              </svg>
              <span>{voiceChat ? "End voice chat" : "Talk to Lyla"}</span>
            </button>
          )}
        </div>
      </section>

      <section className="chat" aria-label="Chat with Lyla">
        <div className="top">
          <h1>Chats</h1>
          <div className="icons">
            <button
              className="ib"
              type="button"
              aria-label="Settings and documents"
              aria-pressed={settingsOpen}
              title="Settings and documents"
              onClick={() => setSettingsOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </button>
          </div>
        </div>
        <div className="contact">
          <div className="face">
            <svg viewBox="185 118 230 230" aria-hidden="true"><use href="#head" /></svg>
            <b />
          </div>
          <div className="contact-info">
            <strong>FAT Culinary Support</strong>
            <span>{status}</span>
          </div>
          <button
            className="ib"
            type="button"
            aria-pressed={speakReplies}
            aria-label="Voice replies on/off"
            title="Voice replies on/off"
            onClick={() => {
              const next = !speakRepliesRef.current;
              speakRepliesRef.current = next;
              setSpeakReplies(next);
              if (!next) window.speechSynthesis?.cancel();
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4z" />
              {speakReplies && <><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>}
            </svg>
          </button>
        </div>
        <div
          className="conversation"
          ref={conversationRef}
          aria-live="polite"
          onScroll={(event) => {
            const element = event.currentTarget;
            setIsAtLatestMessage(
              element.scrollHeight - element.scrollTop - element.clientHeight < 48,
            );
          }}
        >
          {messages.map((message) => (
            <article
              className={`msg ${message.role === "user" ? "u" : "a"}${message.error ? " err" : ""}`}
              key={message.id}
            >
              <span className="txt">{message.content || (busy ? <span className="dots"><i /><i /><i /></span> : "")}</span>
              <time className="time">{message.time}{message.role === "user" && " ✓✓"}</time>
            </article>
          ))}
        </div>
        {!isAtLatestMessage && (
          <button
            className="latest-message-button"
            type="button"
            onClick={() => {
              const conversation = conversationRef.current;
              if (conversation) conversation.scrollTop = conversation.scrollHeight;
              setIsAtLatestMessage(true);
            }}
          >
            ↓ Latest message
          </button>
        )}
        <div className="chips">
          {QUICK_QUESTIONS.map((question) => (
            <button key={question} type="button" disabled={busy} onClick={() => void ask(question)}>{question}</button>
          ))}
        </div>
        <form className="composer" onSubmit={onSubmit}>
          <div className="field">
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a message…" aria-label="Your message" autoComplete="off" />
            {voiceSupported && (
              <button className={`ib mic${heroMode === "listening" ? " on" : ""}`} type="button" onClick={startOneShotVoice} disabled={busy} aria-label="Speak one message" title="Speak one message">
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4zm6-4a6 6 0 0 1-12 0H4a8 8 0 0 0 7 7.9V22h2v-3.1A8 8 0 0 0 20 11z" /></svg>
              </button>
            )}
          </div>
          <button className={`ib send${draft.trim() ? " ready" : ""}`} type="submit" disabled={busy || !draft.trim()} aria-label="Send">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 20.5 22 12 3 3.5l.01 6.6L16 12 3.01 13.9z" /></svg>
          </button>
        </form>
      </section>

      {settingsOpen && (
        <aside className="hood" aria-label="Assistant settings and documents">
          <div className="hoodtop">
            <span>Assistant settings</span>
            <button type="button" className="b2 small" onClick={() => setSettingsOpen(false)}>Close</button>
          </div>
          <section className="settings-section">
            <h2>Assistant documents</h2>
            <small>Upload guidance and facts for your assistant.</small>
            <button className="upload-button" type="button" onClick={() => fileInput.current?.click()} disabled={uploading}>
              {uploading ? "Reading documents…" : "＋ Upload documents"}
            </button>
            <input ref={fileInput} className="visually-hidden" type="file" accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown" multiple onChange={(event) => void onFilesSelected(event)} aria-label="Upload PDF, Word, text, or Markdown documents" />
            <small className="storage-note">PDF, DOCX, TXT, Markdown · 10 MB per file · 20 files · saved in this browser</small>
            {uploadError && <p className="inline-error" role="alert">{uploadError}</p>}
            <ul className="document-list">
              {documents.map((document) => (
                <li className="document-card" key={document.id}>
                  <div className="document-heading">
                    <span className="document-icon" aria-hidden="true">DOC</span>
                    <span className="document-name" title={document.name}>{document.name}</span>
                    <button className="remove-document" type="button" onClick={() => void onDocumentRemove(document)} aria-label={`Remove ${document.name}`} title="Remove document">×</button>
                  </div>
                  <label className="document-mode">Used as
                    <select value={document.mode} onChange={(event) => void onDocumentModeChange(document.id, event.target.value as DocumentMode)}>
                      <option value="both">Guidance and facts</option>
                      <option value="instructions">Assistant guidance</option>
                      <option value="reference">Reference facts</option>
                    </select>
                  </label>
                </li>
              ))}
              {!documents.length && <li className="empty-documents">No documents yet. Upload a guide to customize your assistant.</li>}
            </ul>
            <div className="privacy-card">
              <strong>Documents stay in this browser.</strong>
              <p>Ollama keeps requests on this computer. Groq mode sends your question and matching document text to Groq.</p>
            </div>
          </section>

          <section className="settings-section" ref={settingsSectionRef} id="model-settings">
            <h2>Model and voice setup</h2>
            {settingsError && <p className="inline-error" role="alert">{settingsError}</p>}
            <label className="field-label">Answer with
              <select value={providerChoice} onChange={(event) => onProviderChange(event.target.value as ProviderChoice)}>
                <option value="auto">Auto: local first, Groq backup</option>
                <option value="ollama">Ollama only (local)</option>
                <option value="groq">Groq only (cloud)</option>
              </select>
            </label>
            {providerChoice !== "groq" && <>
              <label className="field-label">Ollama address
                <input type="url" value={ollamaAddress} onChange={(event) => setOllamaAddress(event.target.value)} onBlur={(event) => onAddressChange(event.target.value)} spellCheck={false} />
              </label>
              <label className="field-label">Local model
                <select value={ollamaModel} onChange={(event) => onOllamaModelChange(event.target.value)}>
                  {ollamaModels.length ? ollamaModels.map((name) => <option key={name}>{name}</option>) : <option value="">Check Ollama connection</option>}
                </select>
              </label>
            </>}
            {providerChoice !== "ollama" && <>
              <label className="field-label">Groq API key
                <input type="password" value={groqKey} onChange={(event) => onKeyChange(event.target.value)} autoComplete="off" placeholder="Optional key beginning with gsk_" />
              </label>
              <button className="text-button" type="button" onClick={onSaveKey}>Save key and check</button>
              {groqModels.length > 0 && <label className="field-label">Groq model
                <select value={groqModel} onChange={(event) => onGroqModelChange(event.target.value)}>{groqModels.map((name) => <option key={name}>{name}</option>)}</select>
              </label>}
            </>}
            <label className="field-label">Speaking language
              <select value={speechLanguage} onChange={(event) => onLanguageChange(event.target.value)}>
                <option value="en-NG">English (Nigeria)</option>
                <option value="en-GB">English (UK)</option>
                <option value="en-US">English (US)</option>
              </select>
            </label>
            <button className="check-button" type="button" onClick={() => void checkConnections()}>Check model connections</button>
            {voiceSupported && <button className="text-button" type="button" onClick={() => void testMicrophone()}>Test microphone</button>}
            {microphoneStatus && <p className="diagnostic-box">{microphoneStatus}</p>}
            <pre className="diagnostic-box">{diagnostic || "No connection checks run yet."}</pre>
            <button className="text-button" type="button" onClick={() => void copyConversation()}>{copyStatus || "Copy conversation"}</button>
          </section>

          <section className="debug-panel" aria-label="Under the hood">
            <h2>Under the hood</h2>
            <div className="debug-section"><strong>1. The question</strong><pre>{debugDetails.question}</pre></div>
            <div className="debug-section"><strong>2. Retrieval</strong><pre>{debugDetails.retrieved}</pre></div>
            <div className="debug-section"><strong>3. The prompt</strong><pre>{debugDetails.prompt}</pre></div>
            <div className="debug-section"><strong>4. Generation</strong><pre>{debugDetails.generation}</pre></div>
            <div className="debug-section"><strong>Model details</strong><pre>{debugDetails.metrics}</pre></div>
          </section>
        </aside>
      )}
    </main>
  );
}
