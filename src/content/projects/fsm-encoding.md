---
title: 'Verilog FSM: Encoding and Synthesis'
summary: 'Compared Gray and one-hot encodings of the same five-state Verilog controller through functional verification, coverage, and generic synthesis.'
metaDescription: 'Individual VLSI Design Flow coursework comparing Gray and one-hot encodings of the same Verilog state machine.'
status: coursework
role: individual
creditLabel: 'Individual coursework · VLSI Design Flow'
stack:
  - 'Verilog'
  - 'Icarus Verilog'
  - 'Covered'
  - 'Yosys'
links: []
results: []
evidenceNote: 'Results summarized from coursework simulation, coverage, and synthesis reports. RTL, test vectors, and netlists are not redistributed.'
diagram: none
diagramAlt: 'No public state machine implementation is provided.'
diagramCaption: 'Functional verification and encoding tradeoffs.'
depth: medium
draft: false
---

## Overview

I implemented the same five-state Mealy finite state machine twice, once with Gray encoding and once with one-hot. A Mealy controller's outputs depend on both state and input. Both versions passed the functional tests, so I could compare how much logic each encoding produced in synthesis.

## Verifying behavior

A 24-vector test sequence exercised all 20 state/input combinations. I used Icarus Verilog for functional simulation and Covered to inspect several kinds of design coverage.

| Coverage measure              | Reported result |
| ----------------------------- | --------------- |
| State/input combinations      | 20 of 20        |
| Design combinational coverage | 21 of 21 (100%) |
| Design line coverage          | 47 of 59 (80%)  |

Full coverage of the combinational measure did not imply full line coverage; the two reports measure different aspects of the design.

## Comparing the encodings

I used the same generic Yosys synthesis flow for both designs, preserving the hand-written encodings so the tool did not silently replace them.

For this state machine, Gray encoding resulted in 25% fewer generic cells than one-hot encoding, as shown in the synthesis comparison above. I also compared area-only technology-mapped netlists, but did not use their counts to infer physical area.

## Limits

These are synthesis results for one controller and one tool configuration, not evidence that Gray encoding is universally better. Generic cell counts are not placed-and-routed area, timing, or power. A technology-specific implementation would be needed to evaluate those tradeoffs.
