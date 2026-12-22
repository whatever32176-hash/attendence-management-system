# RollCall — System Workflow Flowchart

```mermaid
flowchart TD
    A([Start / Login Page]) --> B[Submit Email & Password]
    B --> C{Password Hash Verified?}
    C -- No --> D[Display Error Message]
    D --> B
    C -- Yes --> E[Create Secure Session & Check Role]

    E -->|ADMIN| F[Admin Dashboard]
    E -->|TEACHER| G[Teacher Dashboard]
    E -->|STUDENT| H[Student Dashboard]

    F --> F1[CRUD Users, Reset Passwords & Courses]
    F --> F2[Manage Student Enrollments]
    F --> F3[Campus Reports, CSV & XAMPP PHP Kit]

    G --> G1[Take / Update Daily Roll Call]
    G --> G2[Approve or Reject Leave Requests]
    G2 -->|Approved| G3[Auto-mark Weekdays as EXCUSED]

    H --> H1[View Attendance Rate, Calendar & 75% Alerts]
    H --> H2[Submit Leave Request]

    F1 & F2 & F3 & G1 & G3 & H1 & H2 --> DB[(XAMPP MySQL ams.sql / JSON Store)]
    DB --> END([Sign Out / Destroy Session])
```
