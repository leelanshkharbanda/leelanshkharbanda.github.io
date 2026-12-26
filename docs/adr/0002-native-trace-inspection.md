# Keep the trace, remove the renderer

The Chronos trace now ships as HTML and SVG. The same 64 simulated QPSK points, four stages, three presets and readable table are there before JavaScript loads. A small route-local controller handles selecting, hovering, pinning, keyboard movement and sharing a named state. It does not simulate arbitrary channels or require a framework renderer.

Why change it? A matched native browser navigation requested **74,911 gzip bytes** of trace-related scripts before and **4,693** after. This measures resource transfer, not phone latency or the whole page. The change preserves the plotted data and native interaction but adds 129 net source lines in the measured port. The extra code is justified here; this is not a rule to rewrite any other component or any project described on the site.

[Design comparison, browser recording and limitations](../review/studio/README.md).
