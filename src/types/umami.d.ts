// The tracker script of Umami (task 034) adds window.umami. Undefined without it: dev, ad blocker, still loading.
interface Window {
  umami?: {
    track(name: string, data?: Record<string, string | number | boolean>): void;
  };
}
