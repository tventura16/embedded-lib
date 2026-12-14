// Type definitions for sintesis-pasarela-universal v2.1.0
// Project: https://github.com/sintesis/embedded-lib
// Definitions by: Sintesis Team

declare namespace SintesisPasarela {
  type Environment =
    | "web"
    | "react-native"
    | "worker"
    | "node"
    | "deno"
    | "unknown";

  type Mode = "auto" | "webview" | "iframe" | "api-only";

  interface CustomerInfo {
    email?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    identityNumber?: string | null;
  }

  interface Config {
    apiKey: string;
    baseUrl?: string;
    autoInit?: boolean;
    debug?: boolean;
    timeout?: number;
    mode?: Mode;
    customerInfo?: CustomerInfo;
    onSuccess?: (data: SuccessData) => void;
    onError?: (error: ErrorData) => void;
    onLoad?: (data: RenderResult) => void;
    onTokenExpired?: (data: TokenExpiredData) => void;
  }

  interface InitResult {
    success: true;
    accessToken: string;
    embedUrl: string;
    environment: Environment;
    timestamp: string;
  }

  type SuccessData = InitResult;

  interface ErrorData {
    context: string;
    message: string;
    error: Error;
    environment: Environment;
    timestamp: string;
    status: Status;
  }

  interface TokenExpiredData {
    refreshed: boolean;
    newToken: string | null;
  }

  interface Status {
    isInitialized: boolean;
    isLoading: boolean;
    hasAccessToken: boolean;
    hasEmbedUrl: boolean;
    environment: Environment;
    mode: Mode;
    retryCount: number;
    version: string;
    timestamp: string;
  }

  interface RenderOptions {
    width?: string;
    height?: string;
    style?: string;
    className?: string;
    mode?: Mode;
  }

  interface IframeRenderResult {
    type: "iframe";
    element: HTMLIFrameElement;
    url: string;
  }

  interface WebViewRenderResult {
    type: "webview";
    url: string;
    config: { width: string; height: string; style: string };
    environment: Environment;
  }

  interface ApiRenderResult {
    type: "api";
    accessToken: string;
    embedUrl: string;
    config: RenderOptions;
    environment: Environment;
    timestamp: string;
  }

  type RenderResult = IframeRenderResult | WebViewRenderResult | ApiRenderResult;

  interface PlatformInfo {
    [key: string]: string | undefined;
  }

  interface SintesisPasarelaCore {
    readonly environment: Environment;

    /** Autentica y genera el enlace embebido. Llamadas concurrentes comparten la misma promesa. */
    init(): Promise<InitResult>;
    /**
     * Renderiza la pasarela. `container` puede ser un elemento, un ID ("mi-div")
     * o un selector CSS ("#mi-div"). En modo iframe solo funciona en entorno web.
     */
    render(
      container?: HTMLElement | string | null,
      options?: RenderOptions
    ): Promise<RenderResult>;
    refresh(): Promise<InitResult>;
    setCustomerInfo(customerInfo?: CustomerInfo): Promise<void>;
    getCustomerInfo(): CustomerInfo | null;
    destroy(): void;
    getStatus(): Status;
    /** Lanza un Error si el SDK no está inicializado. */
    getEmbedUrl(): string;
    /** Lanza un Error si el SDK no está inicializado. */
    getAccessToken(): string;
  }

  interface Utils {
    detectEnvironment(): Environment;
    validateApiKey(apiKey: unknown): boolean;
    getPlatformInfo(): PlatformInfo;
  }

  interface SintesisPasarelaStatic {
    create(config: Config): SintesisPasarelaCore;
    /** Alias de create() */
    init(config: Config): SintesisPasarelaCore;
    /** Alias de create() */
    "new"(config: Config): SintesisPasarelaCore;
    autoInit(): void;
    readonly version: string;
    readonly environment: Environment;
    utils: Utils;
  }
}

declare const SintesisPasarela: SintesisPasarela.SintesisPasarelaStatic;

declare global {
  interface Window {
    SintesisPasarela: SintesisPasarela.SintesisPasarelaStatic;
  }
}

export = SintesisPasarela;
export as namespace SintesisPasarela;
