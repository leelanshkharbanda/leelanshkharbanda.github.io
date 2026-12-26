---
title: 'Phase-Based Speaker Verification'
summary: 'Built a PyTorch GMM-UBM speaker verifier using phase-derived audio features, with speaker-disjoint evaluation and controlled noise tests.'
metaDescription: 'Individual Machine Learning coursework using phase-derived speech features, GMM-UBM modeling, and speaker verification evaluation.'
status: coursework
role: individual
creditLabel: 'Individual coursework · Machine Learning'
stack:
  - 'Python'
  - 'PyTorch'
  - 'MODGDF cepstra'
  - 'GMM-UBM'
links: []
results: []
evidenceNote: 'Results summarized from a coursework notebook and recorded evaluation outputs. No student data, audio, code, or assignment notebook is redistributed.'
diagram: none
diagramAlt: 'No private speech recordings or model files are provided.'
diagramCaption: 'Speaker verification and noise sensitivity.'
depth: medium
draft: false
---

## Overview

I built a speaker verification pipeline to decide whether a probe utterance matches a claimed speaker. Instead of conventional magnitude-based speech features, I used modified group delay (MODGDF) cepstra derived from the Fourier phase. The pipeline's performance on clean development speech deteriorated sharply when I added noise to the same probe utterances.

## Modeling and evaluation

A Gaussian mixture model trained by expectation-maximization in PyTorch represents the background distribution of speech features. This universal background model (UBM) is adapted for individual speakers using maximum a posteriori estimation. Verification scores compare the speaker-specific and background likelihoods.

I evaluated the pipeline on speaker-disjoint development data and additional speaker-disjoint background protocols. The clean development evaluation contained 1,824 verification trials. The raw equal error rate (EER) was 3.06%, and score normalization reduced it to 2.55% on those same development trials. EER is the point at which the rates of false acceptance and false rejection are equal; lower is better.

## When clean speech becomes noisy

I added white Gaussian noise only to the probe utterances, keeping the enrolled speech and trained models unchanged. Using the same scoring pipeline, raw development EER climbed from 3.06% on clean speech to 42.63% at 0 dB SNR.

Noise exposed a weakness that the clean development result would have hidden: the energy-based voice activity detector was sensitive to the noise floor. The investigation tested alternative front ends, but improvements on the development split did not necessarily generalize to other speakers or preserve clean-condition performance.

## Limits

These are equal error rates on this coursework evaluation, not accuracy values or general speaker-verification benchmarks. The synthetic-noise experiment does not establish performance on real-world noisy recordings, and the steep degradation is a limitation rather than a robustness claim.
