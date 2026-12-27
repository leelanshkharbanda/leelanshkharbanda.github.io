---
title: 'University ERP System'
summary: 'Two-person Java Swing and MySQL desktop ERP with role-based access for admins, instructors, and students.'
metaDescription: 'Two-person Java Swing, Gradle, and MySQL desktop ERP separating authentication and ERP schemas by role.'
status: archived
role: team-project
teamSize: 2
stack:
  - Java
  - Java Swing
  - Gradle
  - MySQL
links:
  - label: 'Source repository'
    url: 'https://github.com/leelanshkharbanda/AP_Project'
    kind: 'source'
  - label: 'Setup guide'
    url: 'https://github.com/leelanshkharbanda/AP_Project/blob/master/univ-erp/docs/SETUP.md'
    kind: 'report'
results:
  - claim: 'Role-based desktop architecture'
    value: 'Admin, instructor, and student workflows across separate auth and ERP schemas'
    evidenceClass: artifact
    method: 'Gradle Java project with AuthService, AccessControlService, and SQL schema scripts.'
    source: 'https://github.com/leelanshkharbanda/AP_Project'
diagram: none
diagramAlt: 'University ERP repository and setup guide links.'
diagramCaption: 'Java Swing client with separate MySQL auth and ERP schemas.'
depth: archive
draft: false
---

## Overview

My teammate and I built a desktop ERP in Java Swing, Gradle, and MySQL for Advanced Programming. We kept authentication and ERP records in two separate MySQL schemas. Admin, instructor, and student actions go through `AuthService`, `AccessControlService`, and role-specific service handlers.

## Source

Gradle project, Java source, SQL table/seed scripts, and `SETUP.md` (Java 17+ and MySQL 8) are in [AP_Project](https://github.com/leelanshkharbanda/AP_Project).
