# RollCall — Project Gantt Chart

```mermaid
gantt
    title RollCall Attendance Management System — 10-Week Schedule
    dateFormat  YYYY-MM-DD
    axisFormat  %b %d

    section Planning & Design
    Requirements & Role Scope             :done, p1, 2026-01-05, 7d
    ER, Class, Flowchart & Gantt Design   :done, p2, 2026-01-09, 9d

    section Oracle DB & Backend API
    Oracle Schema & Seed Scripts          :done, b1, 2026-01-12, 14d
    Auth & Role Guard API (bcrypt)        :done, b2, 2026-01-19, 14d
    Courses, Users & Enrollment API       :done, b3, 2026-01-26, 14d

    section Core Modules & Frontend UI
    Attendance MERGE & Auto-Excused Leave :done, f1, 2026-02-02, 14d
    Role Dashboards & Recharts Analytics  :done, f2, 2026-02-09, 14d
    Monthly Calendar, Date Range & CSV    :done, f3, 2026-02-16, 14d

    section Packaging & Verification
    PHP + Oracle VS Code Localhost Kit    :done, q1, 2026-02-23, 14d
    QA, RBAC & Security Verification      :done, q2, 2026-03-02, 10d
    Documentation & Final Submission      :milestone, done, m1, 2026-03-16, 0d
```
