---
title: 'Kladde: private offline-first Android journal'
summary: 'Solo Android 17 journal with SQLCipher encryption, offline voice notes, OpenPGP backups, and optional local context.'
metaDescription: 'Solo offline-first Android 17 journal in Kotlin and Jetpack Compose with SQLCipher, offline transcription, and OpenPGP backups.'
status: 'released'
role: 'individual'
stack:
  - 'Kotlin'
  - 'Jetpack Compose'
  - 'Android 17'
  - 'Room'
  - 'SQLCipher'
  - 'OpenPGP'
  - 'Biometrics'
links:
  - label: 'Source repository'
    url: 'https://github.com/leelanshkharbanda/kladde'
    kind: 'source'
  - label: 'v0.1.0 release (Dec 25, 2026)'
    url: 'https://github.com/leelanshkharbanda/kladde/releases'
    kind: 'release'
results:
  - claim: 'Public release artifact'
    value: 'v0.1.0 APK (Dec 25, 2026) · Android 17 / API 37'
    evidenceClass: 'artifact'
    method: 'Signed app-release.apk published with SHA256SUMS.txt, apksigner certificate check, and GitHub attestation.'
    source: 'https://github.com/leelanshkharbanda/kladde/releases'
  - claim: 'Encrypted local storage & backups'
    value: 'SQLCipher 4.22 + biometric lock + OpenPGP archives'
    evidenceClass: 'artifact'
    method: 'Verified in gradle/libs.versions.toml and public README; exports readable Markdown, JSON, and media.'
    source: 'https://github.com/leelanshkharbanda/kladde/blob/main/gradle/libs.versions.toml'
diagram: 'none'
diagramAlt: 'Open orange pocket notebook illustration with Kladde book icon showing toggleable written entry and voice note pages.'
diagramCaption: 'Local-first encrypted pocket journal — flip between written and voice sketches.'
depth: 'flagship'
draft: false
---

## Overview

I built Kladde as an offline-first journal for Android 17 (API 37). There are no accounts, cloud sync, or tracking. The entry database uses SQLCipher, media is stored locally, and vault access is gated by biometrics or the device lock. The first public release, `v0.1.0`, shipped on December 25, 2026 under Apache 2.0.

## What it does

- **Quick capture:** write a line, log a mood, attach photos or a place, or record a voice note with offline transcription. Organize entries with `@people`, tags, replies, and bookmarks.
- **Revisit privately:** browse by timeline or calendar, search everything offline, check _On this day_, or place entries on a map.
- **Optional context, off by default:** pull in local photos, calendar events, Health Connect stats, visits, weather, map tiles, or link previews only for sources you explicitly enable.
- **Portable vaults:** back up the full vault as a password-protected OpenPGP archive (via PGPainless), or export plain Markdown, JSON, and media.
- **Built for daily use:** English, German, and Spanish (`en`, `de`, `es`), light/dark themes, TalkBack support, and reduced motion.

## Release & verification

Signed APKs are published at [GitHub Releases](https://github.com/leelanshkharbanda/kladde/releases) alongside `SHA256SUMS.txt` and attestation verification commands using `apksigner` and `gh attestation verify` against `leelanshkharbanda/kladde`. Local builds require JDK 17, Python 3, and Android SDK platform 37 (`build-tools;37.0.0`).
