class TraceInstrument extends HTMLElement {
  private observer?: IntersectionObserver;
  private cleanup?: () => void;

  connectedCallback() {
    const root = this.querySelector<HTMLElement>('.trace-inspector__root');
    if (!root) return;
    const load = async () => {
      this.observer?.disconnect();
      const { enableTrace } = await import('./trace-native');
      if (this.isConnected && !this.cleanup) this.cleanup = enableTrace(root);
    };
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void load();
      },
      { rootMargin: '420px 0px' },
    );
    this.observer.observe(root);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.cleanup?.();
    this.cleanup = undefined;
  }
}
if (!customElements.get('trace-instrument'))
  customElements.define('trace-instrument', TraceInstrument);
