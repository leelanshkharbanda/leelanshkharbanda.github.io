---
title: 'HPC-Boost v2: four counters and a routing check'
summary: 'Earlier 45-binary study of malware detection with four CPU counters, holding out entire binaries and comparing fixed versus per-binary counter selection.'
metaDescription: 'Earlier 45-binary CPU PMU malware detection experiment with binary-grouped validation and fixed versus per-binary oracle comparison.'
status: research
role: team-research
creditLabel: 'Team research'
stack:
  - Python
  - CPU performance counters
  - XGBoost
  - grouped cross-validation
links:
  - label: 'Source repository'
    url: 'https://github.com/leelanshkharbanda/HPC_Boost'
    kind: 'source'
  - label: 'Earlier exp5 results memo'
    url: 'https://github.com/leelanshkharbanda/HPC_Boost/blob/main/hpc_boost_v2/experiments/exp5_recommender/RESULTS.md'
    kind: 'report'
  - label: 'Earlier per-binary oracle-gate analysis'
    url: 'https://github.com/leelanshkharbanda/HPC_Boost/blob/main/papers/hpc-boost-exp5-per-binary-gate.md'
    kind: 'report'
  - label: 'v2 tests'
    url: 'https://github.com/leelanshkharbanda/HPC_Boost/tree/main/hpc_boost_v2/tests'
    kind: 'tests'
results:
  - claim: 'Training-only fixed 4-event selection'
    value: '0.889 F1 · 0.886 balanced accuracy · 0.174 FPR'
    evidenceClass: measured
    method: 'Earlier Track-1 x86-64 KVM PMU traces (45 binaries, 225 runs), 5 binary-grouped outer folds, XGBoost (100 trees, depth 4). Held-out results from the deployable fixed-subset experiment.'
    source: 'https://github.com/leelanshkharbanda/HPC_Boost/blob/main/hpc_boost_v2/experiments/exp5_recommender/RESULTS.md'
  - claim: 'Post-hoc per-binary oracle vs. post-hoc global oracle'
    value: '+0.0045 balanced accuracy (0.9818 vs. 0.9773)'
    evidenceClass: measured
    method: 'Earlier 45-binary oracle-gate analysis across all 715 subsets; both strategies are hindsight ceilings, not deployable selection methods.'
    source: 'https://github.com/leelanshkharbanda/HPC_Boost/blob/main/papers/hpc-boost-exp5-per-binary-gate.md'
diagram: counter-ledger
diagramAlt: 'Experiment pipeline from grouped PMU traces and four-event budgets through training-only selection to held-out binary testing.'
diagramCaption: 'Earlier four-counter subset selection and a separate oracle-gate analysis.'
depth: medium
draft: false
---

## Overview

CPUs typically expose only a few hardware performance counters (PMUs) at a time. In an earlier 45-binary HPC-Boost experiment, we asked whether four were enough to distinguish malware from benign workloads on unseen binaries, and whether changing the counter set for each binary helped. A post-hoc per-binary oracle improved balanced accuracy by only 0.0045 over the best post-hoc global oracle. This comparison measures the ceiling for per-binary routing, not the performance of a deployable model.

The metrics here are from that earlier study. The repository documents a later real-PMU evaluation separately; the [iSES 2026 paper listed as #311](https://isesconf.github.io/iSES_2026_Website/program-schedule.html) is the distinct publication credited on my résumé.

## How it works

- **Dataset & grouping:** Track-1 x86-64 KVM PMU traces covering 45 binaries (22 Tsunami/Kaiji malware samples, 23 benign workloads) run 5 times each. Outer cross-validation holds out entire binaries rather than individual runs so repeated executions don't leak into test splits.
- **Exhaustive subset search:** 13 guest PMU events yield C(13, 4) = 715 four-event subsets (6 summary stats per event = 24 features per subset), each evaluated with a 100-tree depth-4 XGBoost classifier.
- **Deployable result:** training-only four-event subset selection gave **0.889 F1**, **0.886 balanced accuracy**, and **0.174 FPR** on held-out binaries.
- **Separate oracle gate:** the post-hoc best global subset reached 0.9773 balanced accuracy; the post-hoc per-binary oracle reached 0.9818 (**+0.0045**). Fixed-subset search and selection accounted for about 96% of the oracle headroom over 2SMaRT, including non-deployable hindsight. The small extra headroom did not justify a learned per-binary recommender on this corpus.

The 22 malware binaries cover only two families, and the training-selected subset differed between folds. The result does not establish a universal counter set or a general verdict about per-binary routing.

## Code

Experiment drivers, tests, and memos live under `hpc_boost_v2/` and `papers/hpc-boost-exp5-per-binary-gate.md` in [HPC_Boost](https://github.com/leelanshkharbanda/HPC_Boost) (alongside an earlier separate report in the root directory).
