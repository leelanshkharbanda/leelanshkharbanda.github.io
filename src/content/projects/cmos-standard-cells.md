---
title: '65 nm CMOS Standard Cells'
summary: 'Transistor-level design, physical verification, and post-layout characterization of an inverter, NAND3, and 12-transistor XOR.'
metaDescription: 'Individual Digital VLSI Design coursework: CMOS standard-cell layout, DRC/LVS, parasitic extraction, and timing characterization.'
status: coursework
role: individual
creditLabel: 'Individual coursework · Digital VLSI Design'
stack:
  - '65 nm CMOS'
  - 'Cadence Virtuoso'
  - 'Calibre'
  - 'ELDO'
links: []
results: []
evidenceNote: 'Results summarized from coursework simulation and verification reports. Circuit layouts, netlists, and original reports are not redistributed.'
diagram: none
diagramAlt: 'No public circuit layout is provided.'
diagramCaption: 'Standard-cell design and verification.'
depth: medium
draft: false
---

## Overview

I designed and characterized three CMOS standard cells in a 65 nm process. Each assignment moved from transistor-level design into physical layout, design-rule checking (DRC), layout-versus-schematic verification (LVS), parasitic extraction, and electrical simulation. The real question was whether a design that worked in the schematic continued to meet its timing target after layout.

## Three cells, one design flow

The inverter used a 13-track layout with a 20 fF load. The three-input NAND occupied 9.945 µm² and was characterized across six PVT corners. The 12-transistor XOR also used a 13-track layout, extending the same physical verification workflow to a more complex cell.

PVT refers to process, voltage, and temperature conditions. Simulating across different corners revealed the timing sensitivity that a nominal simulation alone would miss.

## What changed after extraction

The inverter's average propagation delay increased from 43.7 ps before extraction to 45.2 ps afterward, with the reported test condition of 1.08 V and 125 °C at the slow process corner. Both transition delays were below the 60 ps target.

For the NAND3, I compared pre- and post-layout simulations across six corners and carried out a 100-run mismatch Monte Carlo analysis. The XOR extended the statistical analysis to 600 samples across six PVT corners.

The XOR's worst reported post-layout delay was 121.8 ps at 1.08 V and 125 °C in the slow process corner, below the 150 ps target. Its 26.416 µm² layout had zero reported DRC violations across 1,583 checks and passed LVS.

## Limits

These are results from the chosen process models, extracted layouts, and simulation conditions. They are not measurements of fabricated silicon or claims about the performance of a manufactured standard-cell library.
