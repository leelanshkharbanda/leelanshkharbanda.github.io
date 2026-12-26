---
title: 'Chronos-DSP: from geometry to simulated IQ'
summary: 'Wireless-channel simulator built with Elixir/Phoenix and Rust, connecting 3D room geometry to simulated QPSK IQ and BER.'
metaDescription: 'Elixir, Phoenix, and Rust wireless-channel simulator with 3D scene geometry and deterministic simulated QPSK IQ and BER.'
status: 'released'
role: 'individual'
stack:
  - 'Elixir'
  - 'Phoenix'
  - 'LiveView'
  - 'Rust'
  - 'Rustler NIF'
  - 'StreamData'
  - 'ECharts'
links:
  - label: 'Source repository'
    url: 'https://github.com/leelanshkharbanda/Chronos-DSP'
    kind: 'source'
  - label: 'v3.2.0 release (Dec 10, 2026)'
    url: 'https://github.com/leelanshkharbanda/Chronos-DSP/releases/tag/v3.2.0'
    kind: 'release'
  - label: 'Earlier CI run (Nov 25, 2026)'
    url: 'https://github.com/leelanshkharbanda/Chronos-DSP/actions/runs/45619704945'
    kind: 'tests'
results:
  - claim: 'CI snapshot (Nov 25, 2026)'
    value: '459 Elixir tests, 41 StreamData properties, 6 Rust tests passing'
    evidenceClass: 'artifact'
    method: 'Historical successful GitHub Actions run at c8ec0b0d5882; counts are not claimed for v3.2.0.'
    source: 'https://github.com/leelanshkharbanda/Chronos-DSP/actions/runs/45619704945'
  - claim: 'v3.2.0 release'
    value: 'Tagged public release · Dec 10, 2026'
    evidenceClass: 'artifact'
    method: 'Public GitHub Releases page.'
    source: 'https://github.com/leelanshkharbanda/Chronos-DSP/releases/tag/v3.2.0'
  - claim: 'Deterministic QPSK output'
    value: 'Repeatable baseband IQ, received power, path count, and BER per seed'
    evidenceClass: 'simulation'
    method: 'Software simulation via Rust NIF / Elixir renderer and JSON simulate API.'
    source: 'https://github.com/leelanshkharbanda/Chronos-DSP#json-api'
diagram: 'signal-path'
diagramAlt: 'Signal-path diagram from 2D scene geometry and multipath rays to QPSK rendering and simulated IQ/BER output.'
diagramCaption: 'Scene geometry to multipath rays and QPSK IQ/BER.'
depth: 'flagship'
draft: false
---

## Overview

Chronos-DSP is a wireless-channel simulator I built in Elixir/Phoenix and Rust. It models a small 3D scene of transmitters, receivers, and walls, with a top-down 2D workbench and an optional 3D view. Moving the scene shows how path length, reflections, knife-edge diffraction, wall attenuation, and Doppler shift change the simulated QPSK constellation, waveform, spectrum, and BER.

I also wanted to wire Phoenix LiveView together with a Rust NIF. Phoenix handles browser sessions and UI state, while Rust runs the DSP math on a dirty CPU scheduler. There's also a pure-Elixir fallback renderer that implements the exact same interpolation, phase rotation, and `xorshift64*` PRNG behavior so both backends match sample-for-sample.

## How it works

- **Channel geometry:** derives line-of-sight, image-source reflections, knife-edge diffraction around wall edges, and wall transmission paths, keeping the strongest paths up to a scene cap.
- **DSP chain:** takes those delays, gains, and Doppler offsets into a baseband QPSK renderer with fractional-delay interpolation and complex Gaussian noise.
- **Interface & API:** every browser tab gets a supervised LiveView simulation session, alongside a headless `POST /api/simulate` JSON endpoint and CSV exports for metrics and IQ samples.

## Running locally

Check `.tool-versions`, run `bin/setup` and `bin/test` for both Elixir and Rust suites, then start `mix phx.server`. The current public release is [`v3.2.0`](https://github.com/leelanshkharbanda/Chronos-DSP/releases/tag/v3.2.0).
