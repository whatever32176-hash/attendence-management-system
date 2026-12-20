# RollCall — Entity Relationship (ER) Diagram

```mermaid
erDiagram
    RC_USERS {
        NUMBER id PK
        VARCHAR2 full_name
        VARCHAR2 email UK
        VARCHAR2 password_hash
        VARCHAR2 role "ADMIN | TEACHER | STUDENT"
        VARCHAR2 department
        VARCHAR2 roll_number
        VARCHAR2 semester
        TIMESTAMP created_at
    }

    RC_COURSES {
        NUMBER id PK
        VARCHAR2 course_code UK
        VARCHAR2 course_name
        VARCHAR2 department
        VARCHAR2 semester
        VARCHAR2 schedule_text
        VARCHAR2 room
        NUMBER teacher_id FK
    }

    RC_ENROLLMENTS {
        NUMBER course_id PK, FK
        NUMBER student_id PK, FK
        TIMESTAMP enrolled_at
    }

    RC_ATTENDANCE {
        NUMBER id PK
        NUMBER course_id FK, UK
        NUMBER student_id FK, UK
        DATE att_date UK
        VARCHAR2 status "PRESENT | ABSENT | LATE | EXCUSED"
        VARCHAR2 remarks
        NUMBER marked_by FK
        TIMESTAMP updated_at
    }

    RC_LEAVES {
        NUMBER id PK
        NUMBER student_id FK
        NUMBER course_id FK
        DATE start_date
        DATE end_date
        VARCHAR2 reason
        VARCHAR2 status "PENDING | APPROVED | REJECTED"
        NUMBER reviewed_by FK
        VARCHAR2 review_note
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    RC_USERS ||--o{ RC_COURSES : "teaches (teacher_id)"
    RC_USERS ||--o{ RC_ENROLLMENTS : "enrolls (student_id)"
    RC_COURSES ||--o{ RC_ENROLLMENTS : "includes (course_id)"
    RC_USERS ||--o{ RC_ATTENDANCE : "receives (student_id)"
    RC_USERS ||--o{ RC_ATTENDANCE : "marks (marked_by)"
    RC_COURSES ||--o{ RC_ATTENDANCE : "tracks (course_id)"
    RC_USERS ||--o{ RC_LEAVES : "submits (student_id)"
    RC_USERS ||--o{ RC_LEAVES : "reviews (reviewed_by)"
    RC_COURSES ||--o{ RC_LEAVES : "applies_to (course_id)"
```
